"use client";

import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Star } from "lucide-react";
import { Rating } from "@/components/site/rating";
import { ReviewAvatar } from "@/components/site/review-author";
import { ReviewMedia } from "@/components/site/review-media";
import { ReviewQuote } from "@/components/site/review-quote";
import type { Testimonial } from "@/data/site";
import { commaJoin } from "@/lib/text";
import { cn } from "@/lib/utils";
import { useDeckMotion } from "./use-deck-motion";

const avatarColours = ["bg-blue-600", "bg-gold-700", "bg-navy-500", "bg-danger"];

export function TestimonialCarousel({
  testimonials,
}: {
  testimonials: Testimonial[];
}) {
  const [{ index, direction }, setState] = useState<{ index: number; direction: "next" | "prev" | null }>({
    index: 0,
    direction: null,
  });
  const deck = useRef<HTMLDivElement>(null);
  const capture = useDeckMotion(deck, index);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  // Someone going through a card's photos keeps it until they move the deck.
  const [held, setHeld] = useState(false);
  const dragStart = useRef<number | null>(null);
  const total = testimonials.length;

  if (!total) return null;

  const current = index % total;

  // Next throws the front card off the deck; previous brings one back.
  function step(by: 1 | -1) {
    setHeld(false);
    capture();
    setState((state) => ({ index: (state.index + by + total) % total, direction: by === 1 ? "next" : "prev" }));
  }

  return (
    <div
      ref={deck}
      data-direction={direction ?? undefined}
      className="review-deck relative isolate grid self-center pb-8"
      role="group"
      aria-roledescription="carousel"
      aria-label="Guest reviews"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={(event) => {
        if ((event.target as HTMLElement).matches(":focus-visible")) setFocused(true);
      }}
      onBlurCapture={() => setFocused(false)}
    >
      {testimonials.map((review, i) => {
        const depth = (i - current + total) % total;
        const front = depth === 0;
        return (
          <figure
            key={i}
            data-depth={Math.min(depth, 3)}
            data-move={front && direction === "prev" ? "in" : undefined}
            inert={!front}
            aria-label={`Review ${i + 1} of ${total}`}
            className={cn(
              "review-card relative flex touch-pan-y flex-col overflow-hidden rounded-[24px] p-6 pb-28 text-ink [grid-area:1/1] lg:p-8 lg:pb-28",
              total > 1 && "cursor-grab active:cursor-grabbing",
            )}
            onDragStart={(event) => event.preventDefault()}
            onPointerDown={(event) => {
              const onPhotos = Boolean((event.target as Element).closest("[data-noswipe]"));
              if (onPhotos) setHeld(true);
              dragStart.current = onPhotos ? null : event.clientX;
            }}
            onPointerUp={(event) => {
              const distance = event.clientX - (dragStart.current ?? event.clientX);
              dragStart.current = null;
              if (total > 1 && Math.abs(distance) > 50) step(distance < 0 ? 1 : -1);
            }}
          >
            <span aria-hidden="true" className="review-mark type-display">
              ”
            </span>

            <span className="review-rise flex gap-1" aria-hidden="true">
              {Array.from({ length: 5 }, (_, star) => (
                <Star key={star} className="h-4 w-4 fill-gold-400 text-gold-400" />
              ))}
            </span>

            <ReviewQuote review={review} colour={avatarColours[i % avatarColours.length]} />

            <div className="review-rise">
              <ReviewMedia review={review} />
            </div>

            <figcaption className="review-rise mt-auto flex items-center gap-3 pt-6">
              <span className="rounded-full p-[3px] ring-2 ring-gold-400">
                <ReviewAvatar review={review} colour={avatarColours[i % avatarColours.length]} />
              </span>
              <span>
                <span className="block text-[15px] font-semibold text-ink">{review.name}</span>
                <span className="block text-sm font-medium text-stone-500">
                  {commaJoin([review.tour, review.city])}
                </span>
              </span>
            </figcaption>
          </figure>
        );
      })}

      {/* Stays put while the cards move beneath it. */}
      <div className="pointer-events-none z-30 self-end px-6 pb-6 [grid-area:1/1] lg:px-8 lg:pb-7">
        <div className="h-[3px] overflow-hidden rounded-full bg-sand-200">
          {total > 1 ? (
            <span
              key={current}
              className="review-timer block h-full rounded-full bg-gold-400"
              style={{ animationPlayState: hovered || focused || held ? "paused" : "running" }}
              onAnimationEnd={() => step(1)}
            />
          ) : null}
        </div>
        <div className="mt-4 flex h-11 items-center justify-between gap-4 text-ink">
          <Rating score="4.9" count="12,400+" />

          {total > 1 ? (
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => step(-1)}
                aria-label="Previous review"
                className="group grid h-11 w-11 place-items-center rounded-full border border-sand-300 text-ink transition hover:bg-sand-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:scale-90"
              >
                <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
              </button>
              <button
                type="button"
                onClick={() => step(1)}
                aria-label="Next review"
                className="group grid h-11 w-11 place-items-center rounded-full bg-ink text-gold-400 transition hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:scale-90"
              >
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
