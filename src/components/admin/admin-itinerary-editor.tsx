"use client";

import { useId, useRef, useState } from "react";
import { ChevronDown, Plus, Trash2 } from "lucide-react";
import type { ItineraryDay } from "@/data/tours";
import { getItineraryBadges } from "@/lib/itinerary";
import { dayPhotos, type ItineraryDayFields } from "@/lib/itinerary-day";
import { AdminItineraryBadges } from "./admin-itinerary-badges";
import { AdminItineraryDayFields } from "./admin-itinerary-day-fields";
import { AdminItineraryPdfPreview } from "./admin-itinerary-pdf-preview";

type DayDraft = ItineraryDay & { key: string };

function fieldsOf(day: ItineraryDay): ItineraryDayFields {
  const { layout, description, morning, afternoon, evening, timeLine, bullets, sightseeing, stat, overnight, photos } = day;
  return { layout, description, morning, afternoon, evening, timeLine, bullets, sightseeing, stat, overnight, photos };
}

function ItineraryDayCard({ day, open, onToggle, onUpdate, onRemove, prefix }: {
  prefix: string;
  day: DayDraft;
  open: boolean;
  onToggle: () => void;
  onUpdate: (update: (day: DayDraft) => DayDraft) => void;
  onRemove: () => void;
}) {
  const id = useId();
  const automatic = !day.manualBadges && !day.badges?.length;
  const badges = getItineraryBadges(day);

  return (
    <li className="admin-itinerary-day" data-open={open || undefined}>
      <input type="hidden" name={`${prefix}itineraryDay`} value={day.day} />
      <input type="hidden" name={`${prefix}itineraryTitle`} value={day.title} />
      <input type="hidden" name={`${prefix}itineraryFields`} value={JSON.stringify(fieldsOf(day))} />
      <input type="hidden" name={`${prefix}itineraryBadges`} value={automatic ? "" : JSON.stringify(badges)} />
      <h3>
        <button type="button" className="admin-day-toggle" aria-expanded={open} aria-controls={id} onClick={onToggle}>
          <span className="admin-day-number">Day {day.day}</span>
          <span className="admin-day-title">{day.title || "Untitled day"}</span>
          <ChevronDown size={17} aria-hidden />
        </button>
      </h3>
      <div id={id} hidden={!open}>
        <div className="admin-day-body">
          <div>
            <label className="field-label" htmlFor={id + "-title"}>Day headline</label>
            <input className="field" id={id + "-title"} value={day.title} maxLength={80}
              placeholder="e.g. Into the land of clouds"
              onChange={(event) => {
                const title = event.target.value;
                onUpdate((current) => ({ ...current, title }));
              }} />
            <p className="admin-editor-help mt-1">Shown on the website and as the big headline on the PDF page.</p>
          </div>
          <AdminItineraryDayFields value={fieldsOf(day)}
            onChange={(patch) => onUpdate((current) => ({ ...current, ...patch }))} />
          <div className="flex items-end gap-3">
            <div className="min-w-0 flex-1">
              <AdminItineraryBadges badges={day.title || day.description || !automatic ? badges : []} automatic={automatic}
                onChange={(next) => onUpdate((current) => ({ ...current, badges: next, manualBadges: Boolean(next) }))} />
            </div>
            <button type="button" className="btn-outline admin-icon-button admin-button-danger"
              aria-label={`Remove day ${day.day}`} title="Remove day" onClick={onRemove}>
              <Trash2 className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </div>
      </div>
    </li>
  );
}

export function AdminItineraryEditor({ initialDays = [], destinationName = "", prefix = "", title = "Itinerary", help = "The same days appear on the website and in the downloadable PDF." }: {
  initialDays?: ItineraryDay[]; destinationName?: string;
  /** Field-name prefix, for a private tour's Deluxe and Premium itineraries. */
  prefix?: string; title?: string; help?: string;
}) {
  const id = useId();
  const nextId = useRef(Math.max(initialDays.length, 1));
  const [days, setDays] = useState<DayDraft[]>(() =>
    (initialDays.length ? initialDays : [{ day: 1, title: "", description: "" }])
      // Older days kept photos in a rich-text gallery; lift them so they carry over on save.
      .map(({ contentBlocks, ...day }, index) => ({ ...day, photos: dayPhotos({ ...day, contentBlocks }), key: `${id}-${index}` })));
  const [open, setOpen] = useState<string | null>(`${id}-0`);

  function addDay() {
    const key = `${id}-${nextId.current++}`;
    setDays((current) => [...current, { key, day: (current.at(-1)?.day ?? 0) + 1, title: "", description: "" }]);
    setOpen(key);
    requestAnimationFrame(() =>
      document.querySelector<HTMLInputElement>(`[data-itinerary="${prefix}"] [data-open] input:not([type=hidden])`)?.focus());
  }

  return (
    <section className="admin-form-panel" data-itinerary={prefix}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-medium">{title}</h2>
          <p className="admin-editor-help">{help}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <AdminItineraryPdfPreview days={days} destinationName={destinationName} />
          <button type="button" className="btn-outline" onClick={addDay}>
            <Plus size={16} aria-hidden /> Add day
          </button>
        </div>
      </div>
      {days.length ? (
        <ol className="admin-itinerary-days">
          {days.map((day) => (
            <ItineraryDayCard key={day.key} prefix={prefix} day={day} open={open === day.key}
              onToggle={() => setOpen(open === day.key ? null : day.key)}
              onUpdate={(update) => setDays((current) => current.map((item) => item.key === day.key ? update(item) : item))}
              onRemove={() => {
                const remaining = days.filter((item) => item.key !== day.key)
                  .map((item, index) => ({ ...item, day: index + 1 }));
                setDays(remaining);
                setOpen(remaining.find((item) => item.day === day.day)?.key ?? remaining.at(-1)?.key ?? null);
              }} />
          ))}
        </ol>
      ) : <p className="admin-editor-help mt-3">No days yet. Add a day to start the itinerary.</p>}
    </section>
  );
}
