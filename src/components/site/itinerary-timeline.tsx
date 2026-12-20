import { Minus, Plus } from "lucide-react";
import { DayStay } from "./day-stay";
import { hotelForNight, type TourHotel } from "@/lib/tour-hotels";
import type { ItineraryDay } from "@/data/tours";
import { getItineraryBadges } from "@/lib/itinerary";
import { iconForBadge } from "@/lib/badge-icons";
import Image from "next/image";
import { Clock, MapPin } from "lucide-react";
import { PageContentBlocks } from "./page-content-blocks";
import { GalleryCarousel } from "./gallery-carousel";
import { dayPhotos, filledSlots } from "@/lib/itinerary-day";
import { cn, imageUrl } from "@/lib/utils";
import { normalizeDots } from "@/lib/text";

export function ItineraryTimeline({ days, hotels = [] }: { days: ItineraryDay[]; hotels?: TourHotel[] }) {
  return (
    <ol className="mt-6">
      {days.map((day, index) => {
        const badges = getItineraryBadges(day);
        const last = index === days.length - 1;
        const stay = hotelForNight(hotels, day.day);

        return (
          <li
            key={day.day}
            className="grid grid-cols-[40px_1fr] gap-4 sm:gap-5"
          >
            <div className="flex flex-col items-center">
              <span
                className={cn(
                  "grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-semibold",
                  index === 0
                    ? "bg-ink text-gold-400"
                    : "border-[1.5px] border-sand-300 bg-paper text-stone-600",
                )}
              >
                {String(day.day).padStart(2, "0")}
              </span>
              {!last ? (
                <span className="my-1 min-h-8 w-0 flex-1 border-l-[1.5px] border-dashed border-sand-300" />
              ) : null}
            </div>

            <details
              open={index === 0}
              className="accordion group min-w-0 pb-6 [&::-webkit-details-marker]:hidden"
            >
              <summary className="flex cursor-pointer list-none items-start justify-between gap-4">
                <span className="type-title mt-1 block text-ink">
                  {normalizeDots(day.title)}
                </span>
                <span className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-sand-100 text-ink transition group-open:bg-ink group-open:text-gold-400">
                  <Plus className="h-4 w-4 group-open:hidden" />
                      <Minus className="hidden h-4 w-4 group-open:block" />
                </span>
              </summary>

              <div className="pt-4">
                <DayBody day={day} />
                {stay && <DayStay hotel={stay} />}
                {badges.length ? (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {badges.map((badge) => {
                      const Icon = iconForBadge(badge);
                      return (
                        <span
                          key={`${badge.kind}-${badge.label}`}
                          className="inline-flex items-center gap-1.5 rounded-full border border-sand-300 bg-paper px-3 py-1 text-xs font-semibold text-stone-600"
                        >
                          {Icon && <Icon className="h-3.5 w-3.5 shrink-0 text-gold-700" aria-hidden />}
                          {badge.label}
                        </span>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            </details>
          </li>
        );
      })}
    </ol>
  );
}

/** The day's story, in the same structure as the itinerary PDF. */
function DayBody({ day }: { day: ItineraryDay }) {
  const slots = filledSlots(day);
  const glance = day.layout === "glance";
  const photos = dayPhotos(day);
  const legacyText = !slots.length && !glance && day.contentBlocks?.some((block) => block.type === "text");

  return (
    <div className="grid gap-5">
      {glance && day.timeLine ? (
        <p className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
          <Clock className="h-4 w-4 text-gold-700" aria-hidden /> {day.timeLine}
        </p>
      ) : null}
      {legacyText ? (
        <PageContentBlocks blocks={day.contentBlocks?.filter((block) => block.type === "text")} />
      ) : day.description ? (
        <p className="type-body leading-[1.8] text-navy-950">{day.description}</p>
      ) : null}
      {slots.length ? (
        <dl className="grid gap-4">
          {slots.map((slot) => (
            <div key={slot.label} className="grid gap-1 sm:grid-cols-[96px_1fr] sm:gap-5">
              <dt className="type-label pt-0.5 text-gold-700">{slot.label}</dt>
              <dd className="type-body leading-[1.8] text-navy-950">{slot.text}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {glance && day.bullets?.length ? (
        <ul className="grid list-disc gap-2.5 pl-5 type-body leading-[1.8] text-navy-950 marker:text-gold-600">
          {day.bullets.map((bullet, index) => <li key={index}>{bullet}</li>)}
        </ul>
      ) : null}
      {glance && day.stat?.value ? (
        <p className="flex w-fit items-baseline gap-2 rounded-[14px] bg-sand-100 px-4 py-2.5">
          <span className="text-lg font-semibold text-ink">{day.stat.value}</span>
          {day.stat.label ? <span className="text-sm text-navy-950">{day.stat.label}</span> : null}
        </p>
      ) : null}
      {photos.length > 2 ? (
        <GalleryCarousel columns={2} photos={photos.map((photo, index) => ({ url: photo, alt: `${day.title}, photo ${index + 1}` }))} />
      ) : photos.length ? (
        <div className={cn("grid gap-3", photos.length > 1 ? "sm:grid-cols-2" : "sm:max-w-[60%]")}>
          {photos.map((photo, index) => (
            <span key={photo} className="relative block aspect-[4/3] overflow-hidden rounded-[16px] bg-sand-100">
              <Image src={imageUrl(photo, 900)} alt={`${day.title}, photo ${index + 1}`} fill
                sizes="(min-width: 1024px) 360px, 90vw" className="object-cover" />
            </span>
          ))}
        </div>
      ) : null}
      {day.sightseeing?.length ? (
        <div>
          <ul className="flex flex-wrap gap-2" aria-label="Sightseeing">
            {day.sightseeing.map((place) => (
              <li key={place} className="inline-flex items-center gap-1.5 rounded-full bg-sand-100 px-3 py-1 text-xs font-semibold text-ink">
                <MapPin className="h-3.5 w-3.5 text-gold-700" aria-hidden /> {place}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
