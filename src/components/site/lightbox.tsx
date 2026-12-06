"use client";

import { useCallback, useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import Image from "next/image";
import useEmblaCarousel, { type UseEmblaCarouselType } from "embla-carousel-react";

type EmblaCarouselType = NonNullable<UseEmblaCarouselType[1]>;
import { ChevronLeft, ChevronRight, X } from "lucide-react";

export type LightboxPhoto = { src: string; alt: string };

/**
 * Moves an Embla carousel on by itself. It pauses while the pointer is over it, while it has
 * focus, while the tab is hidden, and never runs for people who prefer reduced motion.
 */
export function useAutoplay(embla: EmblaCarouselType | undefined, delay = 4500) {
  useEffect(() => {
    if (!embla || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Pause over the whole gallery (e.g. a thumbnail column), not just the sliding area.
    const root = embla.rootNode().closest<HTMLElement>("[data-autoplay-scope]") ?? embla.rootNode();
    let paused = false;
    let timer = 0;
    const start = () => {
      window.clearInterval(timer);
      timer = window.setInterval(() => {
        if (paused || document.hidden || embla.scrollSnapList().length < 2) return;
        if (embla.canScrollNext()) embla.scrollNext();
        else embla.scrollTo(0);
      }, delay);
    };
    const pause = () => { paused = true; };
    const resume = () => { paused = false; start(); };
    root.addEventListener("pointerenter", pause);
    root.addEventListener("pointerleave", resume);
    root.addEventListener("focusin", pause);
    root.addEventListener("focusout", resume);
    // Any move (swipe, arrow, thumbnail or its own tick) restarts the wait, so it never
    // jumps right after the visitor picked a photo.
    embla.on("select", start);
    start();
    return () => {
      window.clearInterval(timer);
      root.removeEventListener("pointerenter", pause);
      root.removeEventListener("pointerleave", resume);
      root.removeEventListener("focusin", pause);
      root.removeEventListener("focusout", resume);
      embla.off("select", start);
    };
  }, [embla, delay]);
}

function LightboxDialog({ photos, start, onClose }: { photos: LightboxPhoto[]; start: number; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [viewport, embla] = useEmblaCarousel({ startIndex: start, loop: photos.length > 1 });
  const [selected, setSelected] = useState(start);

  useEffect(() => {
    // No close() on cleanup: it fires "close", which would unmount the viewer during
    // React's development double-run. Removing the element ends the modal anyway.
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  useEffect(() => {
    if (!embla) return;
    const sync = () => setSelected(embla.selectedScrollSnap());
    embla.on("select", sync);
    return () => { embla.off("select", sync); };
  }, [embla]);

  return (
    <dialog ref={dialog} className="lightbox" aria-label="Photo viewer" onClose={onClose}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") embla?.scrollNext();
        if (event.key === "ArrowLeft") embla?.scrollPrev();
      }}>
      <div className="lightbox-bar">
        <span aria-live="polite">{selected + 1} / {photos.length}</span>
        <button type="button" aria-label="Close" onClick={() => dialog.current?.close()} autoFocus>
          <X size={22} aria-hidden />
        </button>
      </div>
      <div className="lightbox-viewport" ref={viewport}>
        <div className="lightbox-track">
          {photos.map((photo, index) => (
            <div key={`${photo.src}-${index}`} className="lightbox-slide">
              <Image src={photo.src} alt={photo.alt} fill sizes="100vw" className="object-contain"
                priority={index === start} />
            </div>
          ))}
        </div>
      </div>
      {photos[selected]?.alt && <p className="lightbox-caption">{photos[selected].alt}</p>}
      {photos.length > 1 && (
        <>
          <button type="button" className="lightbox-arrow" data-side="prev" aria-label="Previous photo"
            onClick={() => embla?.scrollPrev()}><ChevronLeft size={26} aria-hidden /></button>
          <button type="button" className="lightbox-arrow" data-side="next" aria-label="Next photo"
            onClick={() => embla?.scrollNext()}><ChevronRight size={26} aria-hidden /></button>
        </>
      )}
    </dialog>
  );
}

/**
 * Opens a full-screen photo viewer when anything inside with `data-lightbox="<index>"` is clicked.
 * The children can stay server-rendered: they only need that attribute on a button.
 */
export function LightboxGroup({ photos, children, ...rest }: { photos: LightboxPhoto[]; children: ReactNode } & Omit<HTMLAttributes<HTMLDivElement>, "onClick">) {
  const [open, setOpen] = useState<number | null>(null);
  const onClick = useCallback((event: React.MouseEvent) => {
    const trigger = (event.target as HTMLElement).closest<HTMLElement>("[data-lightbox]");
    if (!trigger || !event.currentTarget.contains(trigger)) return;
    const index = Number(trigger.dataset.lightbox);
    if (Number.isInteger(index) && photos[index]) setOpen(index);
  }, [photos]);

  return (
    <div {...rest} onClick={onClick}>
      {children}
      {open !== null && <LightboxDialog photos={photos} start={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
