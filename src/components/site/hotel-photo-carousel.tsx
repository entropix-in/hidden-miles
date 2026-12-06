"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import useEmblaCarousel from "embla-carousel-react";
import { Expand } from "lucide-react";
import { LightboxGroup, useAutoplay } from "./lightbox";

/** A hotel's photos: they move on by themselves, swipe on touch, and open full screen on click. */
export function HotelPhotoCarousel({ name, photos }: { name: string; photos: { thumb: string; full: string }[] }) {
  const [viewport, embla] = useEmblaCarousel({ loop: photos.length > 1 });
  const [selected, setSelected] = useState(0);
  useAutoplay(embla);

  useEffect(() => {
    if (!embla) return;
    const sync = () => setSelected(embla.selectedScrollSnap());
    embla.on("select", sync);
    return () => { embla.off("select", sync); };
  }, [embla]);

  const label = (index: number) => (index === 0 ? name : `${name}, photo ${index + 1}`);

  return (
    <LightboxGroup className="relative" photos={photos.map((photo, index) => ({ src: photo.full, alt: label(index) }))}>
      <div className="tour-hotel-viewport" ref={viewport}>
        <div className="tour-hotel-track">
          {photos.map((photo, index) => (
            <button type="button" key={`${photo.thumb}-${index}`} className="tour-hotel-photo" data-lightbox={index}
              aria-label={`View ${label(index)} full screen`}>
              <Image src={photo.thumb} alt={label(index)} fill sizes="(min-width: 768px) 360px, 90vw" className="object-cover" />
            </button>
          ))}
        </div>
      </div>
      <span className="tour-hotel-expand" aria-hidden><Expand size={14} /></span>
      {photos.length > 1 && (
        <div className="tour-hotel-dots">
          {photos.map((_, index) => (
            <button key={index} type="button" aria-label={`Show photo ${index + 1}`} aria-current={index === selected}
              onClick={() => embla?.scrollTo(index)} />
          ))}
        </div>
      )}
    </LightboxGroup>
  );
}
