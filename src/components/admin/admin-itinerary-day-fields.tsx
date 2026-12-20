"use client";

import { useId } from "react";
import Image from "next/image";
import { X } from "lucide-react";
import {
  DAY_LIST_LIMIT, DAY_PHOTO_LIMIT, DAY_TEXT_LIMIT, daySlots,
  type ItineraryDayFields, type ItineraryLayout,
} from "@/lib/itinerary-day";
import { AdminPhotoUpload } from "./admin-photo-upload";
import { AdminHighlightsField } from "./admin-highlights-field";

const layouts: { value: ItineraryLayout; label: string; help: string }[] = [
  { value: "slots", label: "Morning · Afternoon · Evening", help: "A paragraph for each part of the day." },
  { value: "glance", label: "Today at a glance", help: "Start time, intro, key points and a highlight figure. Suits long drives." },
];

/** Everything about one day apart from its title and badges. The website and the PDF both use these. */
export function AdminItineraryDayFields({ value, onChange }: {
  value: ItineraryDayFields;
  onChange: (patch: Partial<ItineraryDayFields>) => void;
}) {
  const id = useId();
  const layout = value.layout ?? "slots";
  const photos = value.photos ?? [];

  return (
    <>
      <fieldset className="admin-day-layout">
        <legend className="field-label">How this day reads</legend>
        {layouts.map((option) => (
          <label key={option.value} data-checked={layout === option.value || undefined}>
            <input type="radio" name={`${id}-layout`} checked={layout === option.value}
              onChange={() => onChange({ layout: option.value === "slots" ? undefined : option.value })} />
            <span><strong>{option.label}</strong><small>{option.help}</small></span>
          </label>
        ))}
      </fieldset>

      {layout === "glance" ? (
        <div>
          <label className="field-label" htmlFor={`${id}-time`}>Start time and heading</label>
          <input className="field" id={`${id}-time`} value={value.timeLine ?? ""} maxLength={80}
            placeholder="8:00 AM – Journey to Dirang" onChange={(event) => onChange({ timeLine: event.target.value })} />
        </div>
      ) : null}

      <div>
        <label className="field-label" htmlFor={`${id}-intro`}>
          Intro {layout === "slots" ? <span className="admin-editor-help">(optional)</span> : null}
        </label>
        <textarea className="field" id={`${id}-intro`} rows={3} maxLength={DAY_TEXT_LIMIT}
          placeholder={layout === "slots" ? "A line to open the day, if you want one." : "Set the scene for the day."}
          value={value.description ?? ""} onChange={(event) => onChange({ description: event.target.value })} />
      </div>

      {layout === "slots" ? (
        <div className="grid gap-4 md:grid-cols-3">
          {daySlots.map((slot) => (
            <div key={slot.key} className="flex min-w-0 flex-col">
              <label className="field-label" htmlFor={`${id}-${slot.key}`}>{slot.label}</label>
              <textarea className="field flex-1" id={`${id}-${slot.key}`} rows={6} maxLength={DAY_TEXT_LIMIT}
                value={value[slot.key] ?? ""} onChange={(event) => onChange({ [slot.key]: event.target.value })} />
            </div>
          ))}
        </div>
      ) : (
        <>
          <AdminHighlightsField label="Key points" itemLabel="point" emptyText="No key points yet."
            initial={value.bullets} limit={DAY_LIST_LIMIT} placeholder="Cross Sela Pass – approx. 13,700 ft"
            onItemsChange={(bullets) => onChange({ bullets })} />
          <div className="admin-day-pair">
            <div>
              <label className="field-label" htmlFor={`${id}-stat`}>Highlight figure</label>
              <input className="field" id={`${id}-stat`} value={value.stat?.value ?? ""} maxLength={24} placeholder="160 km"
                onChange={(event) => onChange({ stat: { value: event.target.value, label: value.stat?.label ?? "" } })} />
            </div>
            <div>
              <label className="field-label" htmlFor={`${id}-stat-label`}>Figure caption</label>
              <input className="field" id={`${id}-stat-label`} value={value.stat?.label ?? ""} maxLength={40} placeholder="Scenic mountain drive"
                onChange={(event) => onChange({ stat: { value: value.stat?.value ?? "", label: event.target.value } })} />
            </div>
          </div>
        </>
      )}

      <AdminHighlightsField label="Sightseeing" itemLabel="place" emptyText="No places yet."
        initial={value.sightseeing} limit={DAY_LIST_LIMIT} placeholder="Umiam Lake"
        onItemsChange={(sightseeing) => onChange({ sightseeing })} />

      <div>
        <label className="field-label" htmlFor={`${id}-overnight`}>Overnight stay</label>
        <input className="field" id={`${id}-overnight`} value={value.overnight ?? ""} maxLength={40}
          placeholder="Town from the hotel list" onChange={(event) => onChange({ overnight: event.target.value })} />
      </div>

      <div>
        <div className="admin-day-photos">
          {photos.map((photo) => (
            <div key={photo} className="admin-day-photo">
              <Image src={photo} alt="" width={120} height={90} unoptimized />
              <button type="button" aria-label="Remove photo" onClick={() => onChange({ photos: photos.filter((item) => item !== photo) })}>
                <X size={14} aria-hidden />
              </button>
            </div>
          ))}
        </div>
        {photos.length < DAY_PHOTO_LIMIT ? (
          <AdminPhotoUpload label={`Photos (up to ${DAY_PHOTO_LIMIT}; the PDF uses the first two)`} multiple
            onUpload={(urls) => onChange({ photos: [...photos, ...urls].slice(0, DAY_PHOTO_LIMIT) })} />
        ) : <p className="admin-editor-help mt-1">Remove a photo to add another.</p>}
      </div>
    </>
  );
}
