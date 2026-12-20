"use client";

import Link from "next/link";
import { Heart } from "lucide-react";
import { TourCard } from "@/components/site/tour-card";
import { useSavedTours } from "@/components/site/save-tour-button";
import type { Tour } from "@/data/tours";

/**
 * Starts from the server's list, then follows the live store so a tour
 * unsaved here (or a guest list merged on sign-in) shows straight away.
 */
export function SavedToursSection({ tours, initialSlugs }: { tours: Tour[]; initialSlugs: string[] }) {
  const { slugs, ready } = useSavedTours();
  const order = ready ? [...slugs] : initialSlugs;
  const bySlug = new Map(tours.map((tour) => [tour.slug, tour]));
  const saved = order.map((slug) => bySlug.get(slug)).filter((tour): tour is Tour => Boolean(tour));

  return (
    <section aria-labelledby="saved-tours" className="mt-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="saved-tours" className="type-h3 text-ink">
          Saved tours
        </h2>
        <span className="text-[13px] font-semibold text-stone-500">
          {saved.length} {saved.length === 1 ? "tour" : "tours"}
        </span>
      </div>

      {saved.length === 0 ? (
        <div className="mt-4 rounded-[20px] border border-dashed border-sand-300 bg-paper px-6 py-10 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-sand-100 text-ink">
            <Heart className="h-6 w-6" />
          </span>
          <h3 className="type-h4 mt-4 text-ink">Nothing saved yet</h3>
          <p className="type-small mx-auto mt-2 max-w-md text-stone-500">
            Tap the heart on any tour to keep it here for later.
          </p>
          <Link href="/tours" className="btn btn-primary mt-6">
            Browse tours
            <span className="btn-dot">→</span>
          </Link>
        </div>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {saved.map((tour) => (
            <TourCard key={tour.slug} tour={tour} compact />
          ))}
        </div>
      )}
    </section>
  );
}
