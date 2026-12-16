"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { TourDeparture } from "@/lib/types";
import { calendarDays, dateLabel, monthLabel, shiftMonth } from "@/lib/departure-dates";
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
  const latestMonth = months[months.length - 1] ?? "";
  const selected = dates.find((departure) => departure._id === selectedId) ?? dates[0];
  const [month, setMonth] = useState(() => selected?.startDate.slice(0, 7) ?? earliestMonth);

  const days = useMemo(() => calendarDays(month), [month]);
  const canGoBack = Boolean(earliestMonth && month > earliestMonth);
  const canGoForward = Boolean(latestMonth && month < latestMonth);

  return (
    <div className="rounded-[16px] border border-sand-300 bg-sand-50 p-3 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setMonth((current) => shiftMonth(current, -1))}
          disabled={!canGoBack}
          aria-label="Previous month"
          className="grid h-9 w-9 place-items-center rounded-full border border-sand-300 bg-paper text-ink transition hover:border-navy-300 disabled:cursor-not-allowed disabled:opacity-35"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <p className="type-title text-center text-ink" aria-live="polite">
          {monthLabel(month)}
        </p>
        <button
          type="button"
          onClick={() => setMonth((current) => shiftMonth(current, 1))}
          disabled={!canGoForward}
          aria-label="Next month"
          className="grid h-9 w-9 place-items-center rounded-full border border-sand-300 bg-paper text-ink transition hover:border-navy-300 disabled:cursor-not-allowed disabled:opacity-35"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-4 grid grid-cols-7 gap-1 sm:gap-1.5" role="grid" aria-label={monthLabel(month)}>
        {weekdays.map((weekday) => (
          <span key={weekday} className="pb-1 text-center text-[11px] font-semibold uppercase tracking-wide text-navy-500">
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
                className="flex min-h-[54px] items-center justify-center rounded-[10px] text-[13px] font-medium text-navy-300 sm:min-h-[82px]"
              >
                {dayNumber}
              </span>
            );
          }

          const sold = !departure.bookable;
          const full = departure.availability === "soldout";
          const low = !sold && departure.seatsLeft <= 5;
          const active = selectedId === departure._id;
          const offer = offerIds.has(departure._id);

          return (
            <button
              key={departure._id}
              type="button"
              disabled={sold}
              onClick={() => onSelect(departure._id)}
              aria-pressed={active}
              aria-label={`${dateLabel(date)}, ${full ? "sold out" : formatINR(departure.price)}, ${
                full ? "waitlist" : sold ? departure.availabilityLabel : `${departure.seatsLeft} seats left`
              }`}
              className={cn(
                "relative flex min-h-[54px] flex-col items-center justify-center rounded-[10px] border-[1.5px] px-1 py-1.5 text-center transition sm:min-h-[82px] sm:px-2",
                active
                  ? "border-ink bg-ink text-paper shadow-[0_10px_24px_-16px_rgba(11,39,53,0.6)]"
                  : sold
                    ? "border-sand-200 bg-sand-100 text-navy-400"
                    : "border-sand-300 bg-paper text-ink hover:border-navy-300 hover:bg-sand-50",
              )}
            >
              {offer ? (
                <span
                  className={cn(
                    "absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full",
                    active ? "bg-gold-400" : "bg-gold-500",
                  )}
                  aria-hidden="true"
                />
              ) : null}
              <span className={cn("text-[13px] font-semibold leading-4 sm:text-sm", sold && "line-through")}>
                {dayNumber}
              </span>
              <span
                className={cn(
                  "mt-1 hidden text-[10px] font-medium leading-3 sm:block",
                  active ? "text-navy-100" : "text-navy-500",
                )}
              >
                {full ? "Sold out" : formatINR(departure.price)}
              </span>
              <span
                className={cn(
                  "mt-0.5 hidden text-[10px] font-semibold leading-3 sm:block",
                  active ? "text-gold-400" : sold ? "text-navy-500" : low ? "text-danger" : "text-success",
                )}
              >
                {full ? "Waitlist" : sold ? departure.availabilityLabel : `${departure.seatsLeft} seats left`}
              </span>
              <span
                className={cn(
                  "mt-1.5 h-1.5 w-1.5 rounded-full sm:hidden",
                  active ? "bg-gold-400" : sold ? "bg-sand-300" : low ? "bg-danger" : "bg-success",
                )}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>

      {selected ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-sand-100 px-3.5 py-2.5 text-[13px]">
          <span className="font-semibold text-ink">{dateLabel(selected.startDate)}</span>
          <span className={cn("font-medium", selected.bookable ? "text-navy-700" : "text-navy-500")}>
            {formatINR(selected.price)} ·{" "}
            {selected.availability === "soldout"
              ? "Waitlist"
              : selected.bookable
                ? `${selected.seatsLeft} seats left`
                : selected.availabilityLabel}
          </span>
        </div>
      ) : null}
    </div>
  );
}
