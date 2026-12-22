"use client";

import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAutoplay } from "./lightbox";
import { cn, imageUrl } from "@/lib/utils";

export type HeroSlide = { image: string; title: string; text: string; link: { label: string; href: string } | null };

/** Edge-to-edge banner slider that opens a page. */
export function HeroSlider({ slides, autoplay, heading }: { slides: HeroSlide[]; autoplay: boolean; heading: boolean }) {
  const [viewport, embla] = useEmblaCarousel({ loop: true });
  const [selected, setSelected] = useState(0);
  useAutoplay(autoplay ? embla : undefined, 5500);

  useEffect(() => {
    if (!embla) return;
    const sync = () => setSelected(embla.selectedScrollSnap());
    embla.on("select", sync).on("reInit", sync);
    sync();
    return () => {
      embla.off("select", sync).off("reInit", sync);
    };
  }, [embla]);

  const many = slides.length > 1;
  return (
    <section className="on-ink relative bg-ink" aria-roledescription="carousel" aria-label="Highlights" data-autoplay-scope>
      <div ref={viewport} className="overflow-hidden">
        <div className="flex touch-pan-y">
          {slides.map((slide, index) => {
            const Title = heading && index === 0 ? "h1" : "h2";
            return (
              <div key={index} className="relative h-[clamp(440px,70svh,640px)] min-w-0 flex-[0_0_100%]" inert={index !== selected}
                role="group" aria-roledescription="slide" aria-label={`${index + 1} of ${slides.length}`}>
                <Image src={imageUrl(slide.image, 2000)} alt="" fill priority={index === 0} sizes="100vw" className="object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/35 to-ink/10" />
                <div className="container-page relative flex h-full flex-col justify-end pb-20 md:pb-24">
                  {slide.title ? <Title className="type-hero max-w-3xl text-paper">{slide.title}</Title> : null}
                  {slide.text ? <p className="type-lead mt-4 max-w-xl text-paper/90">{slide.text}</p> : null}
                  {slide.link ? (
                    <div className="mt-7">
                      <Link href={slide.link.href} className="btn btn-primary btn-lg">
                        {slide.link.label}<span className="btn-dot">→</span>
                      </Link>
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {many ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-6">
          <div className="container-page flex items-center justify-between">
          <div className="pointer-events-auto flex gap-2">
            {slides.map((_, index) => (
              <button key={index} type="button" aria-label={`Show slide ${index + 1}`} aria-current={index === selected}
                onClick={() => embla?.scrollTo(index)}
                className={cn("h-2 rounded-full transition-all", index === selected ? "w-7 bg-gold-400" : "w-2 bg-paper/60")} />
            ))}
          </div>
          <div className="pointer-events-auto hidden gap-2 md:flex">
            <button type="button" aria-label="Previous slide" onClick={() => embla?.scrollPrev()}
              className="grid h-11 w-11 place-items-center rounded-full border border-paper/40 text-paper hover:bg-paper/15">
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button type="button" aria-label="Next slide" onClick={() => embla?.scrollNext()}
              className="grid h-11 w-11 place-items-center rounded-full border border-paper/40 text-paper hover:bg-paper/15">
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
