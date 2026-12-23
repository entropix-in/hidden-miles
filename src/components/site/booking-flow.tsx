"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Popover } from "@base-ui/react/popover";
import {
  ArrowLeft,
  CalendarDays,
  Check,
  ChevronDown,
  Loader2,
  Lock,
  Minus,
  Plus,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import { Rating } from "@/components/site/rating";
import { Stamp } from "@/components/site/stamp";
import { site } from "@/data/site";
import type { TourDeparture } from "@/lib/types";
import type { TourCity } from "@/lib/tour-cities";
import { fallbackDepartures } from "@/lib/tour-departures";
import { cn, formatINR, imageUrl } from "@/lib/utils";
import { AddonIconView } from "@/components/site/addon-icon";
import { DepartureCalendar } from "@/components/site/departure-calendar";
import { openRazorpayCheckout } from "@/lib/razorpay-client";
import { PhoneInput } from "@/components/ui/phone-input";
import { phoneProblem } from "@/lib/phone";
import type { TourAddon } from "@/lib/addons";
import { fullDiscountText, payNowFor, paymentOptions, planLabel, type PaymentPlans } from "@/lib/payment-plans";
import { addonQuantity, discountsForDeparture, quoteBooking, type DiscountRule } from "@/lib/pricing";

const STEPS = ["Trip details", "Lead traveller", "Add-ons", "Payment"];

const shortDateFormatter = new Intl.DateTimeFormat("en-IN", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

function departureStatus(departure: TourDeparture) {
  if (departure.bookable) {
    if (departure.seatsLeft <= 0) return "Sold out";
    if (departure.seatsLeft <= 5) return `Only ${departure.seatsLeft} left`;
    return `${departure.seatsLeft} seats left`;
  }
  return departure.availability === "soldout" ? "Sold out" : departure.availabilityLabel;
}

const longDateFormatter = new Intl.DateTimeFormat("en-IN", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function BookingFlow({
  tour,
  departures,
  sampleDates = true,
  addons: tourAddons,
  paymentPlans,
  automaticDiscounts,
  cities,
  initialDate,
  initialCity,
  initialAdults,
  initialChildren,
  account,
  tourType = "group",
  tiers = [],
  initialTier,
  minDate,
}: {
  tourType?: "group" | "private";
  /** Private tours: bookable categories with their prices. */
  tiers?: Array<{ key: string; label: string; price: number; childPrice?: number }>;
  initialTier?: string;
  /** Private tours: earliest travel date (YYYY-MM-DD). */
  minDate?: string;
  tour: {
    slug: string;
    title: string;
    image: string;
    price: number;
    childPrice?: number;
    oldPrice?: number;
    nights: number;
    days: number;
    rating: number;
    reviews: number;
    destinationName: string;
  };
  departures: TourDeparture[];
  /** Show sample dates when the tour has none. Off when real dates exist but are hidden. */
  sampleDates?: boolean;
  addons: TourAddon[];
  /** Deposit options for this tour. With none, the traveller pays in full and sees no choice. */
  paymentPlans: PaymentPlans;
  automaticDiscounts: DiscountRule[];
  cities: TourCity[];
  initialDate?: string;
  initialCity?: string;
  initialAdults?: number;
  initialChildren?: number;
  account: { name: string; email: string; phone: string };
}) {
  const router = useRouter();
  const fallback = useMemo(
    () => fallbackDepartures(tour.price, tour.slug),
    [tour.price, tour.slug],
  );

  const isPrivate = tourType === "private";
  const dates = isPrivate ? [] : departures.length || !sampleDates ? departures : fallback;
  const [tierKey, setTierKey] = useState(tiers.find((item) => item.key === initialTier)?.key ?? tiers[0]?.key ?? "standard");
  const tier = tiers.find((item) => item.key === tierKey) ?? tiers[0];
  const [travelDate, setTravelDate] = useState(
    isPrivate && initialDate && (!minDate || initialDate >= minDate) && /^\d{4}-\d{2}-\d{2}$/.test(initialDate) ? initialDate : "",
  );
  const [dateError, setDateError] = useState("");
  const [step, setStep] = useState(0);
  // Tours without add-ons skip that step: lead traveller goes straight to payment.
  const hasAddons = tourAddons.length > 0;
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const initialSelectedDate = initialDate
    ? dates.find(
        (date) => date.startDate === initialDate && date.bookable,
      )
    : undefined;
  const [dateId, setDateId] = useState(
    initialSelectedDate?._id ??
      dates.find((date) => date.bookable)?._id ??
      dates[0]?._id ??
      "",
  );
  const [city, setCity] = useState(
    cities.find((item) => item.name === initialCity)?.name ??
      cities[0]?.name ??
      "",
  );
  const [adults, setAdults] = useState(
    initialAdults !== undefined
      ? Math.min(10, Math.max(1, Math.round(initialAdults)))
      : 2,
  );
  const [children, setChildren] = useState(
    initialChildren !== undefined
      ? Math.min(10, Math.max(0, Math.round(initialChildren)))
      : 1,
  );
  const [lead, setLead] = useState({
    name: account.name,
    email: account.email,
    phone: account.phone,
    originCity: "",
    originState: "",
    nationality: "Indian",
    requests: "",
    updates: true,
  });
  // Errors show after the first Continue and then update live, so each clears as its field is filled.
  const [showLeadErrors, setShowLeadErrors] = useState(false);
  const leadErrors: Record<"name" | "email" | "phone" | "originCity" | "originState", string> = showLeadErrors
    ? {
        name: !lead.name.trim() ? "Add your full name as on your ID." : "",
        email: !lead.email.trim()
          ? "Add an email for tickets and invoices."
          : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email.trim())
            ? "Enter a valid email address."
            : "",
        phone: phoneProblem(lead.phone, { required: true, noun: "WhatsApp number" }),
        originCity: !lead.originCity.trim() ? "Add the city you are travelling from." : "",
        originState: !lead.originState.trim() ? "Add the state you are travelling from." : "",
      }
    : { name: "", email: "", phone: "", originCity: "", originState: "" };
  const [addons, setAddons] = useState<string[]>(
    () => tourAddons.filter((addon) => addon.preselected).map((addon) => addon.id),
  );
  const [promo, setPromo] = useState("");
  const [promoRule, setPromoRule] = useState<DiscountRule | null>(null);
  const [promoStatus, setPromoStatus] = useState<"idle" | "checking" | "error">("idle");
  const [promoError, setPromoError] = useState("");
  const [gstin, setGstin] = useState("");
  const gstinValid = !gstin || /^[0-9]{2}[A-Z0-9]{13}$/.test(gstin);
  // Paying in full is the default; deposits are opt-in per tour.
  const [plan, setPlan] = useState("full");
  const [agree, setAgree] = useState(false);
  const [status, setStatus] = useState<"idle" | "sending" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [bookingRef, setBookingRef] = useState("");
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const previousStepRef = useRef(step);
  const summarySheetRef = useRef<HTMLDivElement>(null);
  const summaryCloseRef = useRef<HTMLButtonElement>(null);
  const summaryTriggerRef = useRef<HTMLButtonElement>(null);

  // A new step starts at its heading, whether the traveller used Continue, Back or the step counter.
  useEffect(() => {
    if (previousStepRef.current === step) return;
    previousStepRef.current = step;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    if (step < 4) headingRef.current?.focus({ preventScroll: true });
  }, [step]);

  useEffect(() => {
    if (!summaryOpen) return;
    const previousOverflow = document.body.style.overflow;
    const trigger = summaryTriggerRef.current;
    document.body.style.overflow = "hidden";
    summaryCloseRef.current?.focus({ preventScroll: true });
    const desktopQuery = window.matchMedia("(min-width: 1280px)");
    const closeOnDesktop = () => {
      if (desktopQuery.matches) setSummaryOpen(false);
    };
    const focusable = () =>
      Array.from(
        summarySheetRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      ).filter((el) => el.getClientRects().length > 0);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSummaryOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusable();
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    desktopQuery.addEventListener("change", closeOnDesktop);
    closeOnDesktop();
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
      desktopQuery.removeEventListener("change", closeOnDesktop);
      trigger?.focus({ preventScroll: true });
    };
  }, [summaryOpen]);

  const selectedDate = dates.find((date) => date._id === dateId) ?? dates[0];
  const travellers = adults + children;
  const remainingSeats = isPrivate ? 40 : Math.max(0, selectedDate?.bookable ? selectedDate.seatsLeft : 0);
  const maxAdults = Math.min(20, Math.max(1, remainingSeats - children));
  const maxChildren = Math.min(20, Math.max(0, remainingSeats - adults));

  const adultPrice = isPrivate ? tier?.price ?? tour.price : selectedDate?.price ?? tour.price;
  const childPrice = (isPrivate ? tier?.childPrice : tour.childPrice) ?? adultPrice;
  const startDate = isPrivate ? travelDate : selectedDate?.startDate;
  const quote = quoteBooking({
    adultFare: adultPrice,
    childFare: childPrice,
    adults,
    children,
    addons: tourAddons,
    selectedAddonIds: addons,
    discounts: discountsForDeparture(promoRule ? [...automaticDiscounts, promoRule] : automaticDiscounts, selectedDate?._id),
  });
  const { gst, total } = quote;
  const appliedDiscount = quote.discount;
  const promoBeaten = Boolean(promoRule && appliedDiscount && appliedDiscount.rule.id !== promoRule.id);
  const promoBelowMinimum = Boolean(promoRule && travellers < promoRule.minTravellers);
  const promoWrongDate = Boolean(promoRule && !discountsForDeparture([promoRule], selectedDate?._id).length);
  const offerDates = new Set(automaticDiscounts.flatMap((rule) => rule.departureIds ?? []));
  const hasDeposits = paymentPlans.deposits.length > 0;
  const planOptions = paymentOptions(total, paymentPlans, travellers);
  // A fixed deposit can stop being a part payment when travellers change; fall back to paying in full.
  const activePlan = planOptions.some((option) => option.id === plan) ? plan : "full";
  const payNow = payNowFor(total, activePlan, paymentPlans, travellers);
  const fullDiscountAmount = activePlan === "full" ? Math.max(0, total - payNow) : 0;
  const summaryTotal = activePlan === "full" ? payNow : total;
  const planName = activePlan === "full" ? "Full payment" : planLabel(activePlan).replace(/ deposit$/, "");
  const travellerSummary = [
    `${adults} ${adults === 1 ? "adult" : "adults"}`,
    children ? `${children} ${children === 1 ? "child" : "children"}` : "",
  ].filter(Boolean).join(", ");

  function selectDate(id: string) {
    setDateId(id);
    setDateError("");
    if (!isPrivate) {
      const nextDate = dates.find((date) => date._id === id);
      const cap = nextDate?.bookable ? Math.min(40, Math.max(1, nextDate.seatsLeft)) : 1;
      const nextAdults = Math.min(adults, 20, cap);
      const nextChildren = Math.min(children, 20, Math.max(0, cap - nextAdults));
      setAdults(nextAdults);
      setChildren(nextChildren);
    }
  }

  function toggleAddon(id: string) {
    setAddons((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  }

  async function applyPromo() {
    const code = promo.trim();
    if (!code) return;
    setPromoStatus("checking");
    setPromoError("");
    try {
      const response = await fetch("/api/discounts/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tourSlug: tour.slug, code, departureId: selectedDate?._id }),
      });
      const data = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string; discount?: DiscountRule };
      if (!response.ok || !data.ok || !data.discount) throw new Error(data.error || "That code isn't valid for this tour.");
      setPromoRule(data.discount);
      setPromoStatus("idle");
    } catch (error) {
      setPromoRule(null);
      setPromoError(error instanceof Error ? error.message : "That code isn't valid for this tour.");
      setPromoStatus("error");
    }
  }

  function removePromo() {
    setPromoRule(null);
    setPromo("");
    setPromoStatus("idle");
    setPromoError("");
  }

  async function submitBooking() {
    if (!gstinValid) {
      document.getElementById("booking-gstin")?.focus();
      return;
    }
    setStatus("sending");
    setErrorMessage("");
    const bookingPayload = {
      name: lead.name,
      email: lead.email,
      phone: lead.phone,
      originCity: lead.originCity,
      originState: lead.originState,
      notes: lead.requests,
      gstin: gstin ? gstin.toUpperCase() : undefined,
      city,
      addons: quote.addons.map((addon) => addon.id),
      promoCode: promoWrongDate ? "" : promoRule?.code ?? "",
      tourSlug: tour.slug,
      tourTitle: tour.title,
      departureId: isPrivate || selectedDate?._id?.startsWith("fallback")
        ? ""
        : selectedDate?._id,
      tier: isPrivate ? tierKey : undefined,
      travelDate: isPrivate ? travelDate : undefined,
      travellers,
      adults,
      children,
      plan: activePlan,
    };

    try {
      const orderResponse = await fetch("/api/payments/razorpay/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bookingPayload),
      });
      const orderData = (await orderResponse.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        requiresAuth?: boolean;
        keyId?: string;
        orderId?: string;
        amount?: number;
        currency?: string;
        orderToken?: string;
      };

      if (orderResponse.status === 401 || orderData.requiresAuth) {
        setStatus("idle");
        router.push(
          `/login?next=${encodeURIComponent(
            window.location.pathname + window.location.search,
          )}`,
        );
        return;
      }

      if (
        !orderResponse.ok ||
        !orderData.ok ||
        !orderData.keyId ||
        !orderData.orderId ||
        !orderData.amount ||
        !orderData.currency ||
        !orderData.orderToken
      ) {
        throw new Error(orderData.error || "We could not start the payment. Please try again.");
      }

      const payment = await openRazorpayCheckout({
        keyId: orderData.keyId,
        orderId: orderData.orderId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: "Hidden Miles",
        description: `${tour.title}${isPrivate && tier ? ` (${tier.label})` : ""}, ${travellerSummary}`,
        prefill: {
          name: lead.name,
          email: lead.email,
          contact: lead.phone,
        },
        notes: { tour: tour.slug, plan: activePlan },
      });

      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...bookingPayload,
          razorpayOrderId: payment.razorpay_order_id,
          razorpayPaymentId: payment.razorpay_payment_id,
          razorpaySignature: payment.razorpay_signature,
          razorpayOrderToken: orderData.orderToken,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        requiresAuth?: boolean;
        bookingId?: number;
        status?: string;
      };

      if (response.status === 401 || data.requiresAuth) {
        setStatus("idle");
        router.push(
          `/login?next=${encodeURIComponent(
            window.location.pathname + window.location.search,
          )}`,
        );
        return;
      }

      if (!response.ok || !data.ok) {
        throw new Error(data.error || "We could not complete that booking.");
      }

      setBookingRef(`HM-${String(data.bookingId ?? "").padStart(5, "0")}`);
      setAwaitingConfirmation(data.status === "pending");
      setStep(4);
      setStatus("idle");
    } catch (error) {
      setErrorMessage(
        error instanceof Error && error.message
          ? error.message
          : "We could not complete that payment. Please try again or call us.",
      );
      setStatus("error");
    }
  }

  function addToCalendar() {
    if (!startDate) return;
    const start = startDate.replace(/-/g, "");
    const end = new Date(`${startDate}T00:00:00Z`);
    end.setUTCDate(end.getUTCDate() + 1);
    const endStamp = end.toISOString().slice(0, 10).replace(/-/g, "");
    const escape = (value: string) => value.replace(/[\\;,\n]/g, (char) => (char === "\n" ? "\\n" : `\\${char}`));
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Hidden Miles//Booking//EN",
      "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT",
      `UID:${bookingRef || tour.slug}-${start}@hiddenmiles.in`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").split(".")[0]}Z`,
      `DTSTART;VALUE=DATE:${start}`,
      `DTEND;VALUE=DATE:${endStamp}`,
      `SUMMARY:${escape(`${tour.title} with Hidden Miles`)}`,
      `LOCATION:${escape(isPrivate ? tour.destinationName : city)}`,
      `DESCRIPTION:${escape(`${travellerSummary}. Booking ${bookingRef || "reference"}${isPrivate && tier ? `, ${tier.label}` : ""}.`)}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ];
    const blob = new Blob([`${lines.join("\r\n")}\r\n`], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${tour.slug}-${start}.ics`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  if (step === 4) {
    return (
      <>
        <div className="on-ink relative overflow-hidden bg-ink">
          <div className="container-page flex flex-col items-center gap-6 py-12 text-center md:py-16">
            <Stamp size={140} text="BOOKED — SEE YOU THERE — WANDER WELL — " />
            <h1 className="type-h1 text-paper">
              You&apos;re going to {tour.destinationName}
            </h1>
            <p className="type-lead max-w-2xl text-navy-200">
              {awaitingConfirmation
                ? <>Booking {bookingRef} is received for {travellers} {travellers === 1 ? "traveller" : "travellers"} and is waiting for confirmation. We&apos;re reserving your hotels and will email {lead.email || "you"} within 24 hours.</>
                : <>Booking {bookingRef} is confirmed for {travellers}{" "}
              {travellers === 1 ? "traveller" : "travellers"}. Tickets and a
              welcome pack are on their way to {lead.email || "your inbox"}.</>}
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link href="/" className="btn btn-primary btn-lg">
                Back to home
                <span className="btn-dot">→</span>
              </Link>
              <Link href="/tours" className="btn btn-ghost btn-lg">
                Browse more tours
              </Link>
            </div>
          </div>
        </div>

        <div className="container-page grid gap-8 py-12 lg:grid-cols-[1fr_440px]">
          <div>
            <p className="type-label text-gold-600">What happens next</p>
            <h2 className="type-h3 mt-2 text-ink">Your countdown to departure</h2>
            <div className="mt-6 space-y-0">
              {[
                ["Today", "Payment received", "A receipt with your booking details is in your email.", true],
                ...(isPrivate
                  ? [["Within 24 hours", "Booking confirmed", "We reserve your hotels and transport, then email your confirmation.", false]]
                  : [["Within 48 hours", "Meet your tour leader", "They will add you to the group's WhatsApp and say hello.", false]]),
                ["30 days before", activePlan === "full" ? "Traveller details" : "Balance due", activePlan === "full" ? `ID details for all ${travellers} travellers.` : `Plus ID details for all ${travellers} travellers.`, false],
                ["2 days before", "Trip reminder", "A reminder email with your date, pickup and what to carry.", false],
                [isPrivate ? "Travel day" : "Departure day", isPrivate ? "Your private tour begins" : "Group meets at the airport", isPrivate ? "Your driver meets you at the starting point." : "Look for the Hidden Miles flag. We'll be there.", false],
              ].map(([when, title, description, done], index) => (
                <div key={title as string} className="grid grid-cols-[40px_1fr] gap-5">
                  <div className="flex flex-col items-center">
                    <span
                      className={cn(
                        "grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-semibold",
                        done
                          ? "bg-gold-400 text-ink"
                          : "border border-sand-300 bg-paper text-stone-500",
                      )}
                    >
                      {done ? <Check className="h-4 w-4" /> : index + 1}
                    </span>
                    {index < 4 ? (
                      <span className="my-1 h-10 border-l-[1.5px] border-dashed border-sand-300" />
                    ) : null}
                  </div>
                  <div className={index < 4 ? "pb-8" : ""}>
                    <p className="type-label text-gold-600">{when}</p>
                    <p className="type-title mt-1 text-ink">{title}</p>
                    <p className="type-small mt-1 text-stone-600">{description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[20px] border border-sand-300 bg-paper p-6">
            <div className="relative aspect-[376/180] overflow-hidden rounded-[20px] bg-ink">
              <Image
                src={imageUrl(tour.image, 800)}
                alt={tour.title}
                fill
                sizes="376px"
                className="object-cover"
              />
            </div>
            <h2 className="type-h4 mt-4 text-ink">{tour.title}</h2>
            <dl className="mt-4 space-y-3">
              {[
                ["Booking ref", bookingRef],
                [isPrivate ? "Travel date" : "Departure", startDate ? longDateFormatter.format(new Date(`${startDate}T00:00:00Z`)) : "—"],
                ...(isPrivate && tier ? [["Category", tier.label]] : []),
                ["From", city],
                ["Travellers", travellerSummary],
                ["Paid", activePlan === "full" ? formatINR(payNow) : `${formatINR(payNow)} of ${formatINR(total)}`],
              ].map(([key, value]) => (
                <div key={key} className="flex items-center justify-between gap-4">
                  <dt className="text-[13px] font-medium text-stone-500">{key}</dt>
                  <dd className="text-[13px] font-semibold text-ink">{value}</dd>
                </div>
              ))}
            </dl>
            {startDate ? (
              <button type="button" onClick={addToCalendar} className="btn btn-outline mt-6 w-full">
                Add dates to calendar
                <span className="btn-dot">→</span>
              </button>
            ) : null}
          </div>
        </div>
      </>
    );
  }

  const summaryBody = (
    <>
      <div className="flex items-center gap-4">
        <div className="relative h-[88px] w-[88px] shrink-0 overflow-hidden rounded-[14px] bg-ink">
          <Image
            src={imageUrl(tour.image, 300)}
            alt={tour.title}
            fill
            sizes="88px"
            className="object-cover"
          />
        </div>
        <div>
          <p className="type-h4 text-ink">{tour.title}</p>
          <p className="type-small mt-1 flex flex-wrap items-center gap-2 text-stone-500">
            {tour.days} days, {isPrivate ? "Private tour" : "Group tour"}
            {isPrivate && tier ? (
              <span className="rounded-full border border-sand-300 px-2 py-0.5 text-[11px] font-semibold text-stone-600">
                {tier.label}
              </span>
            ) : null}
          </p>
          <Rating score={tour.rating.toFixed(1)} count={tour.reviews} className="mt-1" />
        </div>
      </div>

      <div className="route-line my-5" />

      <dl className="space-y-2.5">
        {[
          [isPrivate ? "Travel date" : "Departure", startDate ? longDateFormatter.format(new Date(`${startDate}T00:00:00Z`)) : "—"],
          ...(isPrivate && tier ? [["Category", tier.label]] : []),
          ["From", city],
          ["Travellers", travellerSummary],
        ].map(([key, value]) => (
          <div key={key} className="flex items-center justify-between gap-4">
            <dt className="text-[13px] font-medium text-stone-500">{key}</dt>
            <dd className="text-[13px] font-semibold text-ink">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="route-line my-5" />

      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-4 text-[13px]">
          <span className="text-stone-600">
            Adults, {formatINR(adultPrice)} × {adults}
          </span>
          <span className="font-semibold text-ink">{formatINR(adultPrice * adults)}</span>
        </div>
        {children ? (
          <div className="flex items-center justify-between gap-4 text-[13px]">
            <span className="text-stone-600">
              Children, {formatINR(childPrice)} × {children}
            </span>
            <span className="font-semibold text-ink">{formatINR(childPrice * children)}</span>
          </div>
        ) : null}
        {quote.addons.map((addon) => (
          <div key={addon.id} className="flex items-center justify-between gap-4 text-[13px]">
            <span className="text-stone-600">
              {addon.title}{addon.quantity > 1 ? ` × ${addon.quantity}` : ""}
            </span>
            <span className="font-semibold text-ink">{addon.total ? formatINR(addon.total) : "Free"}</span>
          </div>
        ))}
        {appliedDiscount ? (
          <div className="flex items-center justify-between gap-4 text-[13px]">
            <span className="text-success">
              {appliedDiscount.rule.code ?? appliedDiscount.rule.name}
            </span>
            <span className="font-semibold text-success">
              – {formatINR(appliedDiscount.amount)}
            </span>
          </div>
        ) : null}
        <div className="flex items-center justify-between gap-4 text-[13px]">
          <span className="text-stone-600">GST (5%)</span>
          <span className="font-semibold text-ink">{formatINR(gst)}</span>
        </div>
        {fullDiscountAmount > 0 ? (
          <div className="flex items-center justify-between gap-4 text-[13px]">
            <span className="text-success">
              Full payment discount ({fullDiscountText(paymentPlans)})
            </span>
            <span className="font-semibold text-success">
              – {formatINR(fullDiscountAmount)}
            </span>
          </div>
        ) : null}
      </div>

      <div className="mt-5 flex items-end justify-between gap-4 border-t border-sand-300 pt-5">
        <div>
          <p className="type-title text-ink">Total</p>
          <p className="text-xs font-medium text-stone-500">
            {travellers} travellers, incl. taxes
          </p>
        </div>
        <p className="text-xl font-semibold tracking-[-0.02em] text-ink">
          {formatINR(summaryTotal)}
        </p>
      </div>

      {step === 3 && activePlan !== "full" ? (
        <div className="mt-4 flex items-center justify-between gap-4 rounded-[14px] bg-gold-100 px-4 py-3">
          <span className="text-sm font-semibold text-ink">{hasDeposits ? `Due today (${planName})` : "Due today"}</span>
          <span className="type-title text-ink">{formatINR(payNow)}</span>
        </div>
      ) : null}

      <div className="mt-5 space-y-2.5">
        {[
          "Free date change up to 30 days before travel",
          "Full refund if we cancel — no questions",
          isPrivate ? "Just your group, with your own vehicle" : "Secure payment via UPI, cards & net banking",
        ].map((point) => (
          <p key={point} className="flex items-start gap-2 text-[12px] font-medium text-stone-600">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
            {point}
          </p>
        ))}
      </div>
    </>
  );

  const mobileSummaryTrigger = (
    <button
      ref={summaryTriggerRef}
      type="button"
      onClick={() => setSummaryOpen(true)}
      aria-haspopup="dialog"
      aria-expanded={summaryOpen}
      className="flex w-full items-center justify-between gap-3 rounded-[16px] border border-sand-300 bg-paper px-4 py-3 text-left shadow-[0_10px_30px_-24px_rgba(11,39,53,0.4)] transition hover:border-navy-300 xl:hidden"
    >
      <span className="min-w-0">
        <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-500">
          Total
        </span>
        <span className="block text-base font-semibold text-ink">{formatINR(total)}</span>
      </span>
      <span className="shrink-0 text-[13px] font-semibold text-ink underline decoration-sand-300 underline-offset-4">
        Show details
      </span>
    </button>
  );

  const mobileSummarySection =
    step === 3 ? (
      <div className="rounded-[20px] border border-sand-300 bg-paper p-5 shadow-[0_16px_40px_-32px_rgba(11,39,53,0.3)] xl:hidden">
        {summaryBody}
      </div>
    ) : (
      mobileSummaryTrigger
    );

  return (
    <div className="bg-sand-100">
      <CheckoutHeader
        step={step}
        email={account.email}
        hasAddons={hasAddons}
        onStepSelect={(target) => setStep(target)}
      />

      <div className="container-page grid gap-8 py-6 md:py-10 xl:grid-cols-[1fr_400px] xl:items-start">
        <div>
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="type-h1 text-ink outline-none"
          >
            {step === 0
              ? isPrivate ? "Plan your private tour." : "Plan your group departure."
              : step === 1
                ? "Who's leading the group?"
                : step === 2
                  ? "Make it even easier."
                  : "Almost there."}
          </h1>
          <p className="type-body mt-3 max-w-xl text-stone-600">
            {step === 0
              ? isPrivate ? "Pick a category, your travel date, a starting city and who's coming." : "Pick a date, a starting city and who's coming."
              : step === 1
                ? "We only need the lead traveller's details now. We'll collect ID details for everyone 30 days before departure."
                : step === 2
                  ? "Optional extras for this tour. Switch on anything you want and we will add it to your booking."
                  : !hasDeposits
                    ? isPrivate ? "Review your trip and pay to confirm your booking." : "Review your trip and pay to confirm your seats."
                    : isPrivate
                      ? "Pay part now or the full amount. Any balance is due 30 days before you travel."
                      : "Pay part now or the full amount to confirm your seats. Any balance is due 30 days before departure."}
          </p>


          <div className="mt-6 space-y-5">
            {step === 0 ? (
              <>
                {isPrivate ? (
                  <SectionCard title="1. Choose your category and date" subtitle="A private tour runs just for your group, on any day you like.">
                    {tiers.length > 1 ? (
                      <div className="grid gap-2.5 sm:grid-cols-3" role="radiogroup" aria-label="Tour category">
                        {tiers.map((option) => (
                          <button key={option.key} type="button" role="radio" aria-checked={tierKey === option.key}
                            onClick={() => setTierKey(option.key)}
                            className={cn(
                              "rounded-[14px] border-[1.5px] px-4 py-3 text-left transition",
                              tierKey === option.key ? "border-blue-500 bg-blue-50" : "border-sand-300 bg-paper hover:border-navy-300",
                            )}>
                            <span className="block text-sm font-semibold text-ink">{option.label}</span>
                            <span className="block text-[13px] font-medium text-stone-500">{formatINR(option.price)} per adult</span>
                          </button>
                        ))}
                      </div>
                    ) : null}
                    <label htmlFor="booking-travel-date" className="type-label mt-5 block text-navy-500">Travel date</label>
                    <input id="booking-travel-date" type="date" min={minDate} value={travelDate} required
                      aria-invalid={Boolean(dateError) || undefined} aria-describedby="booking-travel-date-hint"
                      onChange={(event) => {
                        const value = event.target.value;
                        setDateError("");
                        setTravelDate(value && minDate && value < minDate ? minDate : value);
                      }}
                      className="field mt-2 max-w-xs cursor-pointer font-medium" />
                    <p id="booking-travel-date-hint" className={cn("mt-2 text-[13px] font-medium", dateError ? "text-danger" : "text-stone-500")}>
                      {dateError || (minDate ? `Bookings need at least a week's notice. The earliest date is ${longDateFormatter.format(new Date(`${minDate}T00:00:00Z`))}.` : "Any day works.")}
                    </p>
                  </SectionCard>
                ) : (
                <SectionCard
                  title="1. Choose a departure date"
                  subtitle="Every departure is an escorted group of up to 26 travellers."
                >
                  {selectedDate ? (
                    <Popover.Root open={datePickerOpen} onOpenChange={setDatePickerOpen}>
                      <Popover.Trigger
                        id="booking-departure-trigger"
                        aria-labelledby="booking-date-label booking-date-value"
                        aria-invalid={Boolean(dateError) || undefined}
                        aria-describedby={dateError ? "booking-date-error" : undefined}
                        className={cn(
                          "field flex cursor-pointer items-center gap-3 text-left hover:border-navy-300",
                          dateError && "border-danger",
                        )}
                      >
                        <CalendarDays aria-hidden="true" className="h-[18px] w-[18px] shrink-0 text-stone-500" />
                        <span id="booking-date-value" className="min-w-0 flex-1 truncate font-medium">
                          {shortDateFormatter.format(new Date(`${selectedDate.startDate}T00:00:00Z`))}
                        </span>
                        <span className="shrink-0 text-[13px] font-medium tabular-nums text-stone-500">
                          {departureStatus(selectedDate)}
                        </span>
                        <ChevronDown aria-hidden="true" className={cn("h-4 w-4 shrink-0 text-stone-500 transition duration-200", datePickerOpen && "rotate-180")} />
                      </Popover.Trigger>
                      <Popover.Portal>
                        {/* Always below the field and never flipped, so changing month only moves the bottom edge. */}
                        <Popover.Positioner
                          side="bottom"
                          align="start"
                          sideOffset={8}
                          collisionAvoidance={{ side: "none", align: "shift", fallbackAxisSide: "none" }}
                          className="z-[60]"
                        >
                          <Popover.Popup
                            aria-label="Choose a departure"
                            className="max-h-[var(--available-height)] w-[min(380px,calc(100vw-24px))] overflow-y-auto overscroll-contain rounded-2xl border border-stone-200 bg-white p-4 shadow-[0_24px_64px_-24px_rgba(11,39,53,0.35)] ring-1 ring-black/5 outline-none"
                          >
                            <DepartureCalendar
                              dates={dates}
                              selectedId={dateId}
                              onSelect={(id) => {
                                selectDate(id);
                                setDatePickerOpen(false);
                              }}
                              offerIds={offerDates}
                            />
                          </Popover.Popup>
                        </Popover.Positioner>
                      </Popover.Portal>
                    </Popover.Root>
                  ) : (
                    <p className="rounded-[14px] border border-dashed border-sand-300 bg-sand-100 px-4 py-3 text-[13px] font-medium text-stone-600">
                      New dates are being finalised. Ask us for the next departure.
                    </p>
                  )}
                  {dateError ? (
                    <p id="booking-date-error" className="field-error" role="alert">
                      {dateError}
                    </p>
                  ) : null}
                  <span id="booking-date-label" className="sr-only">Departure date</span>
                </SectionCard>
                )}

                <SectionCard
                  title={isPrivate ? "2. Starting city" : "2. Departure city"}
                  subtitle="Where will you start your tour?"
                >
                  <div className="grid gap-2.5">
                    {cities.map((option) => (
                      <button
                        key={option.name}
                        type="button"
                        aria-pressed={city === option.name}
                        onClick={() => setCity(option.name)}
                        className={cn(
                          "flex items-center gap-4 rounded-[14px] border-[1.5px] px-4 py-3 text-left transition",
                          city === option.name
                            ? "border-blue-500 bg-blue-50"
                            : "border-sand-300 bg-paper hover:border-navy-300",
                        )}
                      >
                        <span
                          className={cn(
                            "grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full border-2",
                            city === option.name
                              ? "border-blue-500"
                              : "border-sand-300",
                          )}
                        >
                          {city === option.name ? (
                            <span className="h-2.5 w-2.5 rounded-full bg-blue-500" />
                          ) : null}
                        </span>
                        <span className="block text-sm font-semibold text-ink">
                          {option.name}
                        </span>
                      </button>
                    ))}
                  </div>
                </SectionCard>

                <SectionCard
                  title="3. Who's travelling?"
                  subtitle={`Adults are 10+. Children below 10 are ${formatINR(childPrice)}.`}
                >
                  <div className="grid gap-3">
                    <Counter
                      label="Adults"
                      sub={`10+ yrs, ${formatINR(adultPrice)}`}
                      value={adults}
                      min={1}
                      max={maxAdults}
                      onChange={setAdults}
                    />
                    <Counter
                      label="Children"
                      sub={`Under 10 yrs, ${formatINR(childPrice)}`}
                      value={children}
                      min={0}
                      max={maxChildren}
                      onChange={setChildren}
                    />
                  </div>
                  <p className="mt-4 rounded-[14px] bg-blue-50 px-4 py-3 text-[13px] font-medium text-blue-700">
                    ⓘ Travelling as 6 or more? You&apos;ll get a group discount of
                    5% at payment.
                  </p>
                </SectionCard>

                {mobileSummarySection}
                <StepActions
                  backHref={`/tours/${tour.slug}`}
                  backLabel="Back to tour"
                  backLabelShort="Back"
                  next={() => {
                    if (isPrivate && !travelDate) {
                      setDateError("Choose your travel date to continue.");
                      document.getElementById("booking-travel-date")?.focus();
                      return;
                    }
                    if (!isPrivate) {
                      if (!selectedDate) {
                        setDateError("New dates are being finalised. Talk to us to plan this departure.");
                        return;
                      }
                      if (!selectedDate.bookable) {
                        setDateError("That departure isn't open for booking. Choose another date.");
                        document.getElementById("booking-departure-trigger")?.focus();
                        return;
                      }
                      if (selectedDate._id.startsWith("fallback")) {
                        setDateError("Dates for this tour are still being finalised. Talk to us to plan a departure.");
                        return;
                      }
                      if (selectedDate.seatsLeft < travellers) {
                        setDateError(`Only ${selectedDate.seatsLeft} ${selectedDate.seatsLeft === 1 ? "seat is" : "seats are"} left on this date.`);
                        return;
                      }
                    }
                    setDateError("");
                    setStep(1);
                  }}
                />
              </>
            ) : null}

            {step === 1 ? (
              <>
                <SectionCard
                  title="Lead traveller"
                  subtitle={`Signed in as ${account.email}. Tickets, invoices and trip updates go to this person.`}
                >
                  <div className="grid gap-4">
                    <div>
                      <label htmlFor="lead-name" className="field-label">
                        Full name
                      </label>
                      <input
                        id="lead-name"
                        required
                        value={lead.name}
                        onChange={(event) =>
                          setLead((current) => ({ ...current, name: event.target.value }))
                        }
                        placeholder="As on government ID"
                        autoComplete="name"
                        aria-invalid={Boolean(leadErrors.name)}
                        aria-describedby={leadErrors.name ? "lead-name-error" : undefined}
                        className="field"
                      />
                      {leadErrors.name ? <p id="lead-name-error" className="field-error">{leadErrors.name}</p> : null}
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="lead-email" className="field-label">
                          Email
                        </label>
                        <input
                          id="lead-email"
                          type="email"
                          required
                          value={lead.email}
                          onChange={(event) =>
                            setLead((current) => ({ ...current, email: event.target.value }))
                          }
                          placeholder="you@email.com"
                          autoComplete="email"
                          aria-invalid={Boolean(leadErrors.email)}
                          aria-describedby={leadErrors.email ? "lead-email-error" : undefined}
                          className="field"
                        />
                        {leadErrors.email ? <p id="lead-email-error" className="field-error">{leadErrors.email}</p> : null}
                      </div>
                      <div>
                        <label htmlFor="lead-phone" className="field-label">
                          WhatsApp no.
                        </label>
                        <PhoneInput
                          id="lead-phone"
                          required
                          value={lead.phone}
                          onChange={(value) =>
                            setLead((current) => ({ ...current, phone: value }))
                          }
                          placeholder="98765 43210"
                          aria-invalid={Boolean(leadErrors.phone)}
                          aria-describedby={leadErrors.phone ? "lead-phone-error" : undefined}
                        />
                        {leadErrors.phone ? <p id="lead-phone-error" className="field-error">{leadErrors.phone}</p> : null}
                      </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="lead-origin-city" className="field-label">
                          Origin city
                        </label>
                        <input
                          id="lead-origin-city"
                          required
                          value={lead.originCity}
                          onChange={(event) =>
                            setLead((current) => ({ ...current, originCity: event.target.value }))
                          }
                          placeholder="e.g. Jaipur"
                          autoComplete="address-level2"
                          aria-invalid={Boolean(leadErrors.originCity)}
                          aria-describedby={leadErrors.originCity ? "lead-origin-city-error" : undefined}
                          className="field"
                        />
                        {leadErrors.originCity ? <p id="lead-origin-city-error" className="field-error">{leadErrors.originCity}</p> : null}
                      </div>
                      <div>
                        <label htmlFor="lead-origin-state" className="field-label">
                          Origin state
                        </label>
                        <input
                          id="lead-origin-state"
                          required
                          value={lead.originState}
                          onChange={(event) =>
                            setLead((current) => ({ ...current, originState: event.target.value }))
                          }
                          placeholder="e.g. Rajasthan"
                          autoComplete="address-level1"
                          aria-invalid={Boolean(leadErrors.originState)}
                          aria-describedby={leadErrors.originState ? "lead-origin-state-error" : undefined}
                          className="field"
                        />
                        {leadErrors.originState ? <p id="lead-origin-state-error" className="field-error">{leadErrors.originState}</p> : null}
                      </div>
                    </div>
                    <div>
                      <p className="field-label">Nationality</p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {["Indian", "Other nationality"].map((option) => (
                          <button
                            key={option}
                            type="button"
                            aria-pressed={lead.nationality === option}
                            onClick={() =>
                              setLead((current) => ({ ...current, nationality: option }))
                            }
                            className={cn(
                              "flex items-center gap-3 rounded-[14px] border-[1.5px] px-4 py-3.5 text-left text-sm font-semibold",
                              lead.nationality === option
                                ? "border-blue-500 bg-blue-50 text-ink"
                                : "border-sand-300 bg-paper text-stone-600",
                            )}
                          >
                            <span
                              className={cn(
                                "grid h-[22px] w-[22px] place-items-center rounded-[6px] border-[1.5px]",
                                lead.nationality === option
                                  ? "border-blue-500 bg-blue-500 text-white"
                                  : "border-sand-300",
                              )}
                            >
                              {lead.nationality === option ? (
                                <Check className="h-3 w-3" />
                              ) : null}
                            </span>
                            {option}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </SectionCard>

                <SectionCard
                  title="Anything we should know?"
                  subtitle="Dietary needs, mobility, celebrations — optional."
                >
                  <label htmlFor="lead-requests" className="sr-only">
                    Special requests
                  </label>
                  <textarea
                    id="lead-requests"
                    rows={4}
                    value={lead.requests}
                    onChange={(event) =>
                      setLead((current) => ({ ...current, requests: event.target.value }))
                    }
                    placeholder="e.g. vegetarian meals, ground-floor room, anniversary on day 3…"
                    className="field resize-none"
                  />
                </SectionCard>

                <label className="flex items-center gap-3 text-[13px] font-medium text-stone-600">
                  <input
                    type="checkbox"
                    checked={lead.updates}
                    onChange={(event) =>
                      setLead((current) => ({ ...current, updates: event.target.checked }))
                    }
                    className="h-[22px] w-[22px] rounded-[6px] accent-ink"
                  />
                  Send me trip updates on WhatsApp.
                </label>

                {mobileSummarySection}
                <StepActions
                  back={() => setStep(0)}
                  backLabel="Back to trip details"
                  backLabelShort="Back"
                  next={() => {
                    const missing = (["name", "email", "phone", "originCity", "originState"] as const).find((key) =>
                      key === "phone"
                        ? Boolean(phoneProblem(lead.phone, { required: true, noun: "WhatsApp number" }))
                        : key === "email"
                          ? !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email.trim())
                          : !lead[key].trim(),
                    );
                    if (missing) {
                      setShowLeadErrors(true);
                      // Bring the first empty field into view and put the cursor in it.
                      const input = document.getElementById(
                        { name: "lead-name", email: "lead-email", phone: "lead-phone", originCity: "lead-origin-city", originState: "lead-origin-state" }[missing],
                      );
                      input?.scrollIntoView({ behavior: "smooth", block: "center" });
                      input?.focus({ preventScroll: true });
                      return;
                    }
                    setShowLeadErrors(false);
                    setStep(hasAddons ? 2 : 3);
                  }}
                  nextLabel={hasAddons ? "Continue to add-ons" : "Continue to payment"}
                  nextLabelShort="Continue"
                />
              </>
            ) : null}

            {step === 2 ? (
              <>
                <SectionCard title="Recommended for this tour">
                  <div className="grid gap-3">
                    {tourAddons.map((addon) => {
                      const active = addons.includes(addon.id);
                      const quantity = addonQuantity(addon, adults, children);
                      return (
                        <button
                          key={addon.id}
                          type="button"
                          role="switch"
                          aria-checked={active}
                          onClick={() => toggleAddon(addon.id)}
                          className={cn(
                            "grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2 rounded-[20px] border p-4 text-left transition sm:grid-cols-[auto_minmax(0,1fr)_auto_auto] sm:items-center sm:gap-x-5 sm:gap-y-1 sm:p-5",
                            active
                              ? "border-ink bg-paper"
                              : "border-sand-300 bg-paper",
                          )}
                        >
                          <span
                            className={cn(
                              "col-start-1 row-start-1 grid h-11 w-11 shrink-0 place-items-center self-center rounded-[14px] sm:row-span-2",
                              active
                                ? "bg-gold-100 text-gold-600"
                                : "bg-sand-200 text-ink",
                            )}
                          >
                            <AddonIconView icon={addon.icon} />
                          </span>
                          <span className="col-start-2 row-start-1 min-w-0 self-center text-sm font-semibold text-ink">
                            {addon.title}
                          </span>
                          {addon.description ? (
                            <span className="col-span-2 col-start-2 row-start-2 block text-[13px] font-medium leading-5 text-stone-500 sm:col-span-1 sm:col-start-2 sm:row-start-2">
                              {addon.description}
                            </span>
                          ) : null}
                          <span
                            className={cn(
                              "col-span-2 col-start-2 flex flex-wrap items-baseline gap-x-2 text-sm font-semibold text-ink sm:col-span-1 sm:col-start-3 sm:row-start-1 sm:row-span-2 sm:flex-col sm:items-end sm:gap-0 sm:self-center sm:text-right",
                              addon.description ? "row-start-3" : "row-start-2",
                            )}
                          >
                            <span>{addon.price ? formatINR(addon.price) : "Free"}</span>
                            <span className="text-xs font-medium text-stone-500">
                              {addon.unit === "booking" ? "per booking" : `per person${quantity > 1 ? ` × ${quantity}` : ""}`}
                            </span>
                          </span>
                          <span
                            className={cn(
                              "relative col-start-3 row-start-1 h-7 w-12 shrink-0 self-center rounded-full transition sm:col-start-4 sm:row-span-2",
                              active ? "bg-ink" : "bg-sand-300",
                            )}
                          >
                            <span
                              className={cn(
                                "absolute top-1 h-5 w-5 rounded-full transition",
                                active ? "left-6 bg-gold-400" : "left-1 bg-paper",
                              )}
                            />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </SectionCard>

                {mobileSummarySection}
                <StepActions
                  back={() => setStep(1)}
                  backLabel="Back to lead traveller"
                  backLabelShort="Back"
                  next={() => setStep(3)}
                  nextLabel="Continue to payment"
                  nextLabelShort="Continue"
                />
              </>
            ) : null}

            {step === 3 ? (
              <>
                {hasDeposits ? (
                <SectionCard title="How much would you like to pay?">
                  <div className="grid gap-2.5">
                    {planOptions.map((option) => ({
                      id: option.id,
                      title: option.title,
                      description: option.id === "full"
                        ? option.discount ? `One payment, nothing to remember — and ${option.discount} off.` : "One payment, nothing to remember."
                        : `${formatINR(option.payNow)} today, ${formatINR(option.later)} later`,
                      price: option.payNow,
                    })).map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        aria-pressed={activePlan === option.id}
                        onClick={() => setPlan(option.id)}
                        className={cn(
                          "flex items-center gap-4 rounded-[14px] border-[1.5px] p-4 text-left transition",
                          activePlan === option.id
                            ? "border-blue-500 bg-blue-50"
                            : "border-sand-300 bg-paper hover:border-navy-300",
                        )}
                      >
                        <span
                          className={cn(
                            "grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full border-2",
                            activePlan === option.id ? "border-blue-500" : "border-sand-300",
                          )}
                        >
                          {activePlan === option.id ? (
                            <span className="h-2.5 w-2.5 rounded-full bg-blue-500" />
                          ) : null}
                        </span>
                        <span className="flex-1">
                          <span className="block text-sm font-semibold text-ink">
                            {option.title}
                          </span>
                          <span className="block text-[13px] font-medium text-stone-500">
                            {option.description}
                          </span>
                        </span>
                        <span className="text-sm font-semibold text-ink">
                          {formatINR(option.price)}
                        </span>
                      </button>
                    ))}
                  </div>
                </SectionCard>
                ) : null}

                <SectionCard title="Have a promo code?">
                  {promoRule ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] bg-success-soft px-4 py-3">
                      <p className="text-sm font-semibold text-success">
                        {promoWrongDate
                          ? `${promoRule.code} is only valid on selected dates. Pick one of those dates to use it.`
                          : promoBelowMinimum
                          ? `${promoRule.code} needs at least ${promoRule.minTravellers} travellers.`
                          : promoBeaten
                            ? `${promoRule.code} applied, but ${appliedDiscount?.rule.name} saves you more.`
                            : `✓ ${promoRule.code} applied. You save ${formatINR(appliedDiscount?.amount ?? 0)}.`}
                      </p>
                      <button type="button" onClick={removePromo} className="text-sm font-semibold text-stone-600 underline">
                        Remove
                      </button>
                    </div>
                  ) : (
                    <form
                      className="flex flex-wrap items-end gap-3"
                      onSubmit={(event) => {
                        event.preventDefault();
                        applyPromo();
                      }}
                    >
                      <div className="min-w-[200px] flex-1">
                        <label htmlFor="promo-code" className="field-label">
                          Code
                        </label>
                        <input
                          id="promo-code"
                          value={promo}
                          onChange={(event) => {
                            setPromo(event.target.value.toUpperCase());
                            if (promoStatus === "error") setPromoStatus("idle");
                          }}
                          placeholder="Enter your code"
                          aria-invalid={promoStatus === "error"}
                          aria-describedby={promoStatus === "error" ? "promo-error" : undefined}
                          className="field"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={!promo.trim() || promoStatus === "checking"}
                        className="btn btn-outline disabled:opacity-50"
                      >
                        {promoStatus === "checking" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                        Apply
                      </button>
                    </form>
                  )}
                  {promoStatus === "error" ? (
                    <p id="promo-error" className="mt-4 rounded-[12px] bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">
                      {promoError}
                    </p>
                  ) : null}
                  {appliedDiscount && !appliedDiscount.rule.code ? (
                    <p className="mt-4 text-sm font-semibold text-success">
                      ✓ {appliedDiscount.rule.name} is applied automatically.
                    </p>
                  ) : null}
                </SectionCard>

                <SectionCard
                  title="Billing & GST"
                  subtitle="Add your GSTIN to claim input credit."
                >
                  <input
                    id="booking-gstin"
                    value={gstin}
                    onChange={(event) => setGstin(event.target.value.toUpperCase().replace(/\s+/g, ""))}
                    placeholder="27ABCDE1234F1Z5"
                    aria-label="GSTIN"
                    aria-invalid={!gstinValid || undefined}
                    aria-describedby={!gstinValid ? "booking-gstin-error" : undefined}
                    autoComplete="off"
                    maxLength={15}
                    className={cn("field max-w-xs font-medium", !gstinValid && "border-danger")}
                  />
                  {!gstinValid ? (
                    <p id="booking-gstin-error" className="field-error" role="alert">
                      A GSTIN has 15 characters, like 27ABCDE1234F1Z5.
                    </p>
                  ) : null}
                </SectionCard>

                {mobileSummarySection}

                <label className="flex items-start gap-3 text-[13px] font-medium text-stone-600">
                  <input
                    type="checkbox"
                    checked={agree}
                    onChange={(event) => setAgree(event.target.checked)}
                    className="mt-0.5 h-[22px] w-[22px] rounded-[6px] accent-ink"
                  />
                  <span>
                    I agree to the <Link href="/terms" target="_blank" className="underline">booking terms</Link>,{" "}
                    <Link href="/cancellation-policy" target="_blank" className="underline">cancellation policy</Link> and{" "}
                    <Link href="/privacy-policy" target="_blank" className="underline">privacy policy</Link>.
                  </span>
                </label>

                {status === "error" ? (
                  <p className="rounded-[12px] bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">
                    {errorMessage ||
                      `We could not complete that payment. Please try again or call ${site.phone}.`}
                  </p>
                ) : null}

                <div className="flex flex-nowrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setStep(hasAddons ? 2 : 1)}
                    aria-label={hasAddons ? "Back to add-ons" : "Back to lead traveller"}
                    className="inline-flex min-h-8 shrink-0 items-center gap-2 whitespace-nowrap text-sm font-semibold leading-5 text-stone-600"
                  >
                    <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden />
                    <span className="sm:hidden">Back</span>
                    <span className="hidden sm:inline">
                      {hasAddons ? "Back to add-ons" : "Back to lead traveller"}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={!agree || status === "sending"}
                    onClick={submitBooking}
                    aria-label={`Pay ${formatINR(payNow)} now`}
                    className="btn btn-primary btn-lg shrink-0 disabled:opacity-50"
                  >
                    {status === "sending" ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : null}
                    Pay {formatINR(payNow)}
                    <span className="hidden sm:inline"> now</span>
                    <span className="btn-dot">→</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-5 pb-4 text-[13px] font-semibold text-stone-500">
                  <span>🔒 256-bit SSL</span>
                  <span>PCI-DSS compliant</span>
                  <span>Razorpay secured</span>
                  <span>IATA accredited</span>
                </div>
              </>
            ) : null}
          </div>
        </div>

        <aside className="hidden xl:sticky xl:top-24 xl:block">
          <div className="rounded-[20px] border border-sand-300 bg-paper p-6 shadow-[0_16px_40px_-32px_rgba(11,39,53,0.3)]">
            {summaryBody}
          </div>
        </aside>
      </div>

      {summaryOpen ? (
        <div
          className="fixed inset-0 z-[70] xl:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Booking details"
        >
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            onClick={() => setSummaryOpen(false)}
            className="animate-sheet-fade absolute inset-0 h-full w-full bg-ink/50"
          />
          <div ref={summarySheetRef} className="animate-sheet-up absolute inset-x-0 bottom-0 flex max-h-[90dvh] flex-col overflow-hidden rounded-t-[24px] bg-sand-100 shadow-[0_-16px_48px_-24px_rgba(11,39,53,0.45)]">
            <div className="shrink-0 px-3 pb-2 pt-2">
              <div className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-sand-300" />
              <div className="flex items-center justify-between px-2">
                <p className="type-title text-ink">Booking details</p>
                <button
                  ref={summaryCloseRef}
                  type="button"
                  onClick={() => setSummaryOpen(false)}
                  aria-label="Close booking details"
                  className="grid h-9 w-9 place-items-center rounded-full bg-paper text-ink transition hover:bg-sand-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
              <div className="rounded-[20px] border border-sand-300 bg-paper p-5">
                {summaryBody}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function CheckoutHeader({
  step,
  email,
  hasAddons,
  onStepSelect,
}: {
  step: number;
  email: string;
  hasAddons: boolean;
  onStepSelect?: (step: number) => void;
}) {
  // Without add-ons the Add-ons step is hidden; positions keep their step numbers for done/current.
  const steps = STEPS.map((label, index) => ({ label, index })).filter((item) => hasAddons || item.label !== "Add-ons");
  return (
    <div className="sticky top-0 z-40 border-b border-sand-300 bg-paper/90 backdrop-blur-xl">
      <div className="container-page flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          {steps.map(({ label, index }, position) => {
            const done = index < step;
            const current = index === step;
            const stepBody = (
              <>
                <span
                  className={cn(
                    "grid h-8 w-8 place-items-center rounded-full text-xs font-semibold",
                    done
                      ? "bg-gold-400 text-ink"
                      : current
                        ? "bg-ink text-gold-400"
                        : "border border-sand-300 bg-paper text-stone-500",
                  )}
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : position + 1}
                </span>
                <span
                  className={cn(
                    "text-[13px] font-semibold sm:block",
                    !current && "hidden",
                    done || current ? "text-ink" : "text-stone-500",
                  )}
                >
                  {label}
                </span>
              </>
            );
            return (
              <div key={label} className="flex items-center gap-2.5">
                {position ? (
                  <span
                    className={cn(
                      "h-px w-5 border-t-[1.5px] border-dashed",
                      index <= step ? "border-gold-600" : "border-sand-300",
                    )}
                  />
                ) : null}
                {done && onStepSelect ? (
                  <button
                    type="button"
                    onClick={() => onStepSelect(index)}
                    aria-label={`Go back to ${label}`}
                    className="flex cursor-pointer items-center gap-2.5 rounded-full text-left transition hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700"
                  >
                    {stepBody}
                  </button>
                ) : (
                  <div className="flex items-center gap-2.5">{stepBody}</div>
                )}
              </div>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <Link
            href="/account"
            className="flex items-center gap-1.5 text-[13px] font-semibold text-stone-500 transition hover:text-ink"
          >
            <UserRound className="h-3.5 w-3.5" />
            <span className="max-w-[210px] truncate">{email}</span>
          </Link>
          <p className="flex items-center gap-1.5 text-[13px] font-semibold text-success">
            <Lock className="h-3.5 w-3.5" /> Secure checkout
          </p>
        </div>
      </div>
    </div>
  );
}

function SectionCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-[20px] border border-sand-300 bg-paper p-6 md:p-8">
      <h2 className="type-h4 text-ink">{title}</h2>
      {subtitle ? (
        <p className="type-small mt-1.5 text-stone-500">{subtitle}</p>
      ) : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Counter({
  label,
  sub,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  sub: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-[14px] border border-sand-300 bg-paper px-4 py-3 sm:px-4 sm:py-3">
      <div>
        <p className="text-sm font-semibold text-ink">{label}</p>
        <p className="mt-0.5 text-[13px] font-medium leading-5 text-stone-500">{sub}</p>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <button
          type="button"
          onClick={() => onChange(Math.max(min, value - 1))}
          disabled={value <= min}
          className="grid h-10 w-10 place-items-center rounded-full border border-sand-300 text-ink disabled:cursor-not-allowed disabled:opacity-40"
          aria-label={`Remove one ${label.toLowerCase()}`}
        >
          <Minus className="h-4 w-4" />
        </button>
        <span className="w-5 text-center text-sm font-semibold text-ink">{value}</span>
        <button
          type="button"
          onClick={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max}
          className="grid h-10 w-10 place-items-center rounded-full bg-ink text-gold-400 disabled:cursor-not-allowed disabled:opacity-40"
          aria-label={`Add one ${label.toLowerCase()}`}
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function StepActions({
  back,
  backHref,
  backLabel,
  backLabelShort,
  next,
  nextLabel = "Continue",
  nextLabelShort,
}: {
  back?: () => void;
  backHref?: string;
  backLabel: string;
  backLabelShort?: string;
  next: () => void;
  nextLabel?: string;
  nextLabelShort?: string;
}) {
  const shortBack = backLabelShort ?? backLabel;
  const shortNext = nextLabelShort ?? nextLabel;
  const backContent = (
    <>
      <ArrowLeft className="h-4 w-4 shrink-0" />
      <span className="sm:hidden">{shortBack}</span>
      <span className="hidden sm:inline">{backLabel}</span>
    </>
  );
  return (
    <div className="flex flex-nowrap items-center justify-between gap-3">
      {backHref ? (
        <Link
          href={backHref}
          aria-label={backLabel}
          className="inline-flex min-h-8 shrink-0 items-center gap-2 whitespace-nowrap text-sm font-semibold text-stone-600"
        >
          {backContent}
        </Link>
      ) : (
        <button
          type="button"
          onClick={back}
          aria-label={backLabel}
          className="inline-flex min-h-8 shrink-0 items-center gap-2 whitespace-nowrap text-sm font-semibold text-stone-600"
        >
          {backContent}
        </button>
      )}
      <button
        type="button"
        onClick={next}
        aria-label={nextLabel}
        className="btn btn-ink btn-lg shrink-0"
      >
        <span className="sm:hidden">{shortNext}</span>
        <span className="hidden sm:inline">{nextLabel}</span>
        <span className="btn-dot">→</span>
      </button>
    </div>
  );
}
