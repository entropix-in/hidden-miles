"use client";

import { useEffect, useRef, useState } from "react";
import Image, { getImageProps } from "next/image";
import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { LightboxGroup, useAutoplay } from "./lightbox";
import { cn } from "@/lib/utils";

type Photo = { thumb: string; large: string; full: string; alt: string; mobile?: string };

/** A slide photo, swapped for a portrait version on phones when the package has one. */
function SlideImage({ photo, priority, sizes }: { photo: Photo; priority: boolean; sizes: string }) {
  if (!photo.mobile) {
    return <Image src={photo.large} alt={photo.alt} fill priority={priority} sizes={sizes} className="object-cover" />;
  }
  const common = { alt: photo.alt, fill: true, priority, sizes };
  const { props: { srcSet: mobile } } = getImageProps({ ...common, src: photo.mobile, sizes: "100vw" });
  const { props: desktop } = getImageProps({ ...common, src: photo.large });
  return (
    <picture>
      <source media="(max-width: 767px)" srcSet={mobile} />
      <img {...desktop} alt={photo.alt} className="object-cover" />
    </picture>
  );
}

/**
 * Tour page hero. A large carousel that moves on by itself, with every photo listed in a
 * scrollable column beside it on desktop so visitors can jump straight to one.
 * Clicking the big photo opens the full-screen viewer.
 */
export function TourHeroGallery({ photos }: { photos: Photo[] }) {
  const many = photos.length > 1;
  const [viewport, embla] = useEmblaCarousel({ loop: many, duration: 32 });
  const [selected, setSelected] = useState(0);
  const rail = useRef<HTMLDivElement>(null);
  useAutoplay(embla, 5500);

  useEffect(() => {
    if (!embla) return;
    const sync = () => setSelected(embla.selectedScrollSnap());
    embla.on("select", sync);
    return () => { embla.off("select", sync); };
  }, [embla]);

  // Keep the active thumbnail in view inside the column, without moving the page.
  useEffect(() => {
    const list = rail.current;
    const thumb = list?.children[selected] as HTMLElement | undefined;
    if (!list || !thumb) return;
    const top = thumb.offsetTop - list.clientHeight / 2 + thumb.clientHeight / 2;
    list.scrollTo({ top, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [selected]);

  return (
    <LightboxGroup className={cn("tour-hero-gallery", many && "has-rail")} data-autoplay-scope=""
      data-mobile-cover={photos[0]?.mobile ? "" : undefined}
      photos={photos.map((photo) => ({ src: photo.full, alt: photo.alt }))}>
      <div className="tour-hero-main">
        <div className="tour-hero-viewport" ref={viewport}>
          <div className="tour-hero-track">
            {photos.map((photo, index) => (
              <button type="button" key={`${photo.large}-${index}`} className="tour-hero-slide" data-lightbox={index}
                data-active={index === selected || undefined} aria-label={`View ${photo.alt} full screen`}>
                <SlideImage photo={photo} priority={index === 0}
                  sizes={many ? "(min-width: 1024px) 70vw, 100vw" : "100vw"} />
              </button>
            ))}
          </div>
        </div>
        {many && (
          <>
            <button type="button" className="tour-hero-arrow" data-side="prev" aria-label="Previous photo"
              onClick={() => embla?.scrollPrev()}><ChevronLeft size={20} aria-hidden /></button>
            <button type="button" className="tour-hero-arrow" data-side="next" aria-label="Next photo"
              onClick={() => embla?.scrollNext()}><ChevronRight size={20} aria-hidden /></button>
            <div className="tour-hero-progress" aria-hidden>
              <span style={{ width: `${((selected + 1) / photos.length) * 100}%` }} />
            </div>
          </>
        )}
        {many && <span className="tour-hero-count">{selected + 1} / {photos.length}</span>}
      </div>

      {many && (
        <div className="tour-hero-rail" ref={rail} aria-label="All photos" data-few={photos.length <= 3 || undefined}>
          {photos.map((photo, index) => (
            <button type="button" key={`${photo.thumb}-${index}`} aria-label={`Show photo ${index + 1}`}
              aria-current={index === selected} onClick={() => embla?.scrollTo(index)}>
              <Image src={photo.thumb} alt="" fill sizes="240px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </LightboxGroup>
  );
}
