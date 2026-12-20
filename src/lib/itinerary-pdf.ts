import type { Tour } from "@/data/tours";
import { PDF_PHOTO_LIMIT, dayPhotos, filledSlots, type ItineraryLayout } from "@/lib/itinerary-day";
import { hotelForNight } from "@/lib/tour-hotels";
import { mediaPathPattern } from "@/lib/media-path";
import type { ContentBlock } from "@/lib/content-blocks";
import { termsSections } from "@/lib/site-text";
import { depositsText, fullDiscountText, normalizePaymentPlans, type PaymentPlans } from "@/lib/payment-plans";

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

export type PdfPriceRow = { label: string; price: number; childPrice: number; selected?: boolean; dates?: { date: string; price: number }[] };

/** Everything beyond the days that the PDF can show. All optional, so the admin preview works from the form alone. */
export type PdfExtras = {
  summary?: string;
  highlights?: string[];
  /** Rich description blocks of the package page. */
  contentBlocks?: ContentBlock[];
  inclusions?: string[];
  exclusions?: string[];
  region?: string;
  groupSize?: string;
  tourType?: "group" | "private";
  /** Private tours: the category this PDF was made for. */
  tierLabel?: string;
  pricing?: PdfPriceRow[];
  /** Deposit options; the PDF describes how this package is paid for. Unset = full payment. */
  paymentPlans?: PaymentPlans;
  /** Full-page cover image and closing-page photo, uploaded per package. */
  cover?: string;
  backImage?: string;
  /** Site-wide terms & conditions text. */
  terms?: string;
  contact?: { phone: string; whatsapp: string };
  /** The date picked in the booking card when the PDF was made. */
  selectedDeparture?: { date: string; price?: number };
};

export type PdfStoryBlock = { kind: "heading" | "paragraph" | "bullet"; text: string };

export type PdfTour = {
  title: string;
  destination: string;
  subtitle: string;
  duration: string;
  days: number;
  cover: string;
  stops: string[];
  itinerary: PdfDay[];
  /** Custom full-page cover; replaces the designed cover page. */
  customCover?: string;
  /** Closing-page photo. */
  backImage?: string;
  summary: string;
  story: PdfStoryBlock[];
  highlights: string[];
  inclusions: string[];
  exclusions: string[];
  facts: { label: string; value: string }[];
  tierLabel?: string;
  tourType: "group" | "private";
  pricing: PdfPriceRow[];
  terms: { title: string; body: string }[];
  contact?: { phone: string; whatsapp: string };
  /** "How payment works" bullets, from the package's payment options. */
  payment: string[];
  /** The picked date, else the next bookable one; unset when there are none. */
  departure?: { date: string; price?: number; picked: boolean };
};

type LexicalNode = { type?: string; tag?: string; text?: string; listType?: string; children?: LexicalNode[] };

function nodeText(node: LexicalNode): string {
  if (node.type === "linebreak") return "\n";
  if (typeof node.text === "string") return node.text;
  return (node.children ?? []).map(nodeText).join("");
}

/** Headings, paragraphs and list items of the package's rich description, as plain text. */
export function storyBlocks(blocks: ContentBlock[] = []): PdfStoryBlock[] {
  const out: PdfStoryBlock[] = [];
  for (const block of blocks) {
    if (block.type !== "text") continue;
    for (const node of ((block.editor as { root?: LexicalNode }).root?.children ?? []) as LexicalNode[]) {
      if (node.type === "list") {
        for (const item of node.children ?? []) {
          const text = nodeText(item).trim();
          if (text) out.push({ kind: "bullet", text });
        }
        continue;
      }
      const text = nodeText(node).trim();
      if (!text) continue;
      out.push({ kind: node.type === "heading" ? "heading" : "paragraph", text });
    }
  }
  return out;
}

/** The day's photos, else the hotel it ends at, else the one it left. */
function pagePhotos(day: Tour["itinerary"][number], hotels: Tour["hotels"]) {
  const own = dayPhotos(day).slice(0, PDF_PHOTO_LIMIT);
  if (own.length) return own;
  const hotel = hotelForNight(hotels, day.day) ?? hotelForNight(hotels, day.day - 1);
  return hotel?.photos.slice(0, 1) ?? [];
}

/** Resolves a tour into everything the PDF draws, filling unset fields from existing tour data. */
export function buildPdfTour(tour: Pick<Tour, "title" | "destinationName" | "days" | "nights" | "image" | "itinerary" | "hotels"> & PdfExtras, origin: string): PdfTour {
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
      // The last page has two photo stamps; the cover fills the second when the day has one photo.
      photos: (last && pagePhotos(day, tour.hotels).length < 2 ? [...pagePhotos(day, tour.hotels), tour.image] : pagePhotos(day, tour.hotels))
        .map((photo) => pdfImageUrl(photo, origin, 900)),
    };
  });
  const stops = [...new Set(itinerary.flatMap((day) => day.overnight ? [day.overnight] : []))];
  return {
    title: tour.title,
    destination: tour.destinationName,
    subtitle: `${tour.days} days in ${tour.destinationName}`,
    duration: `${tour.days}D ${tour.nights}N`,
    days: tour.days,
    cover: pdfImageUrl(tour.image, origin, 1400),
    stops,
    itinerary,
    customCover: tour.cover ? pdfImageUrl(tour.cover, origin, 1800) : undefined,
    backImage: tour.backImage ? pdfImageUrl(tour.backImage, origin, 900) : undefined,
    summary: tour.summary ?? "",
    story: storyBlocks(tour.contentBlocks),
    highlights: tour.highlights ?? [],
    inclusions: tour.inclusions ?? [],
    exclusions: tour.exclusions ?? [],
    facts: [
      { label: "Duration", value: `${tour.days} days / ${tour.nights} nights` },
      { label: "Destination", value: tour.destinationName },
      { label: "Tour type", value: tour.tourType === "private" ? `Private${tour.tierLabel ? ` · ${tour.tierLabel}` : ""}` : "Group tour" },
      ...(tour.groupSize ? [{ label: tour.tourType === "private" ? "Ideal for" : "Group size", value: tour.groupSize }] : []),
    ],
    tierLabel: tour.tierLabel,
    tourType: tour.tourType ?? "group",
    pricing: tour.pricing ?? [],
    terms: tour.terms ? termsSections(tour.terms) : [],
    contact: tour.contact,
    payment: paymentPdfBullets(normalizePaymentPlans(tour.paymentPlans)),
    departure: pdfDeparture(tour),
  };
}

function pdfDeparture(tour: PdfExtras): PdfTour["departure"] {
  if (tour.selectedDeparture) return { ...tour.selectedDeparture, picked: true };
  const next = tour.pricing?.flatMap((row) => row.dates ?? [])[0];
  return next ? { ...next, picked: false } : undefined;
}

function paymentPdfBullets(plans: PaymentPlans) {
  if (!plans.deposits.length) return ["Pay the full tour price when you book."];
  const deposits = depositsText(plans);
  const full = plans.fullDiscount ? `, or pay in full and save ${fullDiscountText(plans)}` : ", or pay in full";
  return [`Reserve with ${deposits}${plans.deposits.some((deposit) => deposit.type === "fixed") ? "" : " of the tour price"}${full}.`, "The balance is due 30 days before you travel."];
}
