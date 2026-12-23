import Image from "next/image";
import Link from "next/link";
import { UserRound, UsersRound } from "lucide-react";
import { SaveTourButton } from "@/components/site/save-tour-button";
import { Rating } from "@/components/site/rating";
import type { Tour } from "@/data/tours";
import { commaJoin } from "@/lib/text";
import { cn, formatINR, imageUrl } from "@/lib/utils";

function badgeClass(badge?: string) {
  const value = badge?.toLowerCase() ?? "";
  if (value.includes("filling")) return "badge-danger";
  return "badge-gold";
}

export function TourCard({
  tour,
  priority = false,
  className,
  compact = false,
  wide = false,
}: {
  tour: Tour;
  priority?: boolean;
  className?: string;
  compact?: boolean;
  wide?: boolean;
}) {
  return <TourCardContent tour={tour} priority={priority} className={className} compact={compact} wide={wide} />;
}

/** A card in a multi-column grid. Featured packages can take two columns or the whole row. */
export function TourGridCard({ tour, priority }: { tour: Tour; priority?: boolean }) {
  const width = tour.featured ? tour.featuredWidth : "normal";
  if (width === "full") {
    return <div className="col-span-full"><TourListCard tour={tour} priority={priority} /></div>;
  }
  if (width === "two") return <TourCard tour={tour} priority={priority} wide className="md:col-span-2" />;
  return <TourCard tour={tour} priority={priority} />;
}

function TourCardContent({
  tour,
  priority,
  className,
  compact,
  wide,
}: {
  tour: Tour;
  priority: boolean;
  className?: string;
  compact: boolean;
  wide: boolean;
}) {
  const route = commaJoin([tour.destinationName, tour.region]);
  const isPrivate = tour.tourType === "private";

  return (
    <article
      className={cn(
        "card-lift group flex h-full flex-col rounded-[20px] border border-sand-300 bg-paper p-2 shadow-[0_12px_32px_-24px_rgba(11,39,53,0.4)]",
        className,
      )}
    >
      <div className="relative">
      <Link
        href={`/tours/${tour.slug}`}
        aria-label={`View ${tour.title}`}
        className={cn(
          "relative block overflow-hidden rounded-[20px] bg-ink",
          compact ? "aspect-[4/3]" : "aspect-[376/240]",
          // Twice as wide, same height, so the row stays level.
          wide && "md:aspect-[776/240]",
        )}
      >
        <Image
          src={imageUrl(tour.image, 1000)}
          alt={tour.title}
          fill
          priority={priority}
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          className="object-cover transition duration-700 group-hover:scale-[1.04]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/5 to-ink/20" />

        <div className="absolute left-4 top-4 flex flex-col items-start gap-1.5">
          {tour.badge ? (
            <span className={cn("badge", badgeClass(tour.badge))}>
              {tour.badge}
            </span>
          ) : null}
        </div>

      </Link>
        <SaveTourButton slug={tour.slug} title={tour.title} className="absolute right-4 top-4" />
      </div>

      <div className="flex flex-1 flex-col gap-4 px-4 pb-4 pt-5">
        <div className="flex flex-wrap items-center gap-3 text-[13px] font-semibold text-stone-500">
          <span>
            {tour.days}D / {tour.nights}N
          </span>
          <Rating score={tour.rating.toFixed(1)} count={tour.reviews} />
          <TourTypeLabel isPrivate={isPrivate} />
        </div>

        <div>
          <h3 className="type-h4 text-ink">
            <Link
              href={`/tours/${tour.slug}`}
              className="transition hover:text-stone-600"
            >
              {tour.title}
            </Link>
          </h3>
          <p className="type-small mt-1.5 text-stone-500">{route}</p>
        </div>

        <div className="route-line mt-auto" />

        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="flex items-baseline gap-1.5">
              <span className="type-price text-ink">{formatINR(tour.price)}</span>
              <span className="text-[13px] font-medium text-stone-500">
                / person
              </span>
            </p>
          </div>
          <Link
            href={`/tours/${tour.slug}`}
            className="btn btn-ink btn-sm"
            aria-label={`Book ${tour.title}`}
          >
            View
            <span className="btn-dot">→</span>
          </Link>
        </div>
      </div>
    </article>
  );
}

export function TourListCard({
  tour,
  priority = false,
}: {
  tour: Tour;
  priority?: boolean;
}) {
  const route = commaJoin([tour.destinationName, tour.region]);
  const isPrivate = tour.tourType === "private";

  return (
    <article className="card-lift group @container overflow-hidden rounded-[20px] border border-sand-300 bg-paper">
      <div className="flex flex-col p-2 sm:flex-row">
      <div className="relative w-full shrink-0 sm:w-[280px] @3xl:w-[44%]">
      <Link
        href={`/tours/${tour.slug}`}
        aria-label={`View ${tour.title}`}
        className="relative block aspect-[280/200] w-full overflow-hidden rounded-[20px] bg-ink @3xl:aspect-[16/10]"
      >
        <Image
          src={imageUrl(tour.image, 800)}
          alt={tour.title}
          fill
          priority={priority}
          sizes="(max-width: 640px) 100vw, (min-width: 1024px) 560px, 280px"
          className="object-cover transition duration-700 group-hover:scale-[1.04]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/60 via-transparent to-ink/10" />
        <div className="absolute left-4 top-4 flex flex-col items-start gap-1.5">
          {tour.badge ? (
            <span className={cn("badge", badgeClass(tour.badge))}>
              {tour.badge}
            </span>
          ) : null}
        </div>
      </Link>
        {/* Same save control as the grid card, so both card types match. */}
        <SaveTourButton slug={tour.slug} title={tour.title} className="absolute right-4 top-4" />
      </div>

      <div className="flex flex-1 flex-col gap-3 px-4 pb-4 pt-5 sm:p-5">
        <div className="flex flex-wrap items-center gap-3 text-[13px] font-semibold text-stone-500">
          <span>
            {tour.days}D / {tour.nights}N
          </span>
          <Rating score={tour.rating.toFixed(1)} count={tour.reviews} />
          <TourTypeLabel isPrivate={isPrivate} />
        </div>
        <div>
          <h3 className="type-h4 text-ink">
            <Link href={`/tours/${tour.slug}`} className="transition hover:text-stone-600">
              {tour.title}
            </Link>
          </h3>
          <p className="type-small mt-1 text-stone-500">{route}</p>
          {tour.summary ? (
            <p className="type-body mt-3 hidden max-w-[60ch] text-stone-600 @3xl:line-clamp-2">
              {tour.summary}
            </p>
          ) : null}
        </div>
        <div className="mt-auto flex flex-wrap items-end justify-between gap-3 border-t border-dashed border-sand-300 pt-3">
          <div>
            <p className="flex items-baseline gap-1.5">
              <span className="type-price text-ink">{formatINR(tour.price)}</span>
              <span className="text-[13px] font-medium text-stone-500">/ person</span>
            </p>
          </div>
          <Link
            href={`/tours/${tour.slug}`}
            className="btn btn-ink btn-sm"
            aria-label={`Book ${tour.title}`}
          >
            View
            <span className="btn-dot">→</span>
          </Link>
        </div>
      </div>
      </div>
    </article>
  );
}

function TourTypeLabel({ isPrivate }: { isPrivate: boolean }) {
  const Icon = isPrivate ? UserRound : UsersRound;
  return (
    <span className="ml-auto inline-flex items-center gap-1.5 text-stone-600">
      <Icon className="h-4 w-4" aria-hidden />
      {isPrivate ? "Private" : "Group"}
      <span className="sr-only"> tour</span>
    </span>
  );
}
