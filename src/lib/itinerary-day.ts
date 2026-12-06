import type { ItineraryDay } from "@/data/tours";
import { mediaPathPattern } from "@/lib/media-path";

/**
 * How a day is told, on the website and in the itinerary PDF.
 * - "slots": Morning, Afternoon and Evening paragraphs.
 * - "glance": a start time, the intro, bullet points and a highlight figure. Suits long drives.
 */
export type ItineraryLayout = "slots" | "glance";

export const DAY_TEXT_LIMIT = 700;
export const DAY_LIST_LIMIT = 8;
export const DAY_PHOTO_LIMIT = 12;
/** The PDF page has room for two photos; it uses the first two. */
export const PDF_PHOTO_LIMIT = 2;

export const daySlots = [
  { key: "morning", label: "Morning" },
  { key: "afternoon", label: "Afternoon" },
  { key: "evening", label: "Evening" },
] as const;

/** The fields an admin edits for one day, apart from the title and badges. */
export type ItineraryDayFields = Pick<ItineraryDay,
  "layout" | "description" | "morning" | "afternoon" | "evening" | "timeLine" | "bullets" | "sightseeing" | "stat" | "overnight" | "photos">;

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function list(value: unknown, max: number) {
  return Array.isArray(value)
    ? value.map((item) => text(item, max)).filter(Boolean).slice(0, DAY_LIST_LIMIT)
    : [];
}

/** Reads one day's fields from the editor's JSON, keeping only known, non-empty values. */
export function parseItineraryDayFields(raw: string): ItineraryDayFields {
  let input: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) input = parsed;
  } catch {}
  const stat = input.stat && typeof input.stat === "object" ? input.stat as Record<string, unknown> : {};
  const fields: ItineraryDayFields = {
    layout: input.layout === "glance" ? "glance" : undefined,
    description: text(input.description, DAY_TEXT_LIMIT),
    morning: text(input.morning, DAY_TEXT_LIMIT) || undefined,
    afternoon: text(input.afternoon, DAY_TEXT_LIMIT) || undefined,
    evening: text(input.evening, DAY_TEXT_LIMIT) || undefined,
    timeLine: text(input.timeLine, 80) || undefined,
    bullets: list(input.bullets, 160),
    sightseeing: list(input.sightseeing, 60),
    stat: text(stat.value, 24) ? { value: text(stat.value, 24), label: text(stat.label, 40) } : undefined,
    overnight: text(input.overnight, 40) || undefined,
    photos: (Array.isArray(input.photos) ? input.photos : []).map((photo) => text(photo, 200))
      .filter((photo) => mediaPathPattern.test(photo)).slice(0, DAY_PHOTO_LIMIT),
  };
  for (const key of Object.keys(fields) as (keyof ItineraryDayFields)[]) {
    const value = fields[key];
    if (key !== "description" && (value === undefined || (Array.isArray(value) && !value.length))) delete fields[key];
  }
  return fields;
}

/**
 * Days saved before the structured fields kept their photos in a rich-text gallery.
 * This lifts those photos onto the day so older packages show them without a migration.
 */
export function dayPhotos(day: ItineraryDay) {
  if (day.photos?.length) return day.photos;
  return (day.contentBlocks ?? [])
    .flatMap((block) => block.type === "gallery" ? block.photos.map((photo) => photo.url) : [])
    .slice(0, DAY_PHOTO_LIMIT);
}

/** Slot paragraphs that have text, in order. Empty for the "glance" layout. */
export function filledSlots(day: ItineraryDay) {
  if (day.layout === "glance") return [];
  return daySlots.flatMap((slot) => day[slot.key] ? [{ label: slot.label, text: day[slot.key]! }] : []);
}

/** All of a day's words, for badges and search. */
export function dayText(day: ItineraryDay) {
  return [day.title, day.description, day.morning, day.afternoon, day.evening, day.timeLine,
    ...(day.bullets ?? []), ...(day.sightseeing ?? [])].filter(Boolean).join(" ");
}
