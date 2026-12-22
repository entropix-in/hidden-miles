"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarX2, X } from "lucide-react";
import { AdminMonthGrid } from "./admin-month-grid";
import { guestLabel } from "@/lib/guests";
import { formatINR } from "@/lib/utils";

export type Trip = {
  id: string; date: string; name: string; travellers: number; children?: number; amount: number;
  tier: string; status: string; statusLabel: string;
};

const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", timeZone: "UTC" });
const month = new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" });
const weekday = new Intl.DateTimeFormat("en-IN", { weekday: "long", timeZone: "UTC" });
const full = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const utc = (date: string) => new Date(`${date}T00:00:00Z`);

/** Private tours: booking requests on the calendar by travel date. */
export function AdminTripCalendar({ today, trips }: { today: string; trips: Trip[] }) {
  const upcoming = trips.filter((trip) => trip.date >= today);
  const [current, setCurrent] = useState((upcoming[0]?.date ?? today).slice(0, 7));
  const [picked, setPicked] = useState<string | null>(null);
  const byDate = new Map<string, Trip[]>();
  for (const trip of trips) byDate.set(trip.date, [...(byDate.get(trip.date) ?? []), trip]);
  const selected = [...byDate.keys()].filter((date) => date.startsWith(current));
  const list = picked ? byDate.get(picked) ?? [] : upcoming;

  return (
    <div className="admin-tour-schedule">
      <div className="admin-tour-schedule-calendar">
        <AdminMonthGrid month={current} today={today} selected={selected} onMonthChange={setCurrent}
          describeDate={(date) => {
            const count = byDate.get(date)?.length ?? 0;
            return count ? `${count} booking ${count === 1 ? "request" : "requests"}` : "";
          }}
          renderPreview={(date) => byDate.get(date)?.some((trip) => trip.status === "pending")
            ? <span className="admin-tour-booking-dot" aria-hidden /> : null}
          onSelect={(date) => { if (byDate.has(date)) setPicked((value) => (value === date ? null : date)); }} />
        <p className="admin-tour-legend">
          <span><span className="admin-tour-legend-swatch" aria-hidden /> Travel date</span>
          <span><span className="admin-tour-booking-dot" aria-hidden /> Awaiting reply</span>
        </p>
      </div>

      <div className="admin-tour-schedule-list">
        {picked && <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-medium text-(--studio-text)">{full.format(utc(picked))}</h3>
          <button type="button" className="admin-text-action inline-flex items-center gap-1"
            onClick={() => setPicked(null)}><X size={14} aria-hidden /> Show all</button>
        </div>}
        {list.length ? (
          <ul>
            {list.map((trip) => (
              <li key={trip.id}>
                <Link href={`/admin/bookings/${trip.id}`} className="admin-tour-departure">
                  <span className="admin-tour-date" aria-hidden>
                    <span>{month.format(utc(trip.date))}</span><strong>{day.format(utc(trip.date))}</strong>
                  </span>
                  <span className="admin-tour-departure-body">
                    <span className="admin-tour-departure-title">{trip.name}
                      <span className="sr-only">, {weekday.format(utc(trip.date))} {day.format(utc(trip.date))} {month.format(utc(trip.date))}</span></span>
                    <span className="admin-departure-meta">
                      {trip.tier}, {guestLabel(trip.travellers, trip.children, "guest")}{trip.amount ? `, ${formatINR(trip.amount)}` : ""}
                    </span>
                  </span>
                  <span className="admin-departure-status" data-status={trip.status}>{trip.statusLabel}</span>
                  <ArrowRight size={16} aria-hidden className="admin-tour-departure-arrow" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="admin-list-empty"><CalendarX2 size={22} aria-hidden /><span>No upcoming trips.</span></div>
        )}
      </div>
    </div>
  );
}
