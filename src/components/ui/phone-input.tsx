"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search } from "lucide-react";
import { countries, countryByIso, DEFAULT_COUNTRY, type Country } from "@/lib/countries";
import { joinPhone, splitPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";

export type PhoneInputProps = {
  id?: string;
  /** Used as the hidden form field name, e.g. for server actions. */
  name?: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  defaultCountry?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  autoComplete?: string;
  className?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
};

/** Phone number field with a searchable selector for every country calling code. */
export function PhoneInput({
  id,
  name,
  value,
  onChange,
  onBlur,
  defaultCountry = DEFAULT_COUNTRY,
  placeholder = "Phone number",
  required,
  disabled,
  autoFocus,
  autoComplete = "tel",
  className,
  "aria-label": ariaLabel,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
}: PhoneInputProps) {
  const [iso, setIso] = useState(() => splitPhone(value, defaultCountry).country.iso);
  const parts = splitPhone(value, iso);
  // Countries can share a calling code (e.g. +1). Keep the one the visitor picked
  // while its code still matches the stored number; otherwise read it from the value.
  const selectedCountry = countryByIso(iso);
  const valueDigits = value.trim().startsWith("+") ? value.replace(/\D/g, "") : "";
  const country =
    valueDigits && valueDigits.startsWith(selectedCountry.dialCode)
      ? selectedCountry
      : parts.country;
  const national = parts.national;
  const invalid = Boolean(ariaInvalid);

  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [highlighted, setHighlighted] = useState(0);
  const [menuStyle, setMenuStyle] = useState<CSSProperties>({});
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const baseId = useId();
  const listboxId = `${baseId}-listbox`;

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase().replace(/^\+/, "");
    if (!term) return countries;
    return countries.filter(
      (item) =>
        item.name.toLowerCase().includes(term) ||
        item.dialCode.includes(term) ||
        item.iso.toLowerCase() === term,
    );
  }, [query]);

  const positionMenu = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const width = Math.min(320, window.innerWidth - 24);
    let left = rect.left;
    if (left + width > window.innerWidth - 12) left = Math.max(12, window.innerWidth - width - 12);
    const estimatedHeight = Math.min(392, window.innerHeight - 24);
    let top = rect.bottom + 8;
    if (top + estimatedHeight > window.innerHeight - 12) {
      top = Math.max(12, rect.top - estimatedHeight - 8);
    }
    setMenuStyle({ position: "fixed", top, left, width, zIndex: 100 });
  }, []);

  const openMenu = () => {
    if (disabled) return;
    setQuery("");
    setHighlighted(Math.max(0, countries.findIndex((item) => item.iso === country.iso)));
    positionMenu();
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    positionMenu();
    const reposition = () => positionMenu();
    window.addEventListener("scroll", reposition, true);
    window.addEventListener("resize", reposition);
    return () => {
      window.removeEventListener("scroll", reposition, true);
      window.removeEventListener("resize", reposition);
    };
  }, [open, positionMenu]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => searchRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [open]);

  function choose(next: Country) {
    setIso(next.iso);
    setDraft(null);
    setOpen(false);
    setQuery("");
    onChange(national ? joinPhone(next, national) : "");
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function commitDraft() {
    if (draft === null) return;
    const parsed = splitPhone(draft, country.iso);
    setIso(parsed.country.iso);
    onChange(parsed.national ? joinPhone(parsed.country, parsed.national) : "");
    setDraft(null);
  }

  function handleInput(event: React.ChangeEvent<HTMLInputElement>) {
    const raw = event.target.value;
    if (raw.trim().startsWith("+")) {
      // Keep the leading "+" visible while typing an international number; the
      // parsed value updates underneath and normalises on blur.
      const cleaned = `+${raw.replace(/\D/g, "").slice(0, 15)}`;
      const parsed = splitPhone(cleaned, country.iso);
      setDraft(cleaned);
      setIso(parsed.country.iso);
      onChange(parsed.national ? joinPhone(parsed.country, parsed.national) : "");
      return;
    }
    setDraft(null);
    if (country.iso !== iso) setIso(country.iso);
    const digits = raw.replace(/\D/g, "").slice(0, 15);
    onChange(joinPhone(country, digits));
  }

  function handleSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlighted((index) => Math.min(filtered.length - 1, index + 1));
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlighted((index) => Math.max(0, index - 1));
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      const choice = filtered[highlighted];
      if (choice) choose(choice);
    }
  }

  return (
    <div className={cn("min-w-0", className)} data-field={name || undefined}>
      {name ? <input type="hidden" name={name} value={value} /> : null}
      <div className="field phone-field" data-invalid={invalid || undefined}>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-label={`Country code: ${country.name} +${country.dialCode}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openMenu())}
        className="phone-field-select"
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <span aria-hidden>{country.flag}</span>
          <span className="truncate">+{country.dialCode}</span>
        </span>
        <ChevronDown
          className={cn("h-4 w-4 shrink-0 text-stone-500 transition", open && "rotate-180")}
          aria-hidden
        />
      </button>

      <input
        ref={inputRef}
        id={id}
        type="tel"
        inputMode="tel"
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        required={required}
        disabled={disabled}
        value={draft ?? national}
        onChange={handleInput}
        onBlur={() => {
          commitDraft();
          onBlur?.();
        }}
        placeholder={placeholder}
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        aria-describedby={ariaDescribedBy}
        className="phone-field-input"
      />
      </div>

      {open
        ? createPortal(
            <div
              ref={menuRef}
              style={menuStyle}
              className="flex max-h-[min(392px,calc(100vh-24px))] flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-[0_24px_64px_-24px_rgba(11,39,53,0.35)] ring-1 ring-black/5"
            >
              <div className="border-b border-sand-200 p-2">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400"
                    aria-hidden
                  />
                  <input
                    ref={searchRef}
                    value={query}
                    onChange={(event) => {
                      setQuery(event.target.value);
                      setHighlighted(0);
                    }}
                    onKeyDown={handleSearchKeyDown}
                    placeholder="Search country or code"
                    aria-label="Search country or calling code"
                    className="field h-9 py-1.5 pl-9 text-sm"
                  />
                </div>
              </div>
              <div
                id={listboxId}
                role="listbox"
                aria-label="Country calling codes"
                className="overflow-y-auto overscroll-contain p-1.5 [scrollbar-color:var(--color-sand-300)_transparent] [scrollbar-width:thin]"
              >
                {filtered.length ? (
                  filtered.map((item, index) => {
                    const selected = item.iso === country.iso;
                    return (
                      <button
                        key={item.iso}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onMouseEnter={() => setHighlighted(index)}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => choose(item)}
                        className={cn(
                          "flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold transition",
                          selected
                            ? "bg-ink text-white"
                            : index === highlighted
                              ? "bg-sand-100 text-ink"
                              : "text-stone-700",
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span aria-hidden>{item.flag}</span>
                          <span className="truncate">{item.name}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1.5">
                          <span className={selected ? "text-gold-300" : "text-stone-500"}>
                            +{item.dialCode}
                          </span>
                          {selected ? <Check className="h-4 w-4 text-gold-400" aria-hidden /> : null}
                        </span>
                      </button>
                    );
                  })
                ) : (
                  <p className="px-3 py-6 text-center text-sm text-stone-500">
                    No country matches “{query.trim()}”.
                  </p>
                )}
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
