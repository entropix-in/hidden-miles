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
    <>
      <div className="rounded-[12px] border border-sand-300 bg-sand-50 p-2 sm:p-3">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setMonth((current) => shiftMonth(current, -1))}
          disabled={!canGoBack}
          aria-label="Previous month"
          className="grid h-7 w-7 place-items-center rounded-full border border-sand-300 bg-paper text-ink transition hover:border-navy-300 disabled:cursor-not-allowed disabled:opacity-35"
        >
          <ChevronLeft className="h-3 w-3" />
        </button>
        <p className="text-center text-xs font-semibold leading-4 text-ink sm:text-[13px]" aria-live="polite">
          {monthLabel(month)}
        </p>
        <button
          type="button"
          onClick={() => setMonth((current) => shiftMonth(current, 1))}
          disabled={!canGoForward}
          aria-label="Next month"
          className="grid h-7 w-7 place-items-center rounded-full border border-sand-300 bg-paper text-ink transition hover:border-navy-300 disabled:cursor-not-allowed disabled:opacity-35"
        >
          <ChevronRight className="h-3 w-3" />
        </button>
      </div>

      <div className="mt-2 grid grid-cols-7 gap-0.5 sm:gap-1" role="grid" aria-label={monthLabel(month)}>
        {weekdays.map((weekday) => (
          <span key={weekday} className="text-center text-[9px] font-semibold uppercase tracking-wide text-stone-500">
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
                className="flex h-[36px] items-center justify-center rounded-[7px] text-[11px] font-medium text-navy-300 sm:h-[46px] sm:text-xs"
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
          const subline = sold ? status : formatINR(departure.price);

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
                "relative flex h-[36px] flex-col items-center justify-center rounded-[7px] border-[1.5px] px-0.5 py-0.5 text-center transition sm:h-[46px] sm:px-1",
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
                    "absolute right-1 top-1 h-1 w-1 rounded-full",
                    active ? "bg-gold-400" : "bg-gold-500",
                  )}
                  aria-hidden="true"
                />
              ) : null}
              <span className={cn("text-[11px] font-semibold leading-3.5 sm:text-xs", sold && "line-through")}>
                {dayNumber}
              </span>
              <span
                className={cn(
                  "mt-0.5 hidden text-[8px] font-medium leading-[10px] sm:block",
                  active ? "text-navy-100" : "text-stone-500",
                )}
              >
                {sold ? (full ? "Sold out" : status) : subline}
              </span>
              {sold ? (
                <span
                  className={cn("mt-0.5 h-1 w-1 rounded-full sm:hidden", active ? "bg-gold-400" : "bg-sand-300")}
                  aria-hidden="true"
                />
              ) : null}
            </button>
          );
        })}
      </div>
      </div>

      {selected ? (
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 rounded-[8px] bg-sand-100 px-2.5 py-1.5 text-[11px] sm:text-xs">
          <span className="font-semibold text-ink">{dateLabel(selected.startDate)}</span>
          <span className={cn("font-medium", selected.bookable ? "text-stone-600" : "text-stone-500")}>
            {formatINR(selected.price)} ·{" "}
            {selected.availability === "soldout"
              ? "Waitlist"
              : selected.bookable
                ? `${selected.seatsLeft} ${selected.seatsLeft === 1 ? "seat" : "seats"} left`
                : selected.availabilityLabel}
          </span>
        </div>
      ) : null}
    </>
  );
}
