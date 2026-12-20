"use client";

import Image from "next/image";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { cn, imageUrl } from "@/lib/utils";
import type { Destination } from "@/data/destinations";

const groups: { region: Destination["region"]; label: string }[] = [
  { region: "India", label: "India" },
  { region: "International", label: "International" },
];

export function DestinationPicker({
  destinations,
  value,
  onValueChange,
}: {
  destinations: Destination[];
  value: string;
  onValueChange: (slug: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlighted, setHighlighted] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuStyle, setMenuStyle] = useState<CSSProperties>({});
  const baseId = useId();
  const listboxId = `${baseId}-listbox`;
  const optionId = (index: number) => `${baseId}-option-${index}`;

  const selected = destinations.find((item) => item.slug === value);

  // Each region's matches in order; the flat list drives keyboard navigation.
  const sections = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const matches = (item: Destination) =>
      !needle || item.name.toLowerCase().includes(needle);
    return groups
      .map((group) => ({ ...group, items: destinations.filter((item) => item.region === group.region && matches(item)) }))
      .filter((group) => group.items.length > 0);
  }, [destinations, query]);

  const flat = useMemo(() => {
    const list: Destination[] = [];
    sections.forEach((section) => list.push(...section.items));
    return list;
  }, [sections]);

  // Fixed and portalled so the hero's overflow can't clip it; aligned to the field's left edge.
  const positionMenu = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const field = trigger.closest("[data-picker-field]") ?? trigger;
    const rect = field.getBoundingClientRect();
    const width = Math.min(360, window.innerWidth - 24);
    const left = Math.min(Math.max(12, rect.left), window.innerWidth - width - 12);
    const below = window.innerHeight - rect.bottom - 20;
    const above = rect.top - 20;
    const placeAbove = below < 280 && above > below;
    setMenuStyle({
      position: "fixed",
      left,
      width,
      zIndex: 100,
      ...(placeAbove ? { bottom: window.innerHeight - rect.top + 8 } : { top: rect.bottom + 8 }),
      maxHeight: Math.min(440, placeAbove ? above : below),
    });
  }, []);

  function openMenu() {
    positionMenu();
    setQuery("");
    const index = flat.findIndex((item) => item.slug === value);
    setHighlighted(Math.max(0, index));
    setOpen(true);
  }

  function close(focusTrigger = true) {
    setOpen(false);
    if (focusTrigger) triggerRef.current?.focus();
  }

  // Choosing the selected destination again clears it.
  function choose(item: Destination) {
    onValueChange(item.slug === value ? "" : item.slug);
    close();
  }

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      const field = rootRef.current?.closest("[data-picker-field]") ?? rootRef.current;
      if (field?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("scroll", positionMenu, true);
    window.addEventListener("resize", positionMenu);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("scroll", positionMenu, true);
      window.removeEventListener("resize", positionMenu);
    };
  }, [open, positionMenu]);

  useEffect(() => {
    if (open) document.getElementById(optionId(highlighted))?.scrollIntoView({ block: "nearest" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlighted, open]);

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlighted((index) => Math.min(flat.length - 1, index + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlighted((index) => Math.max(0, index - 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const item = flat[highlighted];
      if (item) choose(item);
    } else if (event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (event.key === "Tab") {
      setOpen(false);
    }
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Destination"
        onClick={() => (open ? close(false) : openMenu())}
        onKeyDown={(event) => {
          if (!open && (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ")) {
            event.preventDefault();
            openMenu();
          }
        }}
        className="flex min-h-6 w-full cursor-pointer items-center justify-between gap-2 bg-transparent text-left text-sm font-semibold text-ink outline-none"
      >
        <span className="min-w-0 truncate">{selected?.name ?? "Search destinations"}</span>
        <ChevronDown className={cn("h-4 w-4 shrink-0 text-navy-500 transition duration-200", open && "rotate-180")} aria-hidden="true" />
      </button>

      {open ? createPortal(
        <div ref={menuRef} style={menuStyle} className="flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-[0_24px_64px_-24px_rgba(11,39,53,0.35)] ring-1 ring-black/5">
          <div className="flex items-center gap-2.5 border-b border-stone-200 px-4 py-3">
            <Search className="h-4 w-4 shrink-0 text-stone-500" aria-hidden="true" />
            <input
              ref={inputRef}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setHighlighted(0);
              }}
              onKeyDown={handleKeyDown}
              placeholder="Search destinations"
              role="combobox"
              aria-expanded="true"
              aria-controls={listboxId}
              aria-activedescendant={flat.length ? optionId(highlighted) : undefined}
              aria-label="Search destinations"
              className="min-w-0 flex-1 bg-transparent text-sm font-medium text-ink outline-none placeholder:text-stone-400"
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  inputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="grid h-6 w-6 place-items-center rounded-full text-stone-500 transition hover:bg-sand-100 hover:text-ink"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div
            id={listboxId}
            role="listbox"
            aria-label="Destinations"
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5 [scrollbar-color:var(--color-sand-300)_transparent] [scrollbar-width:thin]"
          >
            {sections.map((section) => (
              <div key={section.region} role="group" aria-label={section.label}>
                <p className="px-2 pb-1 pt-2 text-[10px] font-extrabold uppercase tracking-[0.12em] text-stone-400">{section.label}</p>
                {section.items.map((item) => {
                  const index = flat.indexOf(item);
                  return (
                    <Option
                      key={item.slug}
                      item={item}
                      index={index}
                      id={optionId(index)}
                      selected={item.slug === value}
                      highlighted={index === highlighted}
                      onHighlight={setHighlighted}
                      onChoose={choose}
                    />
                  );
                })}
              </div>
            ))}
            {flat.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm font-medium text-stone-500">
                No destinations match “{query.trim()}”
              </p>
            ) : null}
          </div>
        </div>,
        document.body,
      ) : null}
    </div>
  );
}

function Option({
  item,
  index,
  id,
  selected,
  highlighted,
  onHighlight,
  onChoose,
}: {
  item: Destination;
  index: number;
  id: string;
  selected: boolean;
  highlighted: boolean;
  onHighlight: (index: number) => void;
  onChoose: (item: Destination) => void;
}) {
  return (
    <div
      id={id}
      role="option"
      aria-selected={selected}
      onMouseEnter={() => onHighlight(index)}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => onChoose(item)}
      className={cn(
        "flex cursor-pointer items-center gap-2.5 rounded-xl px-2 py-1.5 transition",
        selected ? "bg-navy-950 text-white" : highlighted ? "bg-sand-100 text-ink" : "text-ink",
      )}
    >
      <span className="relative grid h-7 w-7 shrink-0 place-items-center overflow-hidden rounded-lg bg-sand-200 text-ink">
        <Image src={imageUrl(item.image, 64)} alt="" fill sizes="28px" className="object-cover" />
      </span>
      <span className="min-w-0 flex-1 truncate text-sm font-semibold">{item.name}</span>
      {selected ? <Check className="h-4 w-4 shrink-0 text-gold-400" aria-hidden="true" /> : null}
    </div>
  );
}
