"use client";

import useEmblaCarousel from "embla-carousel-react";
import { Play } from "lucide-react";
import { LightboxGroup } from "@/components/site/lightbox";
import type { Testimonial } from "@/data/site";

/**
 * Photos and videos the guest attached to their review: a swipeable strip whose
 * photos open in the full-screen viewer. Videos open where they are hosted.
 */
export function ReviewMedia({ review }: { review: Testimonial }) {
  const [viewport] = useEmblaCarousel({ dragFree: true, containScroll: "trimSnaps" });
  const media = review.media ?? [];
  if (!media.length) return null;

  const photos = media.filter((item) => !item.video);
  const thumb = "relative block h-[72px] w-[72px] overflow-hidden rounded-[10px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink";

  return (
    // data-noswipe: swipes here, and in the viewer, must not turn a review card.
    <LightboxGroup data-noswipe className="mt-4"
      photos={photos.map((item, index) => ({ src: item.url, alt: `Photo ${index + 1} from ${review.name}` }))}>
      <div ref={viewport} className="overflow-hidden">
        <div className="flex touch-pan-y">
          {media.map((item, index) => (
            <div key={item.url} className="shrink-0 pr-2">
              {item.video ? (
                <a href={item.video} target="_blank" rel="noopener noreferrer" className={thumb}
                  aria-label={`Video from ${review.name}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.url} alt="" draggable={false} referrerPolicy="no-referrer" loading="lazy" className="h-full w-full object-cover" />
                  <Play className="absolute inset-0 m-auto h-5 w-5 fill-white text-white drop-shadow" aria-hidden />
                </a>
              ) : (
                <button type="button" data-lightbox={photos.indexOf(item)} className={`${thumb} cursor-zoom-in`}
                  aria-label={`View photo ${index + 1} from ${review.name} full screen`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.url} alt="" draggable={false} referrerPolicy="no-referrer" loading="lazy" className="h-full w-full object-cover" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </LightboxGroup>
  );
}
