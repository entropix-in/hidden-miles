import { departureAvailability } from "@/lib/departure-availability";
import { NextResponse } from "next/server";
import { and, eq, ne, sum } from "drizzle-orm";
import { dbErrorMessage, getDb } from "@/db";
import { bookings, tourDepartures, tours } from "@/db/schema";
import { getSessionUser } from "@/lib/user-auth";
import { availableDiscounts, normalizeCode, toDiscountRules } from "@/lib/discounts";
import { discountsForDeparture, quoteBooking } from "@/lib/pricing";
import { resolveTourCities } from "@/lib/tour-cities";

export const runtime = "nodejs";

type BookingPayload = {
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
  city?: string;
  originCity?: string;
  originState?: string;
  addons?: unknown;
  promoCode?: string;
  company?: string;
};

function clean(value: unknown, max = 500) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export async function POST(request: Request) {
  let payload: BookingPayload;

  try {
    payload = (await request.json()) as BookingPayload;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request body." },
      { status: 400 },
    );
  }

  const name = clean(payload.name, 120);
  const email = clean(payload.email, 190).toLowerCase();
  const phone = clean(payload.phone, 40);
  const notes = clean(payload.notes, 2000);
  const tourSlug = clean(payload.tourSlug, 190);
  const tourTitle = clean(payload.tourTitle, 190);
  const originCity = clean(payload.originCity, 120);
  const originState = clean(payload.originState, 120);
  const rawTravellers = Math.min(
    20,
    Math.max(1, Number(payload.travellers) || 1),
  );
  const hasTravellerBreakdown =
    payload.adults !== undefined ||
    payload.children !== undefined;
  const adults = hasTravellerBreakdown
    ? Math.min(20, Math.max(1, Number(payload.adults) || 1))
    : rawTravellers;
  const children = hasTravellerBreakdown
    ? Math.min(20, Math.max(0, Number(payload.children) || 0))
    : 0;
  const travellers = hasTravellerBreakdown
    ? Math.min(60, adults + children)
    : rawTravellers;

  // Honeypot: silently accept bot submissions without writing anything.
  if (clean(payload.company, 100)) {
    return NextResponse.json({ ok: true });
  }

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      {
        ok: false,
        requiresAuth: true,
        error: "Please sign in to book your tour.",
      },
      { status: 401 },
    );
  }

  const leadName = name || user.name;
  const leadEmail = email || user.email;
  const leadPhone = phone || user.phone;

  if (!tourSlug) {
    return NextResponse.json(
      { ok: false, error: "Tour package is missing." },
      { status: 400 },
    );
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(leadEmail)) {
    return NextResponse.json(
      { ok: false, error: "Please enter a valid email address." },
      { status: 400 },
    );
  }

  if (!leadName || leadPhone.replace(/\D/g, "").length < 8) {
    return NextResponse.json(
      { ok: false, error: "Please share your name and a valid phone number." },
      { status: 400 },
    );
  }

  if (!originCity || !originState) {
    return NextResponse.json(
      { ok: false, error: "Please share the city and state you are travelling from." },
      { status: 400 },
    );
  }

  const db = getDb();
  if (!db) {
    console.info("[hidden-miles] booking request received (database not configured)", {
      tourSlug,
      name: leadName,
      email: leadEmail,
      phone: leadPhone,
      travellers,
    });
    return NextResponse.json(
      {
        ok: false,
        error:
          "Online booking is not available right now. Please call us to reserve your seats.",
      },
      { status: 503 },
    );
  }

  try {
    const [tour] = await db
      .select({
        price: tours.price,
        childPrice: tours.childPrice,
        addons: tours.addons,
        departureCities: tours.departureCities,
        bookingCutoffDays: tours.bookingCutoffDays,
      })
      .from(tours)
      .where(eq(tours.slug, tourSlug))
      .limit(1);
    if (!tour) {
      return NextResponse.json(
        { ok: false, error: "That tour package is no longer available." },
        { status: 404 },
      );
    }

    const promoCode = normalizeCode(payload.promoCode);
    const discountRows = await availableDiscounts(db, tourSlug, promoCode || undefined);
    if (promoCode && !discountRows.some((row) => row.code === promoCode)) {
      return NextResponse.json(
        { ok: false, error: `The code ${promoCode} is no longer valid for this tour. Remove it and try again.` },
        { status: 409 },
      );
    }
    let departureId: number | null = null;
    let startDate: string | null = null;
    let adultFare = Number(tour?.price ?? 0);

    const rawDepartureId = Number(payload.departureId);
    if (Number.isInteger(rawDepartureId) && rawDepartureId > 0) {
      const [departure] = await db
        .select()
        .from(tourDepartures)
        .where(
          and(
            eq(tourDepartures.id, rawDepartureId),
            eq(tourDepartures.tourSlug, tourSlug),
          ),
        )
        .limit(1);

      if (!departure) {
        return NextResponse.json(
          { ok: false, error: "That departure is no longer available." },
          { status: 404 },
        );
      }

      const [booked] = await db
        .select({ travellers: sum(bookings.travellers) })
        .from(bookings)
        .where(
          and(
            eq(bookings.departureId, rawDepartureId),
            ne(bookings.status, "cancelled"),
          ),
        );

      const seatsLeft = Number(departure.capacity) - Number(booked?.travellers ?? 0);
      const availability = departureAvailability({
        startDate: String(departure.startDate),
        seatsLeft,
        bookingOpensOn: departure.bookingOpensOn,
        bookingPaused: departure.bookingPaused,
      }, Number(tour.bookingCutoffDays), new Date().toISOString().slice(0, 10));
      if (!availability.bookable && availability.availability !== "soldout") {
        return NextResponse.json(
          {
            ok: false,
            error: availability.availability === "upcoming"
              ? `${availability.availabilityLabel} for this date. Please pick another date or call us.`
              : "This date is not taking online bookings. Please pick another date or call us.",
          },
          { status: 409 },
        );
      }
      if (seatsLeft < travellers) {
        return NextResponse.json(
          {
            ok: false,
            error:
              seatsLeft > 0
                ? `Only ${seatsLeft} ${
                    seatsLeft === 1 ? "seat is" : "seats are"
                  } left on this date.`
                : "This departure is sold out. Please pick another date.",
          },
          { status: 409 },
        );
      }

      departureId = Number(departure.id);
      startDate = String(departure.startDate);
      adultFare = Number(departure.price);
    }

    const discountRules = discountsForDeparture(
      await toDiscountRules(db, discountRows),
      departureId ? String(departureId) : undefined,
    );
    if (promoCode && !discountRules.some((rule) => rule.code === promoCode)) {
      return NextResponse.json(
        { ok: false, error: `The code ${promoCode} is not valid on this date. Remove it or pick another date.` },
        { status: 409 },
      );
    }

    const requestedCity = clean(payload.city, 120);
    const city = resolveTourCities(tour.departureCities).find((item) => item.name === requestedCity);
    if (requestedCity && !city) {
      return NextResponse.json(
        { ok: false, error: "That departure city is not offered for this tour." },
        { status: 400 },
      );
    }
    const childFare =
      tour.childPrice === null
        ? Math.round(adultFare * 0.75)
        : Number(tour.childPrice);
    const selectedAddonIds = Array.isArray(payload.addons)
      ? payload.addons.filter((id): id is string => typeof id === "string").slice(0, 20)
      : [];
    const quote = quoteBooking({
      adultFare,
      childFare,
      adults,
      children,
      addons: tour.addons ?? [],
      selectedAddonIds,
      discounts: discountRules,
    });
    const amount = Math.max(0, quote.total);
    const discount = quote.discount;

    const [inserted] = await db.insert(bookings).values({
      departureId,
      userId: user.id,
      tourSlug,
      tourTitle,
      startDate,
      name: leadName,
      email: leadEmail,
      phone: leadPhone,
      travellers,
      amount,
      city: city?.name ?? null,
      originCity,
      originState,
      addons: quote.addons.length ? quote.addons : null,
      discountId: discount ? Number(discount.rule.id) : null,
      discountName: discount?.rule.name ?? null,
      discountCode: discount?.rule.code ?? null,
      discountAmount: discount?.amount ?? 0,
      notes: notes || null,
      status: "pending",
    });

    return NextResponse.json({ ok: true, amount, bookingId: Number(inserted.insertId) });
  } catch (error) {
    console.error(
      "[hidden-miles] failed to save booking to MySQL",
      error instanceof Error ? error.message : error,
    );
    return NextResponse.json(
      { ok: false, error: dbErrorMessage(error) },
      { status: 500 },
    );
  }
}
