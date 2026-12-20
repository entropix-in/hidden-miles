"use client";

import Image from "next/image";
import { PreviewCard } from "@base-ui/react/preview-card";
import { BedDouble, MapPin, Star } from "lucide-react";
import { nightsLabel, type TourHotel } from "@/lib/tour-hotels";
import { imageUrl } from "@/lib/utils";

function Stars({ count }: { count: number }) {
  if (!count) return null;
  return (
    <span className="inline-flex gap-0.5 text-gold-600" aria-label={`${count}-star`}>
      {Array.from({ length: count }, (_, index) => <Star key={index} className="h-3 w-3 fill-current" aria-hidden />)}
    </span>
  );
}

/** Up to three photos fanned like a small deck. They spread a little on hover. */
function PhotoStack({ hotel }: { hotel: TourHotel }) {
  const photos = hotel.photos.slice(0, 3);
  if (!photos.length) {
    return <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-sand-100 text-gold-700"><BedDouble className="h-5 w-5" aria-hidden /></span>;
  }
  return (
    <span className="day-stay-stack" data-count={photos.length} aria-hidden>
      {photos.map((photo) => (
        <span key={photo}><Image src={imageUrl(photo, 160)} alt="" fill sizes="56px" className="object-cover" /></span>
      ))}
    </span>
  );
}

/** The night's hotel under an itinerary day: a compact row that previews the hotel on hover. */
export function DayStay({ hotel }: { hotel: TourHotel }) {
  return (
    <PreviewCard.Root>
      <PreviewCard.Trigger href="#stays" delay={150} className="day-stay group">
        <PhotoStack hotel={hotel} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-ink decoration-gold-400 underline-offset-4 group-hover:underline">
            {hotel.name}{hotel.orSimilar && <span className="font-normal text-stone-500"> or similar</span>}
          </span>
          <span className="mt-0.5 flex items-center gap-2 text-xs text-stone-500">
            <Stars count={hotel.stars} />
            {hotel.location && <span className="truncate">{hotel.location}</span>}
          </span>
        </span>
      </PreviewCard.Trigger>
      <PreviewCard.Portal>
        <PreviewCard.Positioner side="right" align="center" sideOffset={12} collisionPadding={16} className="z-40">
          <PreviewCard.Popup className="day-stay-card">
            {hotel.photos[0] && (
              <div className="relative aspect-[16/10] bg-sand-100">
                <Image src={imageUrl(hotel.photos[0], 640)} alt={hotel.name} fill sizes="320px" className="object-cover" />
                {hotel.photos.length > 1 && (
                  <span className="absolute right-2 bottom-2 rounded-full bg-ink/70 px-2 py-0.5 text-[11px] font-medium text-white">
                    +{hotel.photos.length - 1} photos
                  </span>
                )}
              </div>
            )}
            <div className="p-4">
              {!!hotel.nights.length && <p className="text-[11px] font-semibold tracking-wide text-gold-700">{nightsLabel(hotel.nights)}</p>}
              <p className="mt-0.5 font-semibold text-ink">{hotel.name}</p>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-600">
                <Stars count={hotel.stars} />
                {hotel.location && <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" aria-hidden />{hotel.location}</span>}
              </p>
              {hotel.roomType && <p className="mt-2 text-xs font-medium text-ink">{hotel.roomType}</p>}
              {hotel.description && <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-stone-600">{hotel.description}</p>}
              <p className="mt-3 text-xs font-semibold text-ink">See all stays →</p>
            </div>
          </PreviewCard.Popup>
        </PreviewCard.Positioner>
      </PreviewCard.Portal>
    </PreviewCard.Root>
  );
}
