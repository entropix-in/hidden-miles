"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ChevronRight, Ellipsis } from "lucide-react";

/** Title and actions that sit on the page background and shrink to one line on scroll. */
export function AdminTourHeader({ title, badges, actions, menu }: {
  title: string;
  badges: ReactNode;
  actions: ReactNode;
  menu: ReactNode;
}) {
  const sentinel = useRef<HTMLDivElement>(null);
  const more = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const node = sentinel.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setStuck(!entry.isIntersecting));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !more.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <>
      <div ref={sentinel} aria-hidden />
      <header className="tour-header" data-stuck={stuck || undefined}>
        <div className="min-w-0">
          <nav aria-label="Breadcrumb" className="tour-header-crumb">
            <Link href="/admin/tours">Packages</Link>
            <ChevronRight size={12} aria-hidden />
            <span>Edit</span>
          </nav>
          <div className="tour-header-title">
            <h1 className="admin-page-title">{title}</h1>
            {badges}
          </div>
        </div>
        <div className="tour-header-actions">
          {actions}
          <div ref={more} className="relative">
            <button type="button" className="btn-outline" aria-expanded={open} aria-label="More actions" title="More actions"
              onClick={() => setOpen(!open)}><Ellipsis size={16} aria-hidden /></button>
            {/* Stays mounted while closed, so a confirm dialog opened from here keeps working. */}
            <div className="tour-header-menu" hidden={!open}
              onClick={(event) => { if ((event.target as HTMLElement).closest("button")) requestAnimationFrame(() => setOpen(false)); }}>
              {menu}
            </div>
          </div>
        </div>
      </header>
    </>
  );
}
