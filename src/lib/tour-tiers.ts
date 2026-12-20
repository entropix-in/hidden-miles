import type { ItineraryDay, Tour } from "@/data/tours";
import type { TourHotel } from "@/lib/tour-hotels";

export type TourType = "group" | "private";
export const tierKeys = ["standard", "deluxe", "premium"] as const;
export type TierKey = (typeof tierKeys)[number];

export const tierLabels: Record<TierKey, string> = {
  standard: "Standard",
  deluxe: "Deluxe",
  premium: "Premium",
};

/** Deluxe or Premium tier of a private tour. Standard lives on the package itself. */
export type TourTier = {
  key: TierKey;
  enabled: boolean;
  price: number;
  childPrice?: number;
  oldPrice?: number;
  itinerary: ItineraryDay[];
  hotels: TourHotel[];
  inclusions?: string[];
  exclusions?: string[];
};

export type ResolvedTier = Omit<TourTier, "enabled" | "inclusions" | "exclusions"> & {
  label: string;
  highlights: string[];
  inclusions: string[];
  exclusions: string[];
  /** Rich text of the lists; only when they are the package's own (Standard) lists. */
  richFields?: Tour["richFields"];
};

/** Private tours: days ahead a travel date must be (used when the package has no value). */
export const DEFAULT_PRIVATE_LEAD_DAYS = 7;

export function isPrivateTour(tour: Pick<Tour, "tourType">) {
  return tour.tourType === "private";
}

export function isTierKey(value: unknown): value is TierKey {
  return typeof value === "string" && (tierKeys as readonly string[]).includes(value);
}

/** Every bookable tier of a private tour, Standard first. Group tours return Standard only. */
export function resolveTiers(
  tour: Pick<Tour, "tourType" | "tiers" | "price" | "childPrice" | "oldPrice" | "itinerary" | "hotels">
    & Partial<Pick<Tour, "highlights" | "inclusions" | "exclusions" | "richFields">>,
): ResolvedTier[] {
  const standard: ResolvedTier = {
    key: "standard",
    label: tierLabels.standard,
    price: tour.price,
    childPrice: tour.childPrice,
    oldPrice: tour.oldPrice,
    itinerary: tour.itinerary,
    hotels: tour.hotels ?? [],
    highlights: tour.highlights ?? [],
    inclusions: tour.inclusions ?? [],
    exclusions: tour.exclusions ?? [],
    richFields: tour.richFields,
  };
  if (!isPrivateTour(tour)) return [standard];
  const extra = tierKeys.slice(1).flatMap((key) => {
    const tier = tour.tiers?.find((item) => item.key === key);
    if (!tier?.enabled || !(tier.price > 0)) return [];
    return [{
      key,
      label: tierLabels[key],
      price: tier.price,
      childPrice: tier.childPrice,
      oldPrice: tier.oldPrice,
      // An empty tier itinerary or hotel list falls back to Standard's.
      itinerary: tier.itinerary?.length ? tier.itinerary : tour.itinerary,
      hotels: tier.hotels?.length ? tier.hotels : tour.hotels ?? [],
      highlights: standard.highlights,
      ...(["inclusions", "exclusions"] as const).reduce((lists, name) => {
        const own = tier[name] ?? [];
        lists[name] = own.length ? own : standard[name];
        return lists;
      }, {} as Record<"inclusions" | "exclusions", string[]>),
      // Rich text only matches Standard's lists; a tier's own inclusions/exclusions use plain text.
      richFields: {
        ...tour.richFields,
        inclusions: tier.inclusions?.length ? undefined : tour.richFields?.inclusions,
        exclusions: tier.exclusions?.length ? undefined : tour.richFields?.exclusions,
      },
    }];
  });
  return [standard, ...extra];
}

export function resolveTier(tour: Parameters<typeof resolveTiers>[0], key?: string | null) {
  const tiers = resolveTiers(tour);
  return tiers.find((tier) => tier.key === key) ?? tiers[0];
}

/** Days of notice a private booking needs. */
export function leadDays(tour: Pick<Tour, "bookingCutoffDays">) {
  const days = tour.bookingCutoffDays;
  return typeof days === "number" && days > 0 ? days : 0;
}

/** First bookable date (YYYY-MM-DD, UTC calendar) for a private tour. */
export function earliestPrivateDate(minDays: number, today = new Date()) {
  // Calendar day in India (the business's timezone), not the server's.
  const indiaDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(today);
  const date = new Date(`${indiaDay}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + Math.max(1, minDays));
  return date.toISOString().slice(0, 10);
}

export function parseTourTiers(raw: unknown): TourTier[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const tier = item as Partial<TourTier>;
    if (!isTierKey(tier.key) || tier.key === "standard") return [];
    return [{
      key: tier.key,
      enabled: Boolean(tier.enabled),
      price: Math.max(0, Math.round(Number(tier.price) || 0)),
      childPrice: Number.isFinite(Number(tier.childPrice)) && tier.childPrice !== undefined && tier.childPrice !== null ? Math.max(0, Math.round(Number(tier.childPrice))) : undefined,
      oldPrice: Number.isFinite(Number(tier.oldPrice)) && tier.oldPrice !== undefined && tier.oldPrice !== null ? Math.max(0, Math.round(Number(tier.oldPrice))) : undefined,
      itinerary: Array.isArray(tier.itinerary) ? tier.itinerary : [],
      hotels: Array.isArray(tier.hotels) ? tier.hotels : [],
      inclusions: stringList(tier.inclusions),
      exclusions: stringList(tier.exclusions),
    }];
  });
}

function stringList(raw: unknown) {
  return Array.isArray(raw) ? raw.map(String).filter(Boolean) : [];
}
