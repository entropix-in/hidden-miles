import "server-only";
import { and, eq, isNull, ne, sum } from "drizzle-orm";
import type { AppDb } from "@/db";
import { bookings, tourDepartures, tours } from "@/db/schema";
import { dbErrorMessage } from "@/db";
import { departureAvailability } from "@/lib/departure-availability";
import { availableDiscounts, normalizeCode, toDiscountRules } from "@/lib/discounts";
import { discountsForDeparture, quoteBooking, type BookingAddon } from "@/lib/pricing";
import { loadSiteOptions } from "@/lib/site-options";
import { resolveTourCities } from "@/lib/tour-cities";
import type { SessionUser } from "@/lib/user-auth";
import { normalizePaymentPlans, payNowFor, planLabel, resolvePlan } from "@/lib/payment-plans";
import { phoneProblem } from "@/lib/phone";
import { earliestPrivateDate, leadDays, resolveTiers } from "@/lib/tour-tiers";

/** "full" or a deposit percentage allowed by the tour (e.g. "25"). */
export type BookingPlan = string;

export type BookingPayload = {
  tourSlug?: string;
  tourTitle?: string;
  departureId?: string | number;
  name?: string;
  email?: string;
  phone?: string;
  travellers?: string | number;
  adults?: string | number;
  children?: string | number;
  notes?: string;
  /** Optional GSTIN for the invoice; stored alongside the booking notes. */
  gstin?: string;
  city?: string;
  originCity?: string;
  originState?: string;
  addons?: unknown;
  promoCode?: string;
  plan?: string;
  /** Private tours: chosen category and travel date. */
  tier?: string;
  travelDate?: string;
  company?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  razorpayOrderToken?: string;
};

export type PreparedBooking = {
  tourSlug: string;
  tourTitle: string;
  departureId: number | null;
  startDate: string | null;
  name: string;
  email: string;
  phone: string;
  notes: string;
  cityName: string | null;
  originCity: string;
  originState: string;
  travellers: number;
  adults: number;
  children: number;
  addons: BookingAddon[];
  discountId: number | null;
  discountName: string | null;
  discountCode: string | null;
  discountAmount: number;
  total: number;
  plan: BookingPlan;
  payNow: number;
  tier: string | null;
};

export type PrepareBookingResult =
  | { ok: true; booking: PreparedBooking }
  | { ok: false; status: number; error: string };

export function cleanField(value: unknown, max = 500) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/** Re-exported so API routes and mails keep one import for booking helpers. */
export { planLabel };

export async function prepareBooking(
  db: AppDb,
  payload: BookingPayload,
  user: SessionUser,
): Promise<PrepareBookingResult> {
  const fail = (status: number, error: string): PrepareBookingResult => ({ ok: false, status, error });

  const name = cleanField(payload.name, 120);
  const email = cleanField(payload.email, 190).toLowerCase();
  const phone = cleanField(payload.phone, 40);
  const rawNotes = cleanField(payload.notes, 2000);
  const gstin = cleanField(payload.gstin, 20).toUpperCase();
  const tourSlug = cleanField(payload.tourSlug, 190);
  const tourTitle = cleanField(payload.tourTitle, 190);
  const originCity = cleanField(payload.originCity, 120);
  const originState = cleanField(payload.originState, 120);
  const rawTravellers = Math.min(20, Math.max(1, Number(payload.travellers) || 1));
  const hasTravellerBreakdown = payload.adults !== undefined || payload.children !== undefined;
  const adults = hasTravellerBreakdown ? Math.min(20, Math.max(1, Number(payload.adults) || 1)) : rawTravellers;
  const children = hasTravellerBreakdown ? Math.min(20, Math.max(0, Number(payload.children) || 0)) : 0;
  const travellers = hasTravellerBreakdown ? Math.min(60, adults + children) : rawTravellers;

  const leadName = name || user.name;
  const leadEmail = email || user.email;
  const leadPhone = phone || user.phone;

  if (!tourSlug) return fail(400, "Tour package is missing.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(leadEmail)) return fail(400, "Please enter a valid email address.");
  const phoneError = phoneProblem(leadPhone, { required: true, noun: "WhatsApp number" });
  if (!leadName || phoneError) {
    return fail(400, phoneError || "Please share your name and a valid WhatsApp number.");
  }
  if (!originCity || !originState) {
    return fail(400, "Please share the city and state you are travelling from.");
  }
  if (gstin && !/^[0-9]{2}[A-Z0-9]{13}$/.test(gstin)) {
    return fail(400, "Enter a valid 15-character GSTIN.");
  }
  const notes = [rawNotes, gstin ? `GSTIN: ${gstin}` : ""].filter(Boolean).join("\n").slice(0, 2000);

  try {
    const [tour] = await db
      .select({
        title: tours.title,
        price: tours.price,
        childPrice: tours.childPrice,
        addons: tours.addons,
        paymentPlans: tours.paymentPlans,
        departureCities: tours.departureCities,
        bookingCutoffDays: tours.bookingCutoffDays,
        tourType: tours.tourType,
        tiers: tours.tiers,
        oldPrice: tours.oldPrice,
        itinerary: tours.itinerary,
        hotels: tours.hotels,
      })
      .from(tours)
      .where(and(eq(tours.slug, tourSlug), isNull(tours.deletedAt)))
      .limit(1);
    if (!tour) return fail(404, "That tour package is no longer available.");

    const promoCode = normalizeCode(payload.promoCode);
    const discountRows = await availableDiscounts(db, tourSlug, promoCode || undefined);
    if (promoCode && !discountRows.some((row) => row.code === promoCode)) {
      return fail(409, `The code ${promoCode} is no longer valid for this tour. Remove it and try again.`);
    }

    let departureId: number | null = null;
    let startDate: string | null = null;
    let adultFare = Number(tour.price ?? 0);
    let childFareSetting: number | null = tour.childPrice === null ? null : Number(tour.childPrice);
    let tier: string | null = null;
    const rawDepartureId = Number(payload.departureId);
    if (tour.tourType === "private") {
      const privateTour = { ...tour, tourType: "private" as const, tiers: tour.tiers ?? [], hotels: tour.hotels ?? [], childPrice: tour.childPrice ?? undefined, oldPrice: tour.oldPrice ?? undefined };
      const requestedTier = cleanField(payload.tier, 20) || "standard";
      const chosen = resolveTiers(privateTour).find((item) => item.key === requestedTier);
      if (!chosen) return fail(409, "That tour category is no longer offered. Please pick another one.");
      const travelDate = cleanField(payload.travelDate, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(travelDate) || Number.isNaN(Date.parse(`${travelDate}T00:00:00Z`))) {
        return fail(400, "Please choose your travel date.");
      }
      const earliest = earliestPrivateDate(leadDays(privateTour));
      if (travelDate < earliest) {
        return fail(409, `Private tours need at least ${leadDays(privateTour) || 1} days' notice. The earliest date you can book is ${earliest}.`);
      }
      if (travelDate > earliestPrivateDate(730)) {
        return fail(400, "Private tours can be booked up to two years ahead.");
      }
      startDate = travelDate;
      tier = chosen.key;
      adultFare = chosen.price;
      childFareSetting = chosen.childPrice ?? null;
    } else if (Number.isInteger(rawDepartureId) && rawDepartureId > 0) {
      const [departure] = await db
        .select()
        .from(tourDepartures)
        .where(and(eq(tourDepartures.id, rawDepartureId), eq(tourDepartures.tourSlug, tourSlug)))
        .limit(1);
      if (!departure) return fail(404, "That departure is no longer available.");

      const [booked] = await db
        .select({ travellers: sum(bookings.travellers) })
        .from(bookings)
        .where(and(eq(bookings.departureId, rawDepartureId), ne(bookings.status, "cancelled")));

      const seatsLeft = Number(departure.capacity) - Number(booked?.travellers ?? 0);
      const availability = departureAvailability({
        startDate: String(departure.startDate),
        seatsLeft,
        bookingOpensOn: departure.bookingOpensOn,
        bookingPaused: departure.bookingPaused,
      }, Number(tour.bookingCutoffDays), new Date().toISOString().slice(0, 10));
      if (!availability.bookable && availability.availability !== "soldout") {
        return fail(
          409,
          availability.availability === "upcoming"
            ? `${availability.availabilityLabel} for this date. Please pick another date or call us.`
            : "This date is not taking online bookings. Please pick another date or call us.",
        );
      }
      if (seatsLeft < travellers) {
        return fail(
          409,
          seatsLeft > 0
            ? `Only ${seatsLeft} ${seatsLeft === 1 ? "seat is" : "seats are"} left on this date.`
            : "This departure is sold out. Please pick another date.",
        );
      }
      departureId = Number(departure.id);
      startDate = String(departure.startDate);
      adultFare = Number(departure.price);
    } else {
      return fail(409, "Please choose a valid departure date to book this tour.");
    }

    const discountRules = discountsForDeparture(
      await toDiscountRules(db, discountRows),
      departureId ? String(departureId) : undefined,
    );
    if (promoCode && !discountRules.some((rule) => rule.code === promoCode)) {
      return fail(409, `The code ${promoCode} is not valid on this date. Remove it or pick another date.`);
    }

    const requestedCity = cleanField(payload.city, 120);
    const city = resolveTourCities(tour.departureCities).find((item) => item.name === requestedCity);
    if (requestedCity && !city) {
      return fail(400, "That departure city is not offered for this tour.");
    }

    const childFare = childFareSetting === null ? adultFare : childFareSetting;
    const selectedAddonIds = Array.isArray(payload.addons)
      ? payload.addons.filter((id): id is string => typeof id === "string").slice(0, 20)
      : [];
    const { gstPercent } = await loadSiteOptions();
    const quote = quoteBooking({
      adultFare,
      childFare,
      adults,
      children,
      addons: tour.addons ?? [],
      selectedAddonIds,
      discounts: discountRules,
      gstPercent,
    });
    const total = Math.max(0, quote.total);
    const discount = quote.discount;
    // Only plans this tour offers are accepted; anything else is charged in full.
    const plans = normalizePaymentPlans(tour.paymentPlans);
    const plan = resolvePlan(payload.plan, plans, total, travellers);

    return {
      ok: true,
      booking: {
        tourSlug,
        tourTitle: tourTitle || tour.title || tourSlug,
        departureId,
        startDate,
        name: leadName,
        email: leadEmail,
        phone: leadPhone,
        notes,
        cityName: city?.name ?? null,
        originCity,
        originState,
        travellers,
        adults,
        children,
        addons: quote.addons,
        discountId: discount ? Number(discount.rule.id) : null,
        discountName: discount?.rule.name ?? null,
        discountCode: discount?.rule.code ?? null,
        discountAmount: discount?.amount ?? 0,
        total,
        plan,
        payNow: payNowFor(total, plan, plans, travellers),
        tier,
      },
    };
  } catch (error) {
    console.error("[hidden-miles] failed to prepare booking quote", error instanceof Error ? error.stack ?? error.message : error);
    return fail(500, dbErrorMessage(error));
  }
}
