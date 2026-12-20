"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  Check,
  Headset,
  LayoutGrid,
  List,
  Search,
  SearchX,
  SlidersHorizontal,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";
import { TourCard, TourListCard } from "@/components/site/tour-card";
import { Select } from "@/components/ui/select";
import type { Destination } from "@/data/destinations";
import type { Experience } from "@/data/experiences";
import type { Tour } from "@/data/tours";
import { cn, formatINR } from "@/lib/utils";

const months = [
  "Any month",
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const regions = ["All", "India", "International"] as const;
type Region = (typeof regions)[number];

const PAGE_SIZE = 6;

const PRICE_FLOOR = 25000;
const PRICE_CEIL = 300000;
const DAYS_FLOOR = 5;
const DAYS_CEIL = 16;

type FilterState = {
  destination: string;
  experience: string;
  region: Region;
  month: string;
  priceMin: number;
  priceMax: number;
  durationMin: number;
  durationMax: number;
  sort: string;
  query: string;
  view: "grid" | "list";
};

const legacyPriceMax: Record<string, number> = {
  under50: 49999,
  "50to100": 100000,
  "100to200": 200000,
};

function clampInt(value: string | null, min: number, max: number, fallback: number) {
  const n = Number(value);
  return value && Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
}

function resolveSlug(options: { slug: string; urlAliases?: string[] }[], value: string) {
  if (!value || options.some((item) => item.slug === value)) return value;
  return options.find((item) => item.urlAliases?.includes(value))?.slug ?? value;
}

/** Reads every filter from the URL; unknown or missing values fall back to defaults. */
function readFilters(
  params: URLSearchParams,
  destinations: Destination[],
  experiences: Experience[],
): FilterState {
  const region = params.get("region");
  const month = params.get("month") ?? "";
  const sort = params.get("sort") ?? "";
  const priceMax = params.has("maxPrice")
    ? clampInt(params.get("maxPrice"), PRICE_FLOOR, PRICE_CEIL, PRICE_CEIL)
    : legacyPriceMax[params.get("price") ?? ""] ?? PRICE_CEIL;
  return {
    destination: resolveSlug(destinations, params.get("destination") ?? ""),
    experience: resolveSlug(experiences, params.get("experience") ?? ""),
    region: region === "India" || region === "International" ? region : "All",
    month: months.includes(month) ? month : "Any month",
    priceMin: clampInt(params.get("minPrice"), PRICE_FLOOR, PRICE_CEIL, PRICE_FLOOR),
    priceMax,
    durationMin: clampInt(params.get("minDays"), DAYS_FLOOR, DAYS_CEIL, DAYS_FLOOR),
    durationMax: clampInt(params.get("maxDays"), DAYS_FLOOR, DAYS_CEIL, DAYS_CEIL),
    sort: sortOptions.some((option) => option.value === sort) ? sort : "recommended",
    query: params.get("q") ?? "",
    view: params.get("view") === "list" ? "list" : "grid",
  };
}

/** Writes filters into params, dropping defaults so URLs stay short. Leaves other keys (type) alone. */
function writeFilters(params: URLSearchParams, f: FilterState) {
  const set = (key: string, value: string, isDefault: boolean) => {
    if (isDefault) params.delete(key);
    else params.set(key, value);
  };
  params.delete("price");
  set("q", f.query, !f.query.trim());
  set("destination", f.destination, !f.destination);
  set("experience", f.experience, !f.experience);
  set("region", f.region, f.region === "All");
  set("month", f.month, f.month === "Any month");
  set("minPrice", String(f.priceMin), f.priceMin <= PRICE_FLOOR);
  set("maxPrice", String(f.priceMax), f.priceMax >= PRICE_CEIL);
  set("minDays", String(f.durationMin), f.durationMin <= DAYS_FLOOR);
  set("maxDays", String(f.durationMax), f.durationMax >= DAYS_CEIL);
  set("sort", f.sort, f.sort === "recommended");
  set("view", f.view, f.view === "grid");
  return params;
}

const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

const sortOptions = [
  { value: "recommended", label: "Recommended" },
  { value: "price-low", label: "Price: lowest first" },
  { value: "price-high", label: "Price: highest first" },
  { value: "duration-short", label: "Duration: shortest first" },
  { value: "rating", label: "Highest rated" },
];

function DualRange({
  min,
  max,
  step,
  valueMin,
  valueMax,
  onChangeMin,
  onChangeMax,
  minLabel,
  maxLabel,
}: {
  min: number;
  max: number;
  step?: number;
  valueMin: number;
  valueMax: number;
  onChangeMin: (value: number) => void;
  onChangeMax: (value: number) => void;
  minLabel: string;
  maxLabel: string;
}) {
  // Thumb is 28px wide, so its centre travels between 14px and (width - 14px).
  // Position the track/fill on that same span so they line up with the thumbs.
  const THUMB_HALF = 14;
  const fraction = (value: number) => (value - min) / (max - min);
  const thumbOffset = (value: number) =>
    `calc(${THUMB_HALF}px + (100% - ${THUMB_HALF * 2}px) * ${fraction(value)})`;

  return (
    <div className="relative mt-2 h-7">
      <span className="absolute inset-x-3.5 top-1/2 h-1 -translate-y-1/2 rounded-full bg-sand-200" />
      <span
        className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-ink"
        style={{
          left: thumbOffset(valueMin),
          right: `calc(${THUMB_HALF}px + (100% - ${THUMB_HALF * 2}px) * ${1 - fraction(valueMax)})`,
        }}
      />
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={valueMin}
        onChange={(event) =>
          onChangeMin(
            Math.min(Number(event.target.value), valueMax - (step ?? 1)),
          )
        }
        aria-label={minLabel}
        className="range-input"
      />
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={valueMax}
        onChange={(event) =>
          onChangeMax(
            Math.max(Number(event.target.value), valueMin + (step ?? 1)),
          )
        }
        aria-label={maxLabel}
        className="range-input"
      />
    </div>
  );
}

/**
 * Sticky that also works when the element is taller than the viewport:
 * it scrolls with the page, pins once its bottom (scrolling down) or its
 * top (scrolling up) comes into view, and behaves like plain sticky when
 * it fits on screen.
 */
function useScrollSticky<T extends HTMLElement>(topGap: number, bottomGap: number) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    let top = topGap;
    let lastY = window.scrollY;
    let frame = 0;

    const apply = () => {
      frame = 0;
      const y = window.scrollY;
      const minTop = Math.min(
        topGap,
        window.innerHeight - el.offsetHeight - bottomGap,
      );
      top = Math.max(minTop, Math.min(topGap, top - (y - lastY)));
      lastY = y;
      el.style.top = `${top}px`;
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };

    const resize = new ResizeObserver(schedule);
    resize.observe(el);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    apply();

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [topGap, bottomGap]);

  return ref;
}

export function ToursExplorer({
  tours,
  destinations,
  experiences,
  tourType = "all",
}: {
  /** Group / private filter; lives in ?type= so the page heading follows it. */
  tourType?: "all" | "group" | "private";
  tours: Tour[];
  destinations: Destination[];
  experiences: Experience[];
}) {
  // 96px matches lg:top-24 (clears the fixed header); 24px breathing room below.
  const sidebarRef = useScrollSticky<HTMLElement>(96, 24);
  const router = useRouter();
  const searchParams = useSearchParams();
  const [initial] = useState(() =>
    readFilters(new URLSearchParams(searchParams.toString()), destinations, experiences),
  );
  const [destination, setDestination] = useState(initial.destination);
  const [experience, setExperience] = useState(initial.experience);
  const [region, setRegion] = useState<Region>(initial.region);
  const [month, setMonth] = useState(initial.month);
  const [priceMin, setPriceMin] = useState(initial.priceMin);
  const [priceMax, setPriceMax] = useState(initial.priceMax);
  const [durationMin, setDurationMin] = useState(initial.durationMin);
  const [durationMax, setDurationMax] = useState(initial.durationMax);
  const [sort, setSort] = useState(initial.sort);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [query, setQuery] = useState(initial.query);
  const [view, setView] = useState<"grid" | "list">(initial.view);
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  // Mobile always stays in the grid view; the toggle is desktop-only.
  const activeView = isDesktop ? view : "grid";
  function setTourType(next: "all" | "group" | "private") {
    const params = new URLSearchParams(window.location.search);
    if (next === "all") params.delete("type");
    else params.set("type", next);
    const qs = params.toString();
    router.replace(qs ? `?${qs}` : "?", { scroll: false });
  }

  // URL -> filters: applies params when they change from outside (back/forward, links).
  const searchString = searchParams.toString();
  const lastWrittenRef = useRef(searchString);
  useEffect(() => {
    if (searchString === lastWrittenRef.current) return;
    lastWrittenRef.current = searchString;
    const next = readFilters(new URLSearchParams(searchString), destinations, experiences);
    setDestination(next.destination);
    setExperience(next.experience);
    setRegion(next.region);
    setMonth(next.month);
    setPriceMin(next.priceMin);
    setPriceMax(next.priceMax);
    setDurationMin(next.durationMin);
    setDurationMax(next.durationMax);
    setSort(next.sort);
    setQuery(next.query);
    setView(next.view);
  }, [searchString, destinations, experiences]);

  // Filters -> URL: replaceState keeps it instant (no server round trip, no history spam).
  useEffect(() => {
    const params = writeFilters(new URLSearchParams(window.location.search), {
      destination, experience, region, month, priceMin, priceMax,
      durationMin, durationMax, sort, query, view,
    });
    const qs = params.toString();
    if (qs === window.location.search.replace(/^\?/, "")) return;
    lastWrittenRef.current = qs;
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
  }, [destination, experience, region, month, priceMin, priceMax, durationMin, durationMax, sort, query, view]);

  const [pagination, setPagination] = useState<{
    key: string;
    page: number;
  } | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const gridFilterKeyRef = useRef("");
  const fullGridHeightRef = useRef(0);

  const filtered = useMemo(() => {
    let list = [...tours];
    const term = query.trim().toLowerCase();

    if (term) {
      list = list.filter((tour) =>
        `${tour.title} ${tour.destinationName} ${tour.summary} ${tour.region}`
          .toLowerCase()
          .includes(term),
      );
    }
    if (destination) {
      list = list.filter((tour) => tour.destinationSlug === destination);
    }
    if (region !== "All") {
      list = list.filter((tour) => tour.region === region);
    }
    if (tourType !== "all") {
      list = list.filter((tour) => (tour.tourType ?? "group") === tourType);
    }
    if (experience) {
      list = list.filter((tour) => tour.experiences.includes(experience));
    }
    if (month !== "Any month") {
      list = list.filter(
        (tour) => {
          // Private tours run any day.
          if (tour.tourType === "private") return true;
          if (tour.departureDates) {
            const index = months.indexOf(month);
            return tour.departureDates.some((date) => Number(date.slice(5, 7)) === index);
          }
          return tour.departure.includes(month.slice(0, 3)) || /every|daily/i.test(tour.departure);
        },
      );
    }

    list = list.filter(
      (tour) =>
        // Slider ends mean "no limit", so tours outside the slider scale still show.
        (priceMin <= 25000 || tour.price >= priceMin) &&
        (priceMax >= 300000 || tour.price <= priceMax) &&
        (durationMin <= 5 || tour.days >= durationMin) &&
        (durationMax >= 16 || tour.days <= durationMax),
    );

    switch (sort) {
      case "price-low":
        list.sort((a, b) => a.price - b.price);
        break;
      case "price-high":
        list.sort((a, b) => b.price - a.price);
        break;
      case "duration-short":
        list.sort((a, b) => a.days - b.days);
        break;
      case "rating":
        list.sort((a, b) => b.rating - a.rating);
        break;
      default:
        list.sort(
          (a, b) =>
            Number(Boolean(b.featured)) - Number(Boolean(a.featured)) ||
            b.rating - a.rating,
        );
    }

    return list;
  }, [
    destination,
    durationMax,
    durationMin,
    experience,
    month,
    priceMax,
    priceMin,
    query,
    region,
    sort,
    tourType,
    tours,
  ]);

  const filterKey = [
    destination,
    experience,
    region,
    month,
    priceMin,
    priceMax,
    durationMin,
    durationMax,
    sort,
    query,
    view,
    tourType,
  ].join("|");
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(
    pagination?.key === filterKey ? pagination.page : 1,
    totalPages,
  );
  const pageStart = (currentPage - 1) * PAGE_SIZE;
  const pageTours = filtered.slice(pageStart, pageStart + PAGE_SIZE);

  function goToPage(next: number) {
    const target = Math.min(totalPages, Math.max(1, next));
    if (target === currentPage) return;
    setPagination({ key: filterKey, page: target });
  }

  useIsomorphicLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;

    if (gridFilterKeyRef.current !== filterKey) {
      gridFilterKeyRef.current = filterKey;
      fullGridHeightRef.current = 0;
      grid.style.minHeight = "";
    }

    if (pageTours.length >= PAGE_SIZE) {
      fullGridHeightRef.current = grid.getBoundingClientRect().height;
      grid.style.minHeight = "";
    } else if (fullGridHeightRef.current > 0) {
      grid.style.minHeight = `${fullGridHeightRef.current}px`;
    }
  }, [filterKey, pageTours.length]);

  const activeFilters: Array<{ key: string; label: string; clear: () => void }> = [];
  if (region !== "All") {
    activeFilters.push({
      key: "region",
      label: region,
      clear: () => setRegion("All"),
    });
  }
  if (destination) {
    activeFilters.push({
      key: "destination",
      label:
        destinations.find((item) => item.slug === destination)?.name ??
        destination,
      clear: () => setDestination(""),
    });
  }
  if (experience) {
    activeFilters.push({
      key: "experience",
      label:
        experiences.find((item) => item.slug === experience)?.shortTitle ??
        experience,
      clear: () => setExperience(""),
    });
  }
  if (month !== "Any month") {
    activeFilters.push({
      key: "month",
      label: `${month} departures`,
      clear: () => setMonth("Any month"),
    });
  }
  if (priceMin > 25000 || priceMax < 300000) {
    activeFilters.push({
      key: "price",
      label: `Under ₹${Math.round(priceMax / 1000)}k`,
      clear: () => {
        setPriceMin(25000);
        setPriceMax(300000);
      },
    });
  }

  function resetFilters() {
    setDestination("");
    setExperience("");
    setRegion("All");
    setMonth("Any month");
    setPriceMin(25000);
    setPriceMax(300000);
    setDurationMin(5);
    setDurationMax(16);
    setSort("recommended");
    setQuery("");
  }

  function renderFilterPanel(idPrefix: string) {
    const isDesktop = idPrefix === "desktop";
    return (
      <div className="rounded-[20px] border border-sand-300 bg-paper p-5">
        <div className="space-y-4">
          <section>
            <p className="type-label mb-2 text-navy-500">Region</p>
            <div className="flex flex-wrap gap-1.5">
              {regions.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setRegion(item)}
                  className={cn(
                    "chip min-h-7 px-2.5 py-1 text-[13px]",
                    region === item && "chip-active",
                  )}
                >
                  {item}
                </button>
              ))}
            </div>
          </section>

          <div className="hr-dashed" />

          <section>
            <p className="type-label mb-2 text-navy-500">Travel style</p>
            <div className="grid">
              {experiences.map((item) => {
                const count = tours.filter((tour) =>
                  tour.experiences.includes(item.slug),
                ).length;
                const checked = experience === item.slug;

                return (
                  <button
                    key={item.slug}
                    type="button"
                    aria-pressed={checked}
                    onClick={() =>
                      setExperience(checked ? "" : item.slug)
                    }
                    className="flex min-h-8 items-center gap-2.5 text-left"
                  >
                    <span
                      className={cn(
                        "grid h-5 w-5 shrink-0 place-items-center rounded-[6px] border-[1.5px] transition-colors",
                        checked
                          ? "border-ink bg-ink text-gold-400"
                          : "border-sand-300 bg-paper text-transparent",
                      )}
                      aria-hidden
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={3} />
                    </span>
                    <span className="flex-1 text-sm font-medium text-ink">
                      {item.shortTitle}
                    </span>
                    <span className="text-[13px] font-medium text-stone-500">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <div className="hr-dashed" />

          <section>
            <label htmlFor={`${idPrefix}-destination`} className="type-label mb-2 block text-navy-500">
              Destination
            </label>
            <Select
              id={`${idPrefix}-destination`}
              value={destination}
              onValueChange={setDestination}
              className="border-transparent bg-sand-100 h-10 py-0"
            >
              <option value="">All destinations</option>
              {destinations.map((item) => (
                <option key={item.slug} value={item.slug}>
                  {item.name}
                </option>
              ))}
            </Select>
          </section>

          <div className="hr-dashed" />

          <section>
            <label htmlFor={`${idPrefix}-month`} className="type-label mb-2 block text-navy-500">
              Departure month
            </label>
            <Select
              id={`${idPrefix}-month`}
              value={month}
              onValueChange={setMonth}
              className="border-transparent bg-sand-100 h-10 py-0"
            >
              {months.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </Select>
          </section>

          <div className="hr-dashed" />

          <section>
            <p className="type-label text-navy-500">Budget per person</p>
            <DualRange
              min={25000}
              max={300000}
              step={5000}
              valueMin={priceMin}
              valueMax={priceMax}
              onChangeMin={setPriceMin}
              onChangeMax={setPriceMax}
              minLabel="Minimum budget"
              maxLabel="Maximum budget"
            />
            <div className="mt-1 flex justify-between text-[13px] font-medium text-stone-500">
              <span>{formatINR(priceMin)}</span>
              <span>{formatINR(priceMax)}</span>
            </div>
          </section>

          <div className="hr-dashed" />

          <section>
            <p className="type-label text-navy-500">Duration</p>
            <DualRange
              min={5}
              max={16}
              valueMin={durationMin}
              valueMax={durationMax}
              onChangeMin={setDurationMin}
              onChangeMax={setDurationMax}
              minLabel="Minimum duration"
              maxLabel="Maximum duration"
            />
            <div className="mt-1 flex justify-between text-[13px] font-medium text-stone-500">
              <span>{durationMin} days</span>
              <span>{durationMax} days</span>
            </div>
          </section>

          <button
            type="button"
            onClick={() => setFiltersOpen(false)}
            className={cn("btn btn-ink w-full", isDesktop && "lg:hidden")}
          >
            Show {filtered.length} tours
            <span className="btn-dot">→</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <section className="container-page pt-8 pb-12 md:pt-12 md:pb-16">
      <div className="grid gap-7 lg:grid-cols-[280px_1fr] lg:items-start lg:gap-8">
        <aside ref={sidebarRef} className="hidden lg:sticky lg:top-24 lg:block">
          {renderFilterPanel("desktop")}
        </aside>

        <div className="min-w-0">
          <div className="flex flex-nowrap items-center gap-2 sm:gap-3">
            <div className="relative min-w-0 flex-1 sm:max-w-md sm:basis-[240px]">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500"
                aria-hidden
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search tours..."
                aria-label="Search tours"
                className="h-10 w-full rounded-full border border-sand-300 bg-paper pl-10 pr-9 text-sm font-medium text-ink outline-none transition placeholder:text-stone-500 focus:border-ink [&::-webkit-search-cancel-button]:appearance-none"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-stone-500 transition hover:bg-sand-100 hover:text-ink"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>

            <div className="ml-auto flex shrink-0 items-center justify-end gap-2 sm:gap-2.5">
              <button
                type="button"
                onClick={() => setFiltersOpen((open) => !open)}
                aria-label={
                  activeFilters.length
                    ? `Filters, ${activeFilters.length} active`
                    : "Filters"
                }
                aria-expanded={filtersOpen}
                title="Filters"
                className={cn(
                  "relative grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full border border-sand-300 bg-paper text-ink outline-none transition hover:border-ink focus-visible:border-ink lg:hidden",
                  filtersOpen && "border-ink",
                )}
              >
                <SlidersHorizontal className="h-4 w-4" aria-hidden />
                {activeFilters.length ? (
                  <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-ink px-1 text-[11px] font-semibold text-paper">
                    {activeFilters.length}
                  </span>
                ) : null}
              </button>

              <Select
                id="tour-sort"
                value={sort}
                onValueChange={setSort}
                aria-label={`Sort by: ${sortOptions.find((option) => option.value === sort)?.label ?? "Recommended"}`}
                triggerContent={<ArrowUpDown className="h-4 w-4" aria-hidden />}
                triggerClassName="grid h-10 w-10 cursor-pointer place-items-center rounded-full border border-sand-300 bg-paper text-ink outline-none transition hover:border-ink focus-visible:border-ink"
                menuMinWidth={190}
              >
                {sortOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>

              <div className="flex h-10 items-center gap-0.5 rounded-full bg-sand-200 p-1 sm:gap-1" role="group" aria-label="Tour type">
                {([
                  ["group", "Group", UsersRound],
                  ["private", "Private", UserRound],
                ] as const).map(([value, label, Icon]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setTourType(tourType === value ? "all" : value)}
                    aria-pressed={tourType === value}
                    aria-label={label}
                    title={label}
                    className={cn(
                      "grid h-8 w-8 place-items-center rounded-full text-[13px] font-semibold transition sm:flex sm:w-auto sm:gap-1.5 sm:px-3.5",
                      tourType === value ? "bg-ink text-paper" : "text-stone-600 hover:text-ink",
                    )}
                  >
                    <Icon className="h-4 w-4" aria-hidden />
                    <span className="hidden sm:inline">{label}</span>
                  </button>
                ))}
              </div>

              <div className="hidden h-10 items-center gap-1 rounded-full bg-sand-200 p-1 lg:flex" role="group" aria-label="Layout">
                <button
                  type="button"
                  onClick={() => setView("grid")}
                  aria-pressed={view === "grid"}
                  aria-label="Grid view"
                  title="Grid view"
                  className={cn(
                    "grid h-8 w-8 place-items-center rounded-full transition",
                    view === "grid"
                      ? "bg-ink text-paper"
                      : "text-stone-600 hover:text-ink",
                  )}
                >
                  <LayoutGrid className="h-4 w-4" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => setView("list")}
                  aria-pressed={view === "list"}
                  aria-label="List view"
                  title="List view"
                  className={cn(
                    "grid h-8 w-8 place-items-center rounded-full transition",
                    view === "list"
                      ? "bg-ink text-paper"
                      : "text-stone-600 hover:text-ink",
                  )}
                >
                  <List className="h-4 w-4" aria-hidden />
                </button>
              </div>
            </div>
          </div>

          {filtersOpen ? (
            <div className="mt-4 lg:hidden">
              {renderFilterPanel("mobile")}
            </div>
          ) : null}

          {activeFilters.length ? (
            <div className="mt-5 flex flex-wrap items-center gap-2">
              {activeFilters.map((filter) => (
                <button
                  key={filter.key}
                  type="button"
                  onClick={filter.clear}
                  className="chip chip-soft min-h-8 px-3 text-[13px]"
                >
                  {filter.label}
                  <X className="h-3 w-3" />
                </button>
              ))}
            </div>
          ) : null}

          {filtered.length ? (
            <>
              <div
                ref={gridRef}
                className={cn(
                  "mt-6 grid content-start gap-6",
                  activeView === "grid" ? "sm:grid-cols-2" : "grid-cols-1",
                )}
              >
                {pageTours.map((tour, index) =>
                  activeView === "grid" ? (
                    <TourCard
                      key={tour.slug}
                      tour={tour}
                      priority={index < 2}
                    />
                  ) : (
                    <TourListCard
                      key={tour.slug}
                      tour={tour}
                      priority={index < 2}
                    />
                  ),
                )}
              </div>
            </>
          ) : (
            <div className="mt-6 rounded-[20px] border border-dashed border-sand-300 bg-paper px-6 py-12 text-center">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-sand-200 text-stone-500">
                <SearchX className="h-6 w-6" />
              </span>
              <h3 className="type-h3 mt-5 text-ink">
                Nothing matches those filters — yet.
              </h3>
              <p className="type-small mx-auto mt-2 max-w-md text-stone-500">
                Try a different budget, duration or month, or let our team build
                something entirely around you.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button type="button" onClick={resetFilters} className="btn btn-outline">
                  Clear filters
                </button>
                <Link href="/contact" className="btn btn-ink">
                  Build my holiday
                  <span className="btn-dot">→</span>
                </Link>
              </div>
            </div>
          )}

          {filtered.length ? (
            <>
              <div className="mt-8 flex flex-col items-start gap-5 rounded-[20px] bg-gold-100 px-6 py-5 sm:flex-row sm:items-center">
                <span className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-[14px] bg-gold-400 text-ink">
                  <Headset className="h-6 w-6" />
                </span>
                <div className="flex-1">
                  <p className="type-title text-ink">Can&apos;t find the right dates?</p>
                  <p className="type-small mt-1 text-stone-600">
                    We run private departures for groups of 6 or more — any date, any
                    route.
                  </p>
                </div>
                <Link href="/contact" className="btn btn-ink btn-sm shrink-0">
                  Ask a specialist
                  <span className="btn-dot">→</span>
                </Link>
              </div>

              <nav
                aria-label="Tours pagination"
                className="mt-6 flex flex-wrap items-center justify-center gap-2"
              >
                {totalPages > 1 ? (
                  <>
                    <button
                      type="button"
                      onClick={() => goToPage(currentPage - 1)}
                      disabled={currentPage === 1}
                      aria-label="Previous page"
                      className="grid h-11 w-11 cursor-pointer place-items-center rounded-full border border-sand-300 bg-paper text-ink transition hover:border-ink disabled:cursor-not-allowed disabled:text-navy-300 disabled:hover:border-sand-300"
                    >
                      <ArrowLeft className="h-4 w-4" />
                    </button>
                    {Array.from({ length: totalPages }, (_, index) => index + 1).map(
                      (pageNumber) => (
                        <button
                          key={pageNumber}
                          type="button"
                          onClick={() => goToPage(pageNumber)}
                          aria-label={`Page ${pageNumber}`}
                          aria-current={
                            pageNumber === currentPage ? "page" : undefined
                          }
                          className={cn(
                            "grid h-11 w-11 cursor-pointer place-items-center rounded-full border text-sm font-semibold transition",
                            pageNumber === currentPage
                              ? "border-ink bg-ink text-gold-400"
                              : "border-sand-300 bg-paper text-ink hover:border-ink",
                          )}
                        >
                          {pageNumber}
                        </button>
                      ),
                    )}
                    <button
                      type="button"
                      onClick={() => goToPage(currentPage + 1)}
                      disabled={currentPage === totalPages}
                      aria-label="Next page"
                      className="grid h-11 w-11 cursor-pointer place-items-center rounded-full border border-sand-300 bg-paper text-ink transition hover:border-ink disabled:cursor-not-allowed disabled:text-navy-300 disabled:hover:border-sand-300"
                    >
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </>
                ) : null}
              </nav>
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
}
