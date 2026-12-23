"use client";

import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getImageProps } from "next/image";
import Link from "next/link";
import { Fragment, useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ACCENT_FORMAT } from "@/lib/page-blocks";
import { cn, imageUrl } from "@/lib/utils";

type SlideLink = { label: string; href: string } | null;
export type HeroSlide = { image: string; /** Shown on phones instead of `image`. */ mobileImage?: string; title: unknown; text: ReactNode; link: SlideLink; secondary: SlideLink };

/** How long a slide rests, and how long its copy takes to leave before the image moves. */
const DWELL_MS = 8000;
const EXIT_MS = 600;

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Position of a line in the reveal sequence. */
const step = (value: number) => ({ "--step": value }) as CSSProperties;

type HeadingNode = { type?: string; text?: string; format?: number; children?: HeadingNode[] };
type Word = { line: number; parts: Array<{ text: string; accent: boolean }> };

/** Splits a headline into words for the reveal, keeping line breaks and accent marks. */
function headlineWords(value: unknown): Word[] {
  const words: Word[] = [];
  let line = 0;
  let open: Word | null = null;
  const walk = (node: HeadingNode) => {
    if (node.type === "linebreak") {
      line += 1;
      open = null;
    } else if (typeof node.text === "string") {
      const accent = Boolean((node.format ?? 0) & ACCENT_FORMAT);
      for (const text of node.text.split(/(\s+)/)) {
        if (!text) continue;
        if (!text.trim()) open = null;
        else {
          if (!open) words.push((open = { line, parts: [] }));
          open.parts.push({ text, accent });
        }
      }
    } else node.children?.forEach(walk);
  };
  (value as { root?: HeadingNode } | null)?.root?.children?.forEach((paragraph) => {
    walk(paragraph);
    line += 1;
    open = null;
  });
  return words;
}

function SlidePhoto({ slide, first }: { slide: HeroSlide; first: boolean }) {
  const common = { alt: "", fill: true, sizes: "100vw", ...(first ? { loading: "eager" as const, fetchPriority: "high" as const } : {}) };
  const { props: desktop } = getImageProps({ ...common, src: imageUrl(slide.image, 2000), className: "hero-slide-image object-cover" });
  const mobile = slide.mobileImage ? getImageProps({ ...common, src: imageUrl(slide.mobileImage, 1000) }).props : null;
  return (
    <picture>
      {mobile ? <source media="(max-width: 767px)" srcSet={mobile.srcSet ?? mobile.src} sizes="100vw" /> : null}
      <img {...desktop} alt="" />
    </picture>
  );
}

/**
 * Edge-to-edge banner slider that opens a page. Each change runs in order: the copy
 * leaves, the next image slides in, then its copy is revealed.
 */
export function HeroSlider({ slides, autoplay, heading }: { slides: HeroSlide[]; autoplay: boolean; heading: boolean }) {
  const [viewport, embla] = useEmblaCarousel({ loop: true, duration: 60 });
  const [selected, setSelected] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const [paused, setPaused] = useState(false);
  const exit = useRef(0);

  const go = useCallback((index: number) => {
    if (!embla) return;
    window.clearTimeout(exit.current);
    const still = reducedMotion();
    const stay = index === embla.selectedScrollSnap();
    setLeaving(!stay && !still);
    if (stay) return;
    if (still) return embla.scrollTo(index, true);
    exit.current = window.setTimeout(() => {
      setLeaving(false);
      embla.scrollTo(index);
    }, EXIT_MS);
  }, [embla]);

  useEffect(() => () => window.clearTimeout(exit.current), []);

  // Waits from the latest slide change; never runs for people who prefer reduced motion.
  useEffect(() => {
    if (!autoplay || paused || slides.length < 2 || reducedMotion()) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) go((selected + 1) % slides.length);
    }, DWELL_MS);
    return () => window.clearInterval(timer);
  }, [autoplay, paused, selected, slides.length, go]);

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
    <section className="on-ink relative bg-ink" aria-roledescription="carousel" aria-label="Highlights"
      onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <div ref={viewport} className="overflow-hidden">
        <div className="flex touch-pan-y">
          {slides.map((slide, index) => {
            const Title = heading && index === 0 ? "h1" : "h2";
            const words = headlineWords(slide.title);
            const after = Math.min(words.length, 8);
            return (
              <div key={index} data-state={index === selected && !leaving ? "in" : "out"} className="hero-slide relative overflow-hidden h-[clamp(440px,70svh,640px)] min-w-0 flex-[0_0_100%]" inert={index !== selected}
                role="group" aria-roledescription="slide" aria-label={`${index + 1} of ${slides.length}`}>
                <SlidePhoto slide={slide} first={index === 0} />
                <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/30 to-ink/10" />
                {/* Darkens the side the copy sits on, so it stays readable over bright photos. */}
                <div className="absolute inset-0 bg-ink/45 md:bg-transparent md:bg-gradient-to-r md:from-ink/80 md:via-ink/50 md:via-45% md:to-transparent md:to-80%" />
                <div className="container-page relative flex h-full flex-col justify-end pb-20 md:pb-24">
                  {words.length ? (
                    <Title className="type-hero max-w-3xl text-paper">
                      {words.map((word, at) => (
                        <Fragment key={at}>
                          {at && word.line !== words[at - 1].line ? <br /> : null}
                          <span className="hero-word">
                            <span style={step(at)}>
                              {word.parts.map((part, index) => part.accent
                                ? <span key={index} className="accent-line">{part.text}</span>
                                : <Fragment key={index}>{part.text}</Fragment>)}
                            </span>
                          </span>{" "}
                        </Fragment>
                      ))}
                    </Title>
                  ) : null}
                  {slide.text ? <div className="hero-line type-lead mt-4 max-w-xl text-paper/90" style={step(after)}>{slide.text}</div> : null}
                  {slide.link || slide.secondary ? (
                    <div className="hero-line mt-7 flex flex-wrap items-center gap-3" style={step(after + 2)}>
                      {slide.link ? (
                        <Link href={slide.link.href} className="btn btn-primary btn-lg">
                          {slide.link.label}<span className="btn-dot">→</span>
                        </Link>
                      ) : null}
                      {slide.secondary ? (
                        <Link href={slide.secondary.href} className="btn btn-ghost btn-lg">{slide.secondary.label}</Link>
                      ) : null}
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
                onClick={() => go(index)}
                className={cn("h-2 rounded-full transition-all", index === selected ? "w-7 bg-gold-400" : "w-2 bg-paper/60")} />
            ))}
          </div>
          <div className="pointer-events-auto hidden gap-2 md:flex">
            <button type="button" aria-label="Previous slide" onClick={() => go((selected - 1 + slides.length) % slides.length)}
              className="grid h-11 w-11 place-items-center rounded-full border border-paper/40 text-paper hover:bg-paper/15">
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button type="button" aria-label="Next slide" onClick={() => go((selected + 1) % slides.length)}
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
