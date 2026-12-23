"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Copy, Crown, Plus } from "lucide-react";
import type { ItineraryDay } from "@/data/tours";
import type { LibraryHotel, TourHotel } from "@/lib/tour-hotels";
import { tierKeys, tierLabels, type TierKey, type TourTier } from "@/lib/tour-tiers";
import { parseItineraryDayFields } from "@/lib/itinerary-day";
import { cn } from "@/lib/utils";
import { AdminItineraryEditor } from "./admin-itinerary-editor";
import { AdminTourHotels } from "./admin-tour-hotels";
import { AdminHighlightsField } from "./admin-highlights-field";
import { AdminCheckbox } from "./admin-checkbox";
import { AdminConfirmDialog } from "./admin-confirm-dialog";
import { REVEAL_EVENT, TourSection, useSetCategory } from "./admin-tour-sections";

type ExtraTier = Exclude<TierKey, "standard">;
const extraTiers: ExtraTier[] = ["deluxe", "premium"];

type TierContent = {
  inclusions: string[];
  exclusions: string[];
  itinerary: ItineraryDay[];
  hotels: TourHotel[];
};

type Prices = { price?: number; childPrice?: number; oldPrice?: number };

/** Reads the Standard content currently in the form, so a tier can start from it. */
function readStandard(form: HTMLFormElement | null): TierContent {
  const empty = { inclusions: [], exclusions: [], itinerary: [], hotels: [] };
  if (!form) return empty;
  const data = new FormData(form);
  const list = (name: string) => data.getAll(name).map(String).map((item) => item.trim()).filter(Boolean);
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
    inclusions: list("inclusions"),
    exclusions: list("exclusions"),
    itinerary,
    hotels: hotels.map((hotel) => ({ ...hotel, id: `h${Math.random().toString(36).slice(2, 10)}` })),
  };
}

function PriceFields({ prefix, initial }: { prefix: string; initial?: Prices }) {
  return (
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
      </div>
      <div>
        <label htmlFor={`${prefix}oldPrice`} className="field-label">Previous price (INR)</label>
        <input id={`${prefix}oldPrice`} name={`${prefix}oldPrice`} type="number" min="0"
          defaultValue={initial?.oldPrice ?? ""} className="field" />
      </div>
    </div>
  );
}

function TierSections({ prefix, content, version, label, nights, library, destinationName }: {
  prefix: string;
  content: Partial<TierContent>;
  version: number;
  label?: string;
  nights: number;
  library: LibraryHotel[];
  destinationName: string;
}) {
  const named = (name: string) => `${prefix}${name}`;
  const empty = prefix ? "Uses Standard's." : undefined;
  const titled = (title: string) => (label ? `${label} ${title.toLowerCase()}` : title);
  return (
    <>
      <TourSection id="inclusions" prefix={prefix} title={titled("Inclusions & exclusions")}>
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <AdminHighlightsField key={`in-${version}`} name={named("inclusions")} label="Inclusions" itemLabel="inclusion"
            initial={content.inclusions} emptyText={empty} />
          <AdminHighlightsField key={`ex-${version}`} name={named("exclusions")} label="Exclusions" itemLabel="exclusion"
            initial={content.exclusions} emptyText={empty} />
        </div>
      </TourSection>
      <TourSection id="itinerary" prefix={prefix} title={titled("Itinerary")}>
        <AdminItineraryEditor key={`it-${version}`} prefix={prefix} initialDays={content.itinerary}
          destinationName={destinationName} title={titled("Itinerary")} />
      </TourSection>
      <TourSection id="hotels" prefix={prefix} title={titled("Hotels & stays")}>
        <AdminTourHotels key={`ht-${version}`} prefix={prefix} initial={content.hotels} initialNights={nights}
          library={library} title={titled("Hotels & stays")} />
      </TourSection>
    </>
  );
}

function ExtraTierPanel({ tier, initial, onEnabledChange, nights, library, destinationName }: {
  tier: ExtraTier;
  initial?: TourTier;
  onEnabledChange: (enabled: boolean) => void;
  nights: number;
  library: LibraryHotel[];
  destinationName: string;
}) {
  const prefix = `tier_${tier}_`;
  const label = tierLabels[tier];
  const [enabled, setEnabled] = useState(initial?.enabled ?? false);
  const toggle = useRef<HTMLDivElement>(null);
  const [content, setContent] = useState<{ value: Partial<TierContent>; version: number }>({ value: initial ?? {}, version: 0 });
  const [replacing, setReplacing] = useState<HTMLFormElement | null>(null);
  const isEmpty = !content.value.itinerary?.length && !content.value.hotels?.length
    && !content.value.inclusions?.length && !content.value.exclusions?.length;

  const copyStandard = (form: HTMLFormElement | null) =>
    setContent((current) => ({ value: { ...current.value, ...readStandard(form) }, version: current.version + 1 }));

  const change = (next: boolean) => {
    // First switch-on starts from Standard, so only the differences need editing.
    if (next && isEmpty) copyStandard(toggle.current?.closest("form") ?? null);
    setEnabled(next);
    onEnabledChange(next);
  };

  return (
    <>
      <div ref={toggle}>
        {enabled ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <AdminCheckbox name={`${prefix}enabled`} label={`Enable ${label}`} checked={enabled}
              onCheckedChange={change} />
            <button type="button" className="btn-outline"
              onClick={(event) => {
                if (isEmpty) copyStandard(event.currentTarget.form);
                else setReplacing(event.currentTarget.form);
              }}>
              <Copy className="h-3.5 w-3.5" aria-hidden /> Copy from Standard
            </button>
          </div>
        ) : (
          <div className="admin-form-panel flex flex-col items-center gap-2 py-10! text-center">
            <Crown size={24} className="text-(--studio-pine)" aria-hidden />
            <h2 className="text-base font-semibold">{label} is off</h2>
            <p className="admin-editor-help">Travellers cannot book this category. Turning it on starts with a copy of Standard.</p>
            <button type="button" className="btn-primary" onClick={() => change(true)}>
              <Plus size={16} aria-hidden /> Enable {label}
            </button>
          </div>
        )}
      </div>
      <AdminConfirmDialog open={replacing !== null} onOpenChange={(open) => { if (!open) setReplacing(null); }}
        title="Copy from Standard?" confirmLabel="Replace" destructive
        description={`This replaces ${label} inclusions, exclusions, itinerary and hotels with Standard's.`}
        onConfirm={() => copyStandard(replacing)} />
      {/* Kept mounted while off so the tier's content is still saved. */}
      <div hidden={!enabled} className="space-y-3">
        <TourSection id="price" prefix={prefix} title={`${label} price`}>
          <PriceFields prefix={prefix} initial={initial} />
        </TourSection>
        <TierSections prefix={prefix} content={content.value} version={content.version} label={label}
          nights={nights} library={library} destinationName={destinationName} />
      </div>
    </>
  );
}

/**
 * Price, inclusions, exclusions, itinerary and hotels.
 * Group tours: one set. Private tours: one set per category, behind tabs.
 * Every panel stays mounted (only hidden) so all categories post with the form.
 */
export function AdminTourTiers({ isPrivate, tiers = [], standard, nights, library, destinationName }: {
  isPrivate: boolean;
  tiers?: TourTier[];
  standard: TierContent & Prices;
  nights: number;
  library: LibraryHotel[];
  destinationName: string;
}) {
  const [active, setActive] = useState<TierKey>("standard");
  const [enabled, setEnabled] = useState<Record<ExtraTier, boolean>>(() => ({
    deluxe: Boolean(tiers.find((tier) => tier.key === "deluxe")?.enabled),
    premium: Boolean(tiers.find((tier) => tier.key === "premium")?.enabled),
  }));
  const current = isPrivate ? active : "standard";
  const bar = useRef<HTMLDivElement>(null);
  const setCategory = useSetCategory();
  useEffect(() => { setCategory(current === "standard" ? "" : `tier_${current}_`); }, [current, setCategory]);
  // A field error in another category switches to it.
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = root.current;
    const reveal = (event: Event) => {
      const panel = (event.target as HTMLElement).closest<HTMLElement>("[data-tier]");
      if (panel) flushSync(() => setActive(panel.dataset.tier as TierKey));
    };
    node?.addEventListener(REVEAL_EVENT, reveal);
    return () => node?.removeEventListener(REVEAL_EVENT, reveal);
  }, []);
  const select = (key: TierKey) => {
    setActive(key);
    // Start the chosen category from its top, not mid-way through another's itinerary.
    const top = bar.current?.parentElement?.getBoundingClientRect().top ?? 0;
    if (top < 0) window.scrollBy({ top: top - 80 });
  };

  return (
    <div ref={root} className="grid grid-cols-1 gap-3">
      {isPrivate ? (
        <div ref={bar} data-category-bar role="tablist" aria-label="Category"
          className="sticky top-3 z-10 min-[68rem]:top-[calc(var(--tour-head)+0.75rem)] flex w-fit gap-0.5 rounded-full border border-stone-200 bg-white p-1 shadow-[0_4px_16px_rgb(18_35_27/0.08)]">
          {tierKeys.map((key) => {
            const off = key !== "standard" && !enabled[key];
            const selected = current === key;
            return (
              <button key={key} type="button" role="tab" aria-selected={selected} id={`tier-tab-${key}`}
                aria-controls={`tier-panel-${key}`} onClick={() => select(key)}
                className={cn("inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-medium transition-colors",
                  selected ? "bg-(--studio-pine) text-white"
                    : off ? "text-stone-400 hover:bg-sand-50 hover:text-stone-600"
                      : "text-(--studio-text) hover:bg-sand-50")}>
                <span aria-hidden className={cn("h-2 w-2 rounded-full",
                  off ? (selected ? "bg-red-300" : "bg-red-500") : (selected ? "bg-emerald-300" : "bg-emerald-500"))} />
                {tierLabels[key]}
                {off ? <span className="sr-only">(off)</span> : null}
              </button>
            );
          })}
        </div>
      ) : null}

      <div role={isPrivate ? "tabpanel" : undefined} id="tier-panel-standard"
        aria-labelledby={isPrivate ? "tier-tab-standard" : undefined}
        data-tier="standard" hidden={current !== "standard"} className="space-y-3">
        <TourSection id="price" title={isPrivate ? "Standard price" : "Price"}>
          <PriceFields prefix="" initial={standard} />
        </TourSection>
        <TierSections prefix="" content={standard} version={0} label={isPrivate ? "Standard" : undefined}
          nights={nights} library={library} destinationName={destinationName} />
      </div>

      {extraTiers.map((key) => (
        <div key={key} data-tier={key} role={isPrivate ? "tabpanel" : undefined} id={`tier-panel-${key}`}
          aria-labelledby={isPrivate ? `tier-tab-${key}` : undefined}
          hidden={current !== key} className="space-y-3">
          <ExtraTierPanel tier={key} initial={tiers.find((tier) => tier.key === key)}
            onEnabledChange={(on) => setEnabled((state) => ({ ...state, [key]: on }))}
            nights={nights} library={library} destinationName={destinationName} />
        </div>
      ))}
    </div>
  );
}
