"use client";

import { useEffect, useRef, useState } from "react";
import { SlidersHorizontal } from "lucide-react";

export function AdminFilterToggle({ controls, initialOpen, count = 0 }: { controls: string; initialOpen: boolean; count?: number }) {
  const [open, setOpen] = useState(initialOpen);
  const first = useRef(true);

  useEffect(() => {
    const panel = document.getElementById(controls);
    if (!panel) return;
    panel.dataset.open = String(open);
    panel.inert = !open;
    if (first.current) { first.current = false; return; }
    const url = new URL(window.location.href);
    if (open) url.searchParams.set("filters", "open");
    else url.searchParams.delete("filters");
    window.history.replaceState(window.history.state, "", url);
    if (open) panel.querySelector<HTMLInputElement>("input[type=search]")?.focus({ preventScroll: true });
  }, [controls, open]);

  return (
    <button type="button" className="btn-outline inline-flex items-center gap-2" aria-expanded={open} aria-controls={controls}
      onClick={() => setOpen((value) => !value)}>
      <SlidersHorizontal size={16} aria-hidden /> Advanced filters
      {count > 0 && <span className="admin-filter-count" aria-label={`${count} active`}>{count}</span>}
    </button>
  );
}
