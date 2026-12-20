"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { setSelectedDeparture } from "@/lib/selected-departure";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Popover } from "@base-ui/react/popover";
import {
  CalendarDays,
  ChevronDown,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  ShieldCheck,
} from "lucide-react";
import type { TourDeparture } from "@/lib/types";
import { fallbackDepartures } from "@/lib/tour-departures";
import { phoneHref, whatsappLink } from "@/lib/site-text";
import { cn, formatINR } from "@/lib/utils";
import { useScrollingSticky } from "@/lib/use-scrolling-sticky";
import type { TourCity } from "@/lib/tour-cities";
import { Select } from "@/components/ui/select";
import { DepartureCalendar } from "@/components/site/departure-calendar";
import { paymentPlansShort, type PaymentPlans } from "@/lib/payment-plans";

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

export type BookingCardTier = { key: string; label: string; price: number; childPrice?: number; oldPrice?: number };
export type ExpertContact = { phone: string; whatsapp: string };

const longDateFormatter = new Intl.DateTimeFormat("en-IN", {
  weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});

function seatLabel(seatsLeft: number) {
  if (seatsLeft <= 0) return "Sold out";
  if (seatsLeft <= 5) return `Only ${seatsLeft} left`;
  return `${seatsLeft} seats left`;
}

export function BookingCard({
  tourSlug,
  basePrice,
  oldPrice,
  childPrice: childPriceSetting,
  departures,
  sampleDates = true,
  offerDepartureIds = [],
  cities,
  tourTitle,
  tourType = "group",
  tiers = [],
  selectedTier,
  minDate,
  contact,
  paymentPlans,
}: {
  /** The tour's deposit options, for the reassurance line. */
  paymentPlans: PaymentPlans;
  tourType?: "group" | "private";
  /** Private tours: every bookable category. */
  tiers?: BookingCardTier[];
  selectedTier?: string;
  /** Private tours: earliest travel date (YYYY-MM-DD). */
  minDate?: string;
  contact: ExpertContact;
  tourSlug: string;
  basePrice: number;
  oldPrice?: number;
  childPrice?: number;
  departures: TourDeparture[];
  /** Show sample dates when the tour has none. Off when real dates exist but are hidden. */
  sampleDates?: boolean;
  /** Departures with an automatic date-limited offer. */
  offerDepartureIds?: string[];
  tourTitle: string;
  cities: TourCity[];
}) {
  const router = useRouter();
  const isPrivate = tourType === "private";
  const tier = tiers.find((item) => item.key === selectedTier) ?? tiers[0];
  const fallback = useMemo(
    () => fallbackDepartures(basePrice, tourSlug),
    [basePrice, tourSlug],
  );

  const allDates = isPrivate ? [] : departures.length || !sampleDates ? departures : fallback;
  const [travelDate, setTravelDate] = useState("");
  const [selectedId, setSelectedId] = useState(
    allDates.find((date) => date.bookable)?._id ?? allDates[0]?._id ?? "",
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [city, setCity] = useState(cities[0]?.name ?? "");
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(1);

  const selected = allDates.find((date) => date._id === selectedId) ?? allDates[0];
  const cityOption = cities.find((item) => item.name === city) ?? cities[0];
  const adultPrice = isPrivate ? tier?.price ?? basePrice : selected?.price ?? basePrice;
  const childPrice = (isPrivate ? tier?.childPrice : childPriceSetting) ?? adultPrice;
  const shownOldPrice = isPrivate ? tier?.oldPrice : oldPrice;
  const travellers = adults + children;
  const total = adultPrice * adults + childPrice * children;

  // Sample dates are placeholders, so they never reach the PDF.
  const pdfDate = isPrivate ? travelDate : departures.length ? selected?.startDate : undefined;
  useEffect(() => {
    setSelectedDeparture(pdfDate ? { date: pdfDate, price: isPrivate ? undefined : adultPrice } : undefined);
    return () => setSelectedDeparture(undefined);
  }, [pdfDate, adultPrice, isPrivate]);

  const bookingParams = new URLSearchParams();
  if (isPrivate) {
    if (tier) bookingParams.set("tier", tier.key);
    if (travelDate) bookingParams.set("date", travelDate);
  } else if (selected) bookingParams.set("date", selected.startDate);
  if (cityOption.name) bookingParams.set("city", cityOption.name);
  bookingParams.set("adults", String(adults));
  bookingParams.set("children", String(children));
  const bookingHref = `/tours/${tourSlug}/book?${bookingParams.toString()}`;

  return (
    <div className="rounded-[20px] border border-sand-300 bg-paper p-6 shadow-[0_24px_56px_-36px_rgba(11,39,53,0.28)] sm:p-6">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {isPrivate ? <span className="badge badge-blue">Private tour</span> : null}
        {shownOldPrice && shownOldPrice > adultPrice ? (
          <span className="text-sm font-medium text-stone-500 line-through">
            {formatINR(shownOldPrice)}
          </span>
        ) : null}
        {shownOldPrice && shownOldPrice > adultPrice ? (
          <span className="badge badge-success">
            Save {formatINR(shownOldPrice - adultPrice)}
          </span>
        ) : null}
      </div>
      <p className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="text-[24px] font-semibold leading-none tracking-[-0.03em] text-ink">
          {formatINR(adultPrice)}
        </span>
        <span className="inline-flex flex-wrap items-center gap-2 text-[13px] font-medium text-stone-500">
          per person
          {isPrivate && tier ? (
            <span className="rounded-full border border-sand-300 px-2 py-0.5 text-[11px] font-semibold text-stone-600">
              {tier.label}
            </span>
          ) : null}
        </span>
      </p>

      {isPrivate && tiers.length > 1 ? (
        <fieldset className="mt-5">
          <legend className="type-label text-navy-500">Tour category</legend>
          <div className="mt-3 grid gap-2" style={{ gridTemplateColumns: `repeat(${tiers.length}, minmax(0, 1fr))` }}>
            {tiers.map((option) => {
              const active = option.key === tier?.key;
              return (
                <button key={option.key} type="button" aria-pressed={active}
                  onClick={() => {
                    if (active) return;
                    const params = new URLSearchParams(window.location.search);
                    params.set("tier", option.key);
                    router.replace(`?${params.toString()}`, { scroll: false });
                  }}
                  className={cn(
                    "rounded-[14px] border-[1.5px] px-2 py-2.5 text-center transition",
                    active ? "border-blue-500 bg-blue-50" : "border-sand-300 bg-paper hover:border-navy-300",
                  )}>
                  <span className="block text-[13px] font-semibold text-ink">{option.label}</span>
                  <span className="mt-0.5 block text-xs font-medium tabular-nums text-stone-500">{formatINR(option.price)}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
      ) : null}

      <p id="departure-date-label" className="type-label mt-5 text-navy-500">
        {isPrivate ? "Travel date" : "Departure date"}
      </p>

      {isPrivate ? (
        <>
          <label htmlFor="private-travel-date" className="sr-only">Travel date</label>
          <div className="mt-3">
            <input id="private-travel-date" type="date" min={minDate} value={travelDate}
              onChange={(event) => setTravelDate(event.target.value && minDate && event.target.value < minDate ? minDate : event.target.value)}
              className="field cursor-pointer font-medium" aria-describedby="private-date-hint" />
          </div>
          <p id="private-date-hint" className="mt-2 text-xs font-medium text-stone-500">
            {travelDate
              ? `Starts ${longDateFormatter.format(new Date(`${travelDate}T00:00:00Z`))}, any day works`
              : minDate ? `Any day from ${longDateFormatter.format(new Date(`${minDate}T00:00:00Z`))}` : "Any day you like"}
          </p>
        </>
      ) : selected ? (
        <Popover.Root open={pickerOpen} onOpenChange={setPickerOpen}>
        <Popover.Trigger
          aria-labelledby="departure-date-label departure-date-value"
          className="field mt-3 flex cursor-pointer items-center gap-3 text-left hover:border-navy-300"
        >
          <CalendarDays aria-hidden="true" className="h-[18px] w-[18px] shrink-0 text-stone-500" />
          <span id="departure-date-value" className="min-w-0 flex-1 truncate font-medium">
            {dateFormatter.format(new Date(`${selected.startDate}T00:00:00Z`))}
          </span>
          <span
            className={cn(
              "shrink-0 text-[13px] font-medium tabular-nums",
              selected.seatsLeft > 0 && selected.seatsLeft <= 5
                ? "text-gold-700"
                : "text-stone-500",
            )}
          >
            {selected.bookable || selected.availability === "soldout" ? seatLabel(selected.seatsLeft) : selected.availabilityLabel}
          </span>
          <ChevronDown aria-hidden="true" className={cn("h-4 w-4 shrink-0 text-stone-500 transition duration-200", pickerOpen && "rotate-180")} />
        </Popover.Trigger>
        <Popover.Portal>
          {/* Always below the field and never flipped, so changing month only grows or shrinks the bottom edge. */}
          <Popover.Positioner
            side="bottom"
            align="start"
            sideOffset={8}
            collisionAvoidance={{ side: "none", align: "shift", fallbackAxisSide: "none" }}
            className="z-[60]"
          >
            <Popover.Popup
              aria-label="Choose a departure"
              className="max-h-[var(--available-height)] w-[max(var(--anchor-width),340px)] max-w-[calc(100vw-24px)] overflow-y-auto overscroll-contain rounded-2xl border border-stone-200 bg-white p-4 shadow-[0_24px_64px_-24px_rgba(11,39,53,0.35)] ring-1 ring-black/5 outline-none"
            >
              <DepartureCalendar
                dates={allDates}
                selectedId={selectedId}
                onSelect={(id) => {
                  setSelectedId(id);
                  setPickerOpen(false);
                }}
                offerIds={new Set(offerDepartureIds)}
              />
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
        </Popover.Root>
      ) : (
        <p className="mt-3 rounded-[14px] border border-dashed border-sand-300 bg-sand-100 px-4 py-3 text-[13px] font-medium text-stone-600">
          New dates are being finalised. Ask us for the next departure.
        </p>
      )}


      <div className="mt-6">
        <label
          htmlFor="departure-city"
          className="type-label block text-navy-500"
        >
          {isPrivate ? "Starting city" : "Departure city"}
        </label>
        <Select
          id="departure-city"
          value={city}
          onValueChange={setCity}
          className="mt-3 h-10 py-0 text-sm font-semibold"
        >
          {cities.map((item) => (
            <option key={item.name} value={item.name}>
              {item.name}
            </option>
          ))}
        </Select>
      </div>

      <div className="mt-6">
        <p className="type-label text-navy-500">Travellers</p>
        <div className="mt-2 grid gap-2">
          {[
            { label: "Adults", sub: `10+ years, ${formatINR(adultPrice)}`, value: adults, set: setAdults, min: 1 },
            { label: "Children", sub: `Under 10 years, ${formatINR(childPrice)}`, value: children, set: setChildren, min: 0 },
          ].map((traveller) => (
            <div
              key={traveller.label}
              className="flex items-center justify-between rounded-[14px] border border-sand-300 bg-paper px-4 py-2.5"
            >
              <span>
                <span className="block text-sm font-semibold text-ink">
                  {traveller.label}
                </span>
                <span className="block text-xs font-medium text-stone-500">
                  {traveller.sub}
                </span>
              </span>
              <span className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    traveller.set(Math.max(traveller.min, traveller.value - 1))
                  }
                  className="grid h-[34px] w-[34px] place-items-center rounded-full border border-sand-300 bg-paper text-ink transition hover:border-navy-300 disabled:cursor-not-allowed disabled:opacity-40"
                  disabled={traveller.value <= traveller.min}
                  aria-label={`Remove one ${traveller.label.toLowerCase()}`}
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-5 text-center text-sm font-semibold tabular-nums text-ink">
                  {traveller.value}
                </span>
                <button
                  type="button"
                  onClick={() => traveller.set(traveller.value + 1)}
                  className="grid h-[34px] w-[34px] place-items-center rounded-full bg-ink text-gold-400 transition hover:bg-navy-800"
                  aria-label={`Add one ${traveller.label.toLowerCase()}`}
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-6 rounded-[14px] border border-sand-300 bg-sand-50 p-4">
        <div className="space-y-2.5 text-sm">
          <div className="flex items-center justify-between gap-3">
            <span className="text-stone-600">
              {adults} adult{adults === 1 ? "" : "s"} × {formatINR(adultPrice)}
            </span>
            <span className="font-semibold tabular-nums text-ink">
              {formatINR(adultPrice * adults)}
            </span>
          </div>
          {children ? (
            <div className="flex items-center justify-between gap-3">
              <span className="text-stone-600">
                {children} child{children === 1 ? "" : "ren"} ×{" "}
                {formatINR(childPrice)}
              </span>
              <span className="font-semibold tabular-nums text-ink">
                {formatINR(childPrice * children)}
              </span>
            </div>
          ) : null}
        </div>

        <div className="route-line my-3.5" />

        <div className="flex items-baseline justify-between gap-3">
          <span className="text-sm font-semibold text-ink">
            Tour price, {travellers}{" "}
            {travellers === 1 ? "traveller" : "travellers"}
          </span>
          <span className="type-title tabular-nums text-ink">
            {formatINR(total)}
          </span>
        </div>
      </div>

      <Link
        href={bookingHref}
        className="btn btn-primary btn-lg mt-5 w-full"
      >
        {isPrivate ? "Book this private tour" : "Reserve my seats"}
        <span className="btn-dot">→</span>
      </Link>
      <a
        href={whatsappLink(contact.whatsapp, `Hi Hidden Miles! I have a question about the ${tourTitle}${isPrivate && tier ? ` (${tier.label})` : ""} tour.`)}
        target="_blank"
        rel="noopener noreferrer"
        className="btn btn-outline mt-2 w-full"
      >
        <MessageCircle className="h-4 w-4" aria-hidden="true" />
        Ask a question on WhatsApp
      </a>

      <div className="mt-4 space-y-2">
        {[
          isPrivate ? "Just your group, on the day you choose" : "Free date change up to 30 days before",
          paymentPlansShort(paymentPlans),
          "Secure payment via UPI, cards & net banking",
        ].map((point) => (
          <p
            key={point}
            className="flex items-center gap-2 text-[13px] font-medium text-stone-600"
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-success" />
            {point}
          </p>
        ))}
      </div>

      <div className="mt-5 flex items-center gap-3 rounded-[14px] border border-sand-300 bg-sand-50 p-3.5">
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-semibold text-ink">
            Talk to our travel expert
          </span>
          <a href={phoneHref(contact.phone)} className="block text-xs font-medium text-stone-500 hover:text-ink">
            {contact.phone}
          </a>
        </span>
        <a
          href={phoneHref(contact.phone)}
          aria-label={`Call our travel expert on ${contact.phone}`}
          title="Call"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink text-gold-400 transition hover:bg-navy-800"
        >
          <Phone className="h-4 w-4" aria-hidden="true" />
        </a>
        <a
          href={whatsappLink(contact.whatsapp, `Hi Hidden Miles! I'd like to talk to an expert about the ${tourTitle} tour.`)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat with our travel expert on WhatsApp"
          title="WhatsApp"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#25D366] text-white transition hover:brightness-95"
        >
          <WhatsAppIcon className="h-[18px] w-[18px]" />
        </a>
      </div>
    </div>
  );
}

/**
 * Keeps the booking card in view on desktop. When the card is taller than the
 * viewport it scrolls with the page until its end is visible, and back up
 * until its top is visible, then sticks.
 */
export function BookingCardDock({ children }: { children: ReactNode }) {
  const node = useScrollingSticky<HTMLDivElement>();

  return (
    <div ref={node} className="lg:sticky">
      {children}
    </div>
  );
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.49s1.07 2.89 1.22 3.09c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2.01-1.42.25-.7.25-1.3.17-1.42-.07-.13-.27-.2-.57-.35zM12.04 21.5h-.01a9.45 9.45 0 0 1-4.82-1.32l-.35-.21-3.58.94.96-3.49-.23-.36a9.43 9.43 0 0 1-1.45-5.03c0-5.22 4.25-9.46 9.48-9.46 2.53 0 4.91.99 6.7 2.78a9.4 9.4 0 0 1 2.77 6.69c0 5.22-4.25 9.46-9.47 9.46zm8.06-17.53A11.33 11.33 0 0 0 12.04.64C5.76.64.65 5.75.65 12.03c0 2 .52 3.96 1.52 5.69L.55 23.6l6.03-1.58a11.4 11.4 0 0 0 5.45 1.39h.01c6.28 0 11.39-5.11 11.39-11.39 0-3.04-1.18-5.9-3.33-8.05z" />
    </svg>
  );
}
