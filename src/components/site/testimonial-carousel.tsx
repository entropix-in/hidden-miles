"use client";

import { RichFieldText } from "@/components/site/page-content-blocks";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Rating } from "@/components/site/rating";
import type { Testimonial } from "@/data/site";
import { commaJoin } from "@/lib/text";
import { cn } from "@/lib/utils";

const avatarColours = ["bg-blue-600", "bg-gold-700", "bg-navy-500", "bg-danger"];

function initials(name: string) {
  return name
    .split(" ")
    .filter((word) => /[A-Za-z]/.test(word[0] ?? ""))
    .map((word) => word[0])
    .join("")
    .slice(0, 2);
}

export function TestimonialCarousel({
  testimonials,
}: {
  testimonials: Testimonial[];
}) {
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<"next" | "prev">("next");
  const [hasNavigated, setHasNavigated] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const total = testimonials.length;

  useEffect(() => {
    if (total <= 1 || hovered || focused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      setDirection("next");
      setHasNavigated(true);
      setIndex((current) => (current + 1) % total);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [total, hovered, focused, index]);

  if (!testimonials.length) return null;

  const active = testimonials[index % total];

  function goTo(next: number, step: "next" | "prev") {
    setDirection(step);
    setHasNavigated(true);
    setIndex(((next % total) + total) % total);
  }

  return (
    <figure
      className="flex flex-col gap-5 self-center rounded-[20px] bg-paper p-6 text-ink lg:p-8"
      aria-roledescription="carousel"
      aria-label="Guest reviews"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={(event) => {
        if ((event.target as HTMLElement).matches(":focus-visible")) setFocused(true);
      }}
      onBlurCapture={() => setFocused(false)}
    >
      <span className="type-display h-10 leading-none text-gold-400">“</span>

      <div aria-live="polite" aria-atomic="true">
        <div
          key={index}
          className={cn(
            hasNavigated &&
              (direction === "next"
                ? "testimonial-slide-next"
                : "testimonial-slide-prev"),
          )}
        >
          <blockquote className="text-[17px] leading-[1.5] font-medium text-ink">
            <RichFieldText editor={active.richFields?.quote} fallback={active.quote} />
          </blockquote>

          <div className="mt-5 flex items-center gap-3">
            <span
              className={cn(
                "grid h-11 w-11 place-items-center rounded-full text-sm font-semibold text-white",
                avatarColours[index % avatarColours.length],
              )}
              aria-hidden="true"
            >
              {initials(active.name)}
            </span>
            <span>
              <span className="block text-[15px] font-semibold text-ink">
                {active.name}
              </span>
              <span className="block text-sm font-medium text-stone-500">
                {commaJoin([active.tour, active.city])}
              </span>
            </span>
          </div>
        </div>

        <span className="sr-only">
          Review {index + 1} of {total}
        </span>
      </div>

      <div className="route-line" />

      <div className="flex items-center justify-between gap-4">
        <Rating score="4.9" count="12,400+" />

        {total > 1 ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => goTo(index - 1, "prev")}
              aria-label="Previous review"
              className="grid h-10 w-10 place-items-center rounded-full bg-sand-200 text-ink transition hover:bg-sand-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => goTo(index + 1, "next")}
              aria-label="Next review"
              className="grid h-10 w-10 place-items-center rounded-full bg-ink text-gold-400 transition hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        ) : null}
      </div>
    </figure>
  );
}
