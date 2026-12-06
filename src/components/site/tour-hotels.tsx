import Image from "next/image";
import { BedDouble, MapPin, Star } from "lucide-react";
import { hotelsInStayOrder, nightsLabel, type TourHotel } from "@/lib/tour-hotels";
import { imageUrl } from "@/lib/utils";

function HotelPhotos({ hotel }: { hotel: TourHotel }) {
  if (!hotel.photos.length) {
    return <div className="tour-hotel-photos grid place-items-center bg-sand-100 text-navy-500"><BedDouble className="h-8 w-8" aria-hidden /></div>;
  }
  return (
    <div className="relative">
    <div className="tour-hotel-photos" tabIndex={0} role="region" aria-label={`Photos of ${hotel.name}`}>
      {hotel.photos.map((photo, index) => (
        <div key={photo} className="tour-hotel-photo">
          <Image src={imageUrl(photo, 720)} alt={index === 0 ? hotel.name : `${hotel.name}, photo ${index + 1}`}
            fill sizes="(min-width: 768px) 360px, 90vw" className="object-cover" />
        </div>
      ))}
    </div>
    {hotel.photos.length > 1 && <span className="tour-hotel-count" aria-hidden>{hotel.photos.length} photos · swipe</span>}
    </div>
  );
}

/** "Where you'll stay": the package's hotels in the order the group reaches them. */
export function TourHotels({ hotels }: { hotels: TourHotel[] }) {
  return (
    <ol className="mt-6 grid gap-5 md:grid-cols-2">
      {hotelsInStayOrder(hotels).map((hotel) => (
        <li key={hotel.id} className="overflow-hidden rounded-[20px] border border-sand-300 bg-paper">
          <HotelPhotos hotel={hotel} />
          <div className="p-5">
            {!!hotel.nights.length && (
              <p className="text-xs font-semibold tracking-wide text-gold-700">{nightsLabel(hotel.nights)}</p>
            )}
            <h3 className="type-title mt-1 text-ink">
              {hotel.name}
              {hotel.orSimilar && <span className="ml-1.5 text-sm font-normal text-navy-500">or similar</span>}
            </h3>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-navy-700">
              {hotel.stars > 0 && (
                <span className="inline-flex items-center gap-0.5" aria-label={`${hotel.stars}-star hotel`}>
                  {Array.from({ length: hotel.stars }, (_, index) => (
                    <Star key={index} className="h-3.5 w-3.5 fill-gold-500 text-gold-500" aria-hidden />
                  ))}
                </span>
              )}
              {hotel.location && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" aria-hidden />{hotel.location}</span>}
            </p>
            {hotel.roomType && <p className="mt-2 text-sm font-medium text-ink">{hotel.roomType}</p>}
            {hotel.description && <p className="type-body mt-2 text-navy-700">{hotel.description}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
