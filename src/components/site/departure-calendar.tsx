"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { TourDeparture } from "@/lib/types";
import { calendarDays, dateLabel, monthLabel } from "@/lib/departure-dates";
import { cn, formatINR } from "@/lib/utils";

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function DepartureCalendar({
  dates,
  selectedId,
  onSelect,
  offerIds,
}: {
  dates: TourDeparture[];
  selectedId: string;
  onSelect: (id: string) => void;
  offerIds: Set<string>;
}) {
  const byDate = useMemo(() => {
    const map = new Map<string, TourDeparture>();
    for (const departure of dates) {
      const current = map.get(departure.startDate);
      if (!current || (!current.bookable && departure.bookable)) map.set(departure.startDate, departure);
    }
    return map;
  }, [dates]);

  const months = useMemo(
    () => [...new Set(dates.map((departure) => departure.startDate.slice(0, 7)))].sort(),
    [dates],
  );
  const earliestMonth = months[0] ?? "";
  const selected = dates.find((departure) => departure._id === selectedId) ?? dates[0];
  const [month, setMonth] = useState(() => selected?.startDate.slice(0, 7) ?? earliestMonth);

  const days = useMemo(() => calendarDays(month), [month]);
  const monthIndex = months.indexOf(month);
  // Arrows step between months that have departures, so there are no empty pages to click through.
  const previousMonth = monthIndex > 0 ? months[monthIndex - 1] : months.filter((item) => item < month).at(-1);
  const nextMonth = monthIndex >= 0 ? months[monthIndex + 1] : months.find((item) => item > month);
  const countByMonth = useMemo(() => {
    const counts = new Map<string, number>();
    for (const departure of dates) {
      const key = departure.startDate.slice(0, 7);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }, [dates]);

  const navButton =
    "grid h-9 w-9 place-items-center rounded-full border border-sand-300 bg-paper text-ink transition hover:border-stone-400 hover:bg-sand-100 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-sand-300 disabled:hover:bg-paper";

  return (
    <div>
      {months.length > 1 ? (
        <div className="-mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]" role="tablist" aria-label="Departure months">
          {months.map((item) => {
            const current = item === month;
            const count = countByMonth.get(item) ?? 0;
            return (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={current}
                onClick={() => setMonth(item)}
                className={cn(
                  "shrink-0 rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition",
                  current
                    ? "border-ink bg-ink text-paper"
                    : "border-sand-300 bg-paper text-ink hover:border-stone-400",
                )}
              >
                {shortMonth(item)}
                <span className={cn("ml-1.5 font-medium", current ? "text-gold-400" : "text-stone-500")}>{count}</span>
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => previousMonth && setMonth(previousMonth)}
          disabled={!previousMonth}
          aria-label="Previous month with departures"
          className={navButton}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <p className="text-center text-base font-semibold text-ink" aria-live="polite">
          {monthLabel(month)}
        </p>
        <button
          type="button"
          onClick={() => nextMonth && setMonth(nextMonth)}
          disabled={!nextMonth}
          aria-label="Next month with departures"
          className={navButton}
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 grid grid-cols-7 gap-1 sm:gap-1.5" role="grid" aria-label={monthLabel(month)}>
        {weekdays.map((weekday) => (
          <span key={weekday} className="pb-1 text-center text-[11px] font-semibold text-stone-400">
            {weekday}
          </span>
        ))}
        {days.map((date, index) => {
          if (!date) return <span key={`blank-${index}`} aria-hidden="true" />;
          const dayNumber = Number(date.slice(-2));
          const departure = byDate.get(date);
          if (!departure) {
            return (
              <span
                key={date}
                className="flex h-11 items-center justify-center text-[13px] font-medium text-stone-300 sm:h-12"
              >
                {dayNumber}
              </span>
            );
          }

          const sold = !departure.bookable;
          const full = departure.availability === "soldout";
          const active = selectedId === departure._id;
          const offer = offerIds.has(departure._id);
          const status = full ? "Waitlist" : sold ? departure.availabilityLabel : "";

          return (
            <button
              key={departure._id}
              type="button"
              disabled={sold}
              onClick={() => onSelect(departure._id)}
              aria-pressed={active}
              aria-label={`${dateLabel(date)}, ${full ? "sold out" : formatINR(departure.price)}${
                status ? `, ${status}` : ""
              }`}
              className={cn(
                "relative flex h-11 flex-col items-center justify-center rounded-xl text-center transition sm:h-12",
                active
                  ? "bg-ink text-paper shadow-[0_12px_24px_-14px_rgba(11,39,53,0.7)]"
                  : sold
                    ? "cursor-not-allowed bg-sand-100 text-stone-400"
                    : "bg-gold-50 text-ink ring-1 ring-inset ring-gold-200 hover:bg-gold-100 hover:ring-gold-300",
              )}
            >
              {offer ? (
                <span
                  className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-gold-500"
                  aria-hidden="true"
                />
              ) : null}
              <span className={cn("text-sm font-bold leading-4", sold && "line-through")}>{dayNumber}</span>
              <span
                className={cn(
                  "mt-1 hidden text-[10px] font-semibold leading-3 tabular-nums sm:block",
                  active ? "text-gold-400" : sold ? "text-stone-400" : "text-gold-700",
                )}
              >
                {sold ? (full ? "Sold out" : status) : compactINR(departure.price)}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-stone-500">
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-[4px] bg-gold-50 ring-1 ring-inset ring-gold-200" aria-hidden="true" />
          Available
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-[4px] bg-sand-100" aria-hidden="true" />
          Sold out
        </span>
        {offerIds.size ? (
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-gold-500" aria-hidden="true" />
            Special offer
          </span>
        ) : null}
      </div>

      {selected ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-2xl border border-sand-300 bg-sand-50 px-4 py-3">
          <span>
            <span className="block text-xs font-medium text-stone-500">Selected departure</span>
            <span className="block text-sm font-semibold text-ink">{dateLabel(selected.startDate)}</span>
          </span>
          <span className="text-right">
            <span className="block text-sm font-semibold tabular-nums text-ink">{formatINR(selected.price)}</span>
            <span className="block text-xs font-medium text-stone-500">
              {selected.availability === "soldout"
                ? "Waitlist"
                : selected.bookable
                  ? `${selected.seatsLeft} ${selected.seatsLeft === 1 ? "seat" : "seats"} left`
                  : selected.availabilityLabel}
            </span>
          </span>
        </div>
      ) : null}
    </div>
  );
}

const shortMonthFormatter = new Intl.DateTimeFormat("en-IN", { month: "short", year: "2-digit", timeZone: "UTC" });

function shortMonth(month: string) {
  return shortMonthFormatter.format(new Date(`${month}-01T00:00:00Z`)).replace(" ", " ’");
}

/** ₹36,990 → ₹37k, ₹1,07,990 → ₹1.08L: fits a calendar cell. */
function compactINR(value: number) {
  if (value >= 100000) return `₹${(value / 100000).toFixed(value >= 1000000 ? 0 : 2).replace(/\.?0+$/, "")}L`;
  if (value >= 1000) return `₹${Math.round(value / 1000)}k`;
  return formatINR(value);
}
