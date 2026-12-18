"use client";

import { useState, type ReactNode } from "react";
import { Copy } from "lucide-react";
import type { ItineraryDay } from "@/data/tours";
import type { LibraryHotel, TourHotel } from "@/lib/tour-hotels";
import { tierLabels, type TierKey, type TourTier } from "@/lib/tour-tiers";
import { parseItineraryDayFields } from "@/lib/itinerary-day";
import { cn } from "@/lib/utils";
import { AdminItineraryEditor } from "./admin-itinerary-editor";
import { AdminTourHotels } from "./admin-tour-hotels";

const extraTiers = ["deluxe", "premium"] as const;

/** Reads the Standard itinerary and hotels currently in the form, so a tier can start from them. */
function readStandard(form: HTMLFormElement | null): { itinerary: ItineraryDay[]; hotels: TourHotel[] } {
  if (!form) return { itinerary: [], hotels: [] };
  const data = new FormData(form);
  const titles = data.getAll("itineraryTitle").map(String);
  const fields = data.getAll("itineraryFields").map(String);
  const badges = data.getAll("itineraryBadges").map(String);
  const itinerary = titles.map((title, index) => {
    let parsedBadges: ItineraryDay["badges"];
    try { parsedBadges = badges[index] ? JSON.parse(badges[index]) : undefined; } catch { parsedBadges = undefined; }
    return {
      day: index + 1, title, ...parseItineraryDayFields(fields[index] ?? ""),
      ...(parsedBadges ? { badges: parsedBadges, manualBadges: true } : {}),
    } as ItineraryDay;
  });
  let hotels: TourHotel[] = [];
  try { hotels = JSON.parse(String(data.get("hotels") ?? "[]")); } catch { hotels = []; }
  return {
    itinerary,
    hotels: hotels.map((hotel) => ({ ...hotel, id: `h${Math.random().toString(36).slice(2, 10)}` })),
  };
}

function TierPriceFields({ tier, initial }: { tier: (typeof extraTiers)[number]; initial?: TourTier }) {
  const prefix = `tier_${tier}_`;
  const [enabled, setEnabled] = useState(initial?.enabled ?? false);
  const label = tierLabels[tier];

  return (
    <div className="space-y-4">
      <label className="inline-flex items-center gap-2 text-sm font-medium text-(--studio-text)">
        <input type="checkbox" name={`${prefix}enabled`} checked={enabled} onChange={(event) => setEnabled(event.target.checked)}
          className="h-4 w-4 accent-(--studio-pine)" />
        Offer {label}
      </label>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor={`${prefix}price`} className="field-label">Adult price (INR)</label>
          <input id={`${prefix}price`} name={`${prefix}price`} type="number" min="0"
            defaultValue={initial?.price || ""} className="field" />
        </div>
        <div>
          <label htmlFor={`${prefix}childPrice`} className="field-label">Child price (INR)</label>
          <input id={`${prefix}childPrice`} name={`${prefix}childPrice`} type="number" min="0"
            defaultValue={initial?.childPrice ?? ""} className="field" />
          <p className="admin-field-hint">Blank uses 75% of adult.</p>
        </div>
        <div>
          <label htmlFor={`${prefix}oldPrice`} className="field-label">Old price (INR)</label>
          <input id={`${prefix}oldPrice`} name={`${prefix}oldPrice`} type="number" min="0"
            defaultValue={initial?.oldPrice ?? ""} className="field" />
        </div>
      </div>
    </div>
  );
}

/**
 * Private tours pick Standard / Deluxe / Premium here. Group tours stay on
 * Standard and do not show this section at all.
 */
export function AdminTourCategories({ active, onActiveChange, tiers = [], standardPrice }: {
  active: TierKey;
  onActiveChange: (key: TierKey) => void;
  tiers?: TourTier[];
  standardPrice?: { price?: number; childPrice?: number; oldPrice?: number };
}) {
  return (
    <section className="admin-form-panel">
      <h2 className="text-base font-medium text-(--studio-text)">Tour categories</h2>
      <p className="mt-1 text-sm text-stone-600">
        Travellers choose a category on the package page. Each category can have its own price, itinerary and hotels.
      </p>
      <div role="tablist" aria-label="Tour category" className="mt-4 inline-flex rounded-full border border-stone-200 bg-sand-50 p-1">
        {(["standard", ...extraTiers] as TierKey[]).map((key) => (
          <button key={key} type="button" role="tab" aria-selected={active === key} id={`tier-tab-${key}`}
            aria-controls={`tier-panel-${key}`} onClick={() => onActiveChange(key)}
            className={cn("rounded-full px-4 py-1.5 text-sm font-medium transition",
              active === key ? "bg-(--studio-text) text-white" : "text-stone-600 hover:text-(--studio-text)")}>
            {tierLabels[key]}
          </button>
        ))}
      </div>

      <div className="mt-4" hidden={active !== "standard"}>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="price" className="field-label">Standard adult price (INR)</label>
            <input id="price" name="price" type="number" min="0"
              defaultValue={standardPrice?.price ?? 0} className="field" />
            <p className="admin-field-hint">10 years and up.</p>
          </div>
          <div>
            <label htmlFor="childPrice" className="field-label">Child price (INR)</label>
            <input id="childPrice" name="childPrice" type="number" min="0"
              defaultValue={standardPrice?.childPrice ?? ""} className="field" />
            <p className="admin-field-hint">Below 10 years. Blank uses 75% of adult.</p>
          </div>
          <div>
            <label htmlFor="oldPrice" className="field-label">Old price (INR)</label>
            <input id="oldPrice" name="oldPrice" type="number" min="0"
              defaultValue={standardPrice?.oldPrice ?? ""} className="field" />
            <p className="admin-field-hint">Shown struck through. Optional.</p>
          </div>
        </div>
      </div>

      {extraTiers.map((key) => (
        <div key={key} className="mt-4" hidden={active !== key}>
          <TierPriceFields tier={key} initial={tiers.find((tier) => tier.key === key)} />
        </div>
      ))}
    </section>
  );
}

function TierItinerary({ tier, initial, nights, library, destinationName }: {
  tier: (typeof extraTiers)[number];
  initial?: TourTier;
  nights: number;
  library: LibraryHotel[];
  destinationName: string;
}) {
  const prefix = `tier_${tier}_`;
  const [content, setContent] = useState({ itinerary: initial?.itinerary ?? [], hotels: initial?.hotels ?? [], version: 0 });
  const label = tierLabels[tier];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-stone-200 bg-sand-50 p-4">
        <button type="button" className="btn-outline"
          onClick={(event) => {
            const standard = readStandard(event.currentTarget.closest("form"));
            setContent((current) => ({ ...standard, version: current.version + 1 }));
          }}>
          <Copy className="h-3.5 w-3.5" aria-hidden /> Copy Standard itinerary & hotels
        </button>
        <p className="text-[13px] text-stone-600">Replaces this category&apos;s days and hotels with a copy you can edit.</p>
      </div>
      <AdminItineraryEditor key={`it-${content.version}`} prefix={prefix} initialDays={content.itinerary}
        destinationName={destinationName} title={`${label} itinerary`}
        help={`Days shown when a traveller picks ${label}. Usually the same number of days as Standard.`} />
      <AdminTourHotels key={`ht-${content.version}`} prefix={prefix} initial={content.hotels} initialNights={nights}
        library={library} title={`${label} hotels & stays`} />
    </div>
  );
}

/**
 * Itineraries and hotels for the active category. All panels stay mounted
 * (only hidden) so every category is posted with the form.
 */
export function AdminTourItinerary({ isPrivate, active, standard, tiers = [], nights, library, destinationName }: {
  isPrivate: boolean;
  active: TierKey;
  standard: ReactNode;
  tiers?: TourTier[];
  nights: number;
  library: LibraryHotel[];
  destinationName: string;
}) {
  return (
    <div className="space-y-4">
      <div role={isPrivate ? "tabpanel" : undefined} id="tier-panel-standard"
        aria-labelledby={isPrivate ? "tier-tab-standard" : undefined}
        hidden={isPrivate && active !== "standard"} className="space-y-4">
        {standard}
      </div>
      {extraTiers.map((key) => (
        <div key={key} role={isPrivate ? "tabpanel" : undefined} id={`tier-panel-${key}`}
          aria-labelledby={isPrivate ? `tier-tab-${key}` : undefined}
          hidden={!isPrivate || active !== key}>
          <TierItinerary tier={key} initial={tiers.find((tier) => tier.key === key)} nights={nights}
            library={library} destinationName={destinationName} />
        </div>
      ))}
    </div>
  );
}
