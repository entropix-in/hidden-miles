"use client";

import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { ChevronDown, ChevronRight, CircleAlert, Search } from "lucide-react";

/** Fired on a field with an error, so whatever is hiding it can open first. */
export const REVEAL_EVENT = "admin-reveal";

type Summary = { count?: string; text: string; warn?: string };

type Sections = {
  open: ReadonlySet<string>;
  toggle: (id: string) => void;
  show: (id: string) => void;
  summaries: Record<string, Summary>;
};

const SectionsContext = createContext<Sections | null>(null);
/** Field prefix of the private category on screen, so the section list counts that one. */
const CategoryContext = createContext<(prefix: string) => void>(() => {});
export const useSetCategory = () => useContext(CategoryContext);

function useSections() {
  const value = useContext(SectionsContext);
  if (!value) throw new Error("TourSection needs TourSectionLayout");
  return value;
}

type Group = { label: string; items: [id: string, label: string][] };

function groups(isPrivate: boolean): Group[] {
  return [
    { label: "Basics", items: [["details", "Package details"], ["facts", "Trip facts"], ["banner", "Banner photos"]] },
    { label: "Content", items: [["content", "Page content"], ["highlights", "Highlights"], ["faqs", "Good to know"], ["testimonial", "Testimonial"]] },
    { label: isPrivate ? "Per category" : "Trip and price", items: [["price", "Price"], ["inclusions", "Inclusions & exclusions"], ["itinerary", "Itinerary"], ["hotels", "Hotels & stays"]] },
    { label: isPrivate ? "All categories" : "Booking", items: [["addons", "Add-ons"], ["payments", "Payment options"], ["cities", "Departure cities"]] },
    { label: "More", items: [["experiences", "Experiences"], ["pdf", "Itinerary PDF"]] },
  ];
}

function jsonList(data: FormData, name: string): unknown[] {
  try {
    const value = JSON.parse(String(data.get(name) ?? "[]"));
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

const plural = (count: number, word: string, many = `${word}s`) => `${count} ${count === 1 ? word : many}`;

/** One-line description of each section, read from what the form would submit. */
function summarize(form: HTMLFormElement) {
  const data = new FormData(form);
  const text = (name: string) => String(data.get(name) ?? "").trim();
  const filled = (name: string) => data.getAll(name).filter((value) => String(value).trim()).length;
  const list = (count: number, word: string, many?: string): Summary =>
    ({ count: String(count), text: count ? plural(count, word, many) : "None yet" });

  const banner = jsonList(data, "gallery").length;
  const out: Record<string, Summary> = {
    details: { text: text("title") },
    facts: { text: `${text("days")} days, ${text("nights")} nights` },
    banner: banner ? list(banner, "photo") : { count: "0", text: "No photos yet, the cover photo is used", warn: "Empty" },
    content: { text: "Story, photos and lists shown on the package page" },
    highlights: list(filled("highlights"), "highlight"),
    faqs: { text: data.has("hideFaqs") ? "Hidden on this package page" : "Questions and answers", count: data.has("hideFaqs") ? "off" : undefined },
    testimonial: { text: data.has("hideTestimonial") ? "Hidden on this package page" : "Review quoted on the page", count: data.has("hideTestimonial") ? "off" : undefined },
    addons: list(jsonList(data, "addons").length, "add-on"),
    payments: { text: "Part payments and pay-in-full discount" },
    cities: list(jsonList(data, "departureCities").length, "city", "cities"),
    experiences: list(data.getAll("experiences").length, "experience"),
    pdf: { text: "Cover page and last page photos" },
  };

  for (const prefix of ["", "tier_deluxe_", "tier_premium_"]) {
    const price = Number(text(`${prefix}price`));
    const included = filled(`${prefix}inclusions`);
    const excluded = filled(`${prefix}exclusions`);
    const days = data.getAll(`${prefix}itineraryTitle`).length;
    out[`${prefix}price`] = { text: price ? `₹${price.toLocaleString("en-IN")} per adult` : "No price yet" };
    out[`${prefix}inclusions`] = { count: `${included} / ${excluded}`, text: `${included} included, ${excluded} excluded` };
    out[`${prefix}itinerary`] = list(days, "day");
    out[`${prefix}hotels`] = list(jsonList(data, `${prefix}hotels`).length, "hotel");
  }
  return out;
}

/** A collapsible card. The body stays mounted while closed, so everything is still saved. */
export function TourSection({ id, prefix = "", title, children }: {
  id: string;
  prefix?: string;
  title: string;
  children: ReactNode;
}) {
  const { open, toggle, show, summaries } = useSections();
  const bodyId = useId();
  const root = useRef<HTMLDivElement>(null);
  const expanded = open.has(id);
  const summary = summaries[`${prefix}${id}`];

  useEffect(() => {
    const node = root.current;
    const reveal = () => flushSync(() => show(id));
    node?.addEventListener(REVEAL_EVENT, reveal);
    return () => node?.removeEventListener(REVEAL_EVENT, reveal);
  }, [id, show]);

  return (
    <div ref={root} className="tour-section" data-section={id} data-open={expanded || undefined}>
      <h2>
        <button type="button" className="tour-section-toggle" aria-expanded={expanded} aria-controls={bodyId}
          onClick={() => toggle(id)}>
          {expanded ? <ChevronDown size={16} aria-hidden /> : <ChevronRight size={16} aria-hidden />}
          <span className="tour-section-title">{title}</span>
          {!expanded && summary?.text && <span className="tour-section-summary">{summary.text}</span>}
          {summary?.warn && <span className="tour-section-warn"><CircleAlert size={12} aria-hidden />{summary.warn}</span>}
        </button>
      </h2>
      <div id={bodyId} className="tour-section-body" hidden={!expanded}>{children}</div>
    </div>
  );
}

/** Section list on the left, the collapsible sections on the right. */
export function TourSectionLayout({ isPrivate, children }: { isPrivate: boolean; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set(["details", "facts"]));
  const [active, setActive] = useState("details");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [summaries, setSummaries] = useState<Record<string, Summary>>({});
  // Set after a click in the list, so the scroll it starts doesn't move the highlight elsewhere.
  const locked = useRef(false);

  const [{ toggle, show }] = useState(() => ({
    toggle: (id: string) => setOpen((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    }),
    show: (id: string) => setOpen((current) => current.has(id) ? current : new Set(current).add(id)),
  }));

  useEffect(() => {
    const form = root.current?.closest("form");
    if (!form) return;
    let last = "";
    const read = () => {
      const next = summarize(form);
      const key = JSON.stringify(next);
      if (key !== last) { last = key; setSummaries(next); }
    };
    // Sortable lists and rich editors change hidden inputs without firing events, so poll.
    const first = window.setTimeout(read, 0);
    const timer = window.setInterval(read, 1000);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, []);

  useEffect(() => {
    const spy = () => {
      if (locked.current) return;
      const nodes = [...(root.current?.querySelectorAll<HTMLElement>("[data-section]") ?? [])]
        .filter((node) => node.offsetParent);
      const passed = nodes.filter((node) => node.getBoundingClientRect().top < 200);
      const atEnd = window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      const current = atEnd ? nodes.at(-1) : passed.at(-1) ?? nodes[0];
      if (current?.dataset.section) setActive(current.dataset.section);
    };
    const unlock = () => { locked.current = false; };
    const slash = (event: KeyboardEvent) => {
      unlock();
      const target = event.target as HTMLElement;
      if (event.key !== "/" || target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      event.preventDefault();
      search.current?.focus();
    };
    window.addEventListener("scroll", spy, { passive: true });
    window.addEventListener("wheel", unlock, { passive: true });
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", slash);
    return () => {
      window.removeEventListener("scroll", spy);
      window.removeEventListener("wheel", unlock);
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", slash);
    };
  }, []);

  // Keep the highlighted entry in sight when the list is taller than the window.
  useEffect(() => {
    const item = root.current?.querySelector<HTMLElement>(".tour-rail-item[aria-current]");
    const rail = item?.closest<HTMLElement>(".tour-rail");
    if (!item || !rail) return;
    const box = rail.getBoundingClientRect();
    const own = item.getBoundingClientRect();
    if (own.top < box.top) rail.scrollTop -= box.top - own.top + 8;
    else if (own.bottom > box.bottom) rail.scrollTop += own.bottom - box.bottom + 8;
  }, [active]);

  function jump(id: string) {
    flushSync(() => { show(id); setActive(id); });
    locked.current = true;
    const target = [...(root.current?.querySelectorAll<HTMLElement>(`[data-section="${id}"]`) ?? [])]
      .find((node) => node.offsetParent)
      // A private category that is switched off has no sections to go to.
      ?? root.current?.querySelector<HTMLElement>("[data-category-bar]");
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
    target?.querySelector<HTMLElement>(".tour-section-toggle")?.focus({ preventScroll: true });
  }

  const match = query.trim().toLowerCase();
  const visible = groups(isPrivate)
    .map((group) => ({ ...group, items: group.items.filter(([, label]) => label.toLowerCase().includes(match)) }))
    .filter((group) => group.items.length);

  return (
    <SectionsContext.Provider value={{ open, toggle, show, summaries }}>
      <CategoryContext.Provider value={setCategory}>
        <div ref={root} className="tour-editor" data-private={isPrivate || undefined}>
          <nav className="tour-rail" aria-label="Package sections">
            <label className="tour-rail-search">
              <Search size={16} aria-hidden />
              <span className="sr-only">Jump to section</span>
              <input ref={search} type="search" value={query} placeholder="Jump to section"
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") { setQuery(""); event.currentTarget.blur(); }
                  if (event.key !== "Enter") return;
                  event.preventDefault();
                  const first = visible[0]?.items[0];
                  if (first) { setQuery(""); jump(first[0]); }
                }} />
              <kbd aria-hidden>/</kbd>
            </label>
            {visible.map((group) => (
              <div key={group.label} className="tour-rail-group">
                <p className="tour-rail-heading">{group.label}</p>
                <ul>
                  {group.items.map(([id, label]) => {
                    const perCategory = ["price", "inclusions", "itinerary", "hotels"].includes(id);
                    const summary = summaries[`${perCategory && isPrivate ? category : ""}${id}`];
                    return (
                      <li key={id}>
                        <button type="button" className="tour-rail-item" aria-current={active === id ? "location" : undefined}
                          onClick={() => jump(id)}>
                          <span>{label}</span>
                          {summary?.warn && <CircleAlert size={14} className="tour-rail-warn" aria-label="Empty" />}
                          {summary?.count && <span className="tour-rail-count">{summary.count}</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
            {!visible.length && <p className="tour-rail-heading">No section found</p>}
          </nav>
          <div className="tour-editor-sections">{children}</div>
        </div>
      </CategoryContext.Provider>
    </SectionsContext.Provider>
  );
}
