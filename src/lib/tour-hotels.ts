import { mediaPathPattern } from "@/lib/media-path";

export type TourHotel = {
  /** Stable id so the editor can track rows. */
  id: string;
  name: string;
  /** Town or area, e.g. "Pahalgam". */
  location: string;
  /** Star category, 0 when unrated (houseboats, camps, homestays). */
  stars: number;
  roomType: string;
  description: string;
  /** Uploaded photo paths; the first is the cover. */
  photos: string[];
  /** Nights spent here. Night n is the night after day n. */
  nights: number[];
  /** Shows "or similar" because the exact property can change. */
  orSimilar: boolean;
  /** Set when this hotel comes from the hotel library; its shared fields then follow the library. */
  libraryId?: number;
};

/** A hotel saved for reuse. Packages add their own nights, room type and "or similar". */
export type LibraryHotel = Pick<TourHotel, "name" | "location" | "stars" | "description" | "photos"> & {
  id: number;
  /** Room categories a package picks from. */
  roomTypes: string[];
};

/** Copies a library hotel's shared fields onto a package's hotel. */
export function withLibraryFields(hotel: TourHotel, library: LibraryHotel): TourHotel {
  return {
    ...hotel, libraryId: library.id, name: library.name, location: library.location,
    stars: library.stars, description: library.description, photos: library.photos,
  };
}

/** Cleans the shared fields of a hotel posted by the library editor. */
export function parseLibraryHotelFields(input: Record<string, unknown>) {
  return {
    name: text(input.name, 160),
    location: text(input.location, 120),
    stars: Math.min(5, Math.max(0, Math.round(Number(input.stars) || 0))),
    description: text(input.description, 600),
    photos: (Array.isArray(input.photos) ? input.photos : [])
      .filter((photo): photo is string => typeof photo === "string" && mediaPathPattern.test(photo))
      .slice(0, MAX_HOTEL_PHOTOS),
    roomTypes: [...new Set((Array.isArray(input.roomTypes) ? input.roomTypes : [])
      .map((room) => text(room, 120)).filter(Boolean))].slice(0, MAX_ROOM_TYPES),
  };
}

export const MAX_ROOM_TYPES = 12;
export const MAX_HOTELS = 12;
export const MAX_HOTEL_PHOTOS = 12;

export function newHotelId() {
  return `h${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");

/** Parses the JSON posted by the hotel editor. Rows without a name are dropped; a night belongs to one hotel. */
export function parseTourHotels(raw: string): TourHotel[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw || "[]");
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];

  const hotels: TourHotel[] = [];
  const claimed = new Set<number>();
  for (const item of parsed) {
    if (!item || typeof item !== "object") continue;
    const candidate = item as Record<string, unknown>;
    const name = text(candidate.name, 160);
    if (!name) continue;
    const rawId = text(candidate.id, 40);
    const nights = (Array.isArray(candidate.nights) ? candidate.nights : [])
      .map(Number).filter((night) => Number.isInteger(night) && night >= 1 && night <= 60 && !claimed.has(night));
    nights.forEach((night) => claimed.add(night));
    hotels.push({
      id: /^[a-z0-9_-]{1,40}$/i.test(rawId) && !hotels.some((hotel) => hotel.id === rawId) ? rawId : newHotelId(),
      name,
      location: text(candidate.location, 120),
      stars: Math.min(5, Math.max(0, Math.round(Number(candidate.stars) || 0))),
      roomType: text(candidate.roomType, 120),
      description: text(candidate.description, 600),
      photos: (Array.isArray(candidate.photos) ? candidate.photos : [])
        .filter((photo): photo is string => typeof photo === "string" && mediaPathPattern.test(photo))
        .slice(0, MAX_HOTEL_PHOTOS),
      nights: [...new Set(nights)].sort((a, b) => a - b),
      orSimilar: candidate.orSimilar === true,
      ...(Number.isInteger(candidate.libraryId) && Number(candidate.libraryId) > 0 ? { libraryId: Number(candidate.libraryId) } : {}),
    });
    if (hotels.length === MAX_HOTELS) break;
  }
  return hotels;
}

/** "Night 3", "Nights 1–2", "Nights 1–2 & 5". */
export function nightsLabel(nights: number[]) {
  if (!nights.length) return "";
  const runs: string[] = [];
  let start = nights[0];
  for (let index = 1; index <= nights.length; index += 1) {
    const night = nights[index];
    if (night === nights[index - 1] + 1) continue;
    const end = nights[index - 1];
    runs.push(start === end ? String(start) : `${start}–${end}`);
    start = night;
  }
  return `${nights.length === 1 ? "Night" : "Nights"} ${runs.length > 1 ? `${runs.slice(0, -1).join(", ")} & ${runs.at(-1)}` : runs[0]}`;
}

/** Hotels in the order the group stays at them. */
export function hotelsInStayOrder(hotels: TourHotel[] = []) {
  return [...hotels].sort((a, b) => (a.nights[0] ?? Infinity) - (b.nights[0] ?? Infinity));
}

/** The hotel for the night after `day`, if any. */
export function hotelForNight(hotels: TourHotel[] = [], night: number) {
  return hotels.find((hotel) => hotel.nights.includes(night));
}
