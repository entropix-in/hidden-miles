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

  const navButton =
    "grid h-8 w-8 place-items-center rounded-full border border-sand-300 bg-paper text-ink transition hover:border-stone-400 hover:bg-sand-100 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-sand-300 disabled:hover:bg-paper";

  return (
    <div>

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
        <p className="text-center text-[15px] font-semibold text-ink" aria-live="polite">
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

      <div className="mt-3 grid grid-cols-7 gap-x-1.5 gap-y-1.5" role="grid" aria-label={monthLabel(month)}>
        {weekdays.map((weekday) => (
          <span key={weekday} className="pb-0.5 text-center text-[11px] font-semibold text-stone-400">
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
                className="flex h-10 items-center justify-center text-[13px] font-medium text-stone-300 sm:h-11"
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
                "relative flex h-10 flex-col items-center justify-center rounded-[10px] text-center transition sm:h-11",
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
                  "mt-0.5 hidden text-[10px] font-semibold leading-3 tabular-nums sm:block",
                  active ? "text-gold-400" : sold ? "text-stone-400" : "text-gold-700",
                )}
              >
                {sold ? (full ? "Sold out" : status) : compactINR(departure.price)}
              </span>
            </button>
          );
        })}
      </div>

    </div>
  );
}

/** ₹36,990 → ₹37k, ₹1,07,990 → ₹1.08L: fits a calendar cell. */
function compactINR(value: number) {
  if (value >= 10000000) return `₹${(value / 10000000).toFixed(2).replace(/\.?0+$/, "")}Cr`;
  if (value >= 100000) return `₹${(value / 100000).toFixed(2).replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "")}L`;
  if (value >= 1000) return `₹${Math.round(value / 1000)}k`;
  return formatINR(value);
}
