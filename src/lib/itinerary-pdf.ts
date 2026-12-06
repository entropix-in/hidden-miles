import type { Tour } from "@/data/tours";
import { dayPhotos, filledSlots, type ItineraryLayout } from "@/lib/itinerary-day";
import { hotelForNight } from "@/lib/tour-hotels";
import { mediaPathPattern } from "@/lib/media-path";

/** A photo URL react-pdf can embed: JPEG, resized, absolute. */
export function pdfImageUrl(src: string, origin: string, width = 1200) {
  if (mediaPathPattern.test(src)) return `${origin}${src}?format=jpeg&w=${width}`;
  try {
    const url = new URL(src, origin);
    if (url.hostname === "images.unsplash.com") {
      url.searchParams.delete("auto");
      url.searchParams.set("fm", "jpg");
      url.searchParams.set("fit", "crop");
      url.searchParams.set("w", String(width));
      url.searchParams.set("q", "78");
    }
    return url.toString();
  } catch {
    return src;
  }
}

export type PdfDay = {
  day: number;
  layout: ItineraryLayout;
  headline: string;
  slots: { label: string; text: string }[];
  timeLine?: string;
  intro: string;
  bullets: string[];
  sightseeing: string[];
  stat?: { value: string; label: string };
  /** Overnight town, or undefined on the last day. */
  overnight?: string;
  last: boolean;
  photos: string[];
};

export type PdfTour = {
  title: string;
  subtitle: string;
  duration: string;
  days: number;
  cover: string;
  stops: string[];
  itinerary: PdfDay[];
};

/** The day's photos, else the hotel it ends at, else the one it left. */
function pagePhotos(day: Tour["itinerary"][number], hotels: Tour["hotels"]) {
  const own = dayPhotos(day);
  if (own.length) return own;
  const hotel = hotelForNight(hotels, day.day) ?? hotelForNight(hotels, day.day - 1);
  return hotel?.photos.slice(0, 1) ?? [];
}

/** Resolves a tour into everything the PDF draws, filling unset fields from existing tour data. */
export function buildPdfTour(tour: Pick<Tour, "title" | "destinationName" | "days" | "nights" | "image" | "itinerary" | "hotels">, origin: string): PdfTour {
  const days = [...tour.itinerary].sort((a, b) => a.day - b.day);
  const lastDay = days.at(-1)?.day;
  const itinerary = days.map((day): PdfDay => {
    const last = day.day === lastDay;
    return {
      day: day.day,
      layout: day.layout ?? "slots",
      headline: day.title,
      slots: filledSlots(day),
      timeLine: day.timeLine,
      intro: day.description,
      bullets: day.bullets ?? [],
      sightseeing: day.sightseeing ?? [],
      stat: day.stat,
      overnight: last ? undefined : day.overnight || hotelForNight(tour.hotels, day.day)?.location || undefined,
      last,
      photos: pagePhotos(day, tour.hotels).map((photo) => pdfImageUrl(photo, origin, 900)),
    };
  });
  const stops = [...new Set(itinerary.flatMap((day) => day.overnight ? [day.overnight] : []))];
  return {
    title: tour.title,
    subtitle: `${tour.days} days in ${tour.destinationName}`,
    duration: `${tour.days}D ${tour.nights}N`,
    days: tour.days,
    cover: pdfImageUrl(tour.image, origin, 1400),
    stops,
    itinerary,
  };
}
