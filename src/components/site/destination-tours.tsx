"use client";

import { useState } from "react";
import Link from "next/link";
import { SectionHeading } from "@/components/site/section-heading";
import { TourGridCard } from "@/components/site/tour-card";
import {
  TourTypeToggle,
  type TourTypeFilter,
} from "@/components/site/tour-type-toggle";
import type { Tour } from "@/data/tours";

export function DestinationTours({
  destinationName,
  destinationSlug,
  tours,
}: {
  destinationName: string;
  destinationSlug: string;
  tours: Tour[];
}) {
  const [tourType, setTourType] = useState<TourTypeFilter>("all");

  const hasGroup = tours.some((tour) => (tour.tourType ?? "group") === "group");
  const hasPrivate = tours.some((tour) => tour.tourType === "private");
  const filtered =
    tourType === "all"
      ? tours
      : tours.filter((tour) => (tour.tourType ?? "group") === tourType);
  const label = tourType === "group" ? "group tours" : "private tours";
  const allHref = `/tours?destination=${destinationSlug}${
    tourType === "all" ? "" : `&type=${tourType}`
  }`;

  return (
    <section className="bg-sand-100">
      <div className="container-page section-major">
        <SectionHeading
          number="02"
          label={`${filtered.length} ${filtered.length === 1 ? "departure" : "departures"}`}
          title={`${destinationName} tours`}
          right={
            hasGroup && hasPrivate ? (
              <TourTypeToggle value={tourType} onChange={setTourType} />
            ) : undefined
          }
        />
        <div className="mt-8 grid grid-flow-row-dense gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.slice(0, 3).map((tour, index) => (
            <TourGridCard key={tour.slug} tour={tour} priority={index === 0} />
          ))}
        </div>
        {filtered.length > 3 ? (
          <div className="mt-8 flex justify-center">
            <Link href={allHref} className="btn btn-outline">
              View all {filtered.length} {tourType === "all" ? "tours" : label}
              <span className="btn-dot">→</span>
            </Link>
          </div>
        ) : null}
      </div>
    </section>
  );
}
