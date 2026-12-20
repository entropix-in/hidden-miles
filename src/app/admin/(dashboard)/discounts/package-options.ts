import type { DiscountDepartureOption, DiscountPackageOption } from "@/components/admin/admin-discount-form";
import { calendarToday } from "@/lib/departure-dates";
import type { AdminTour, TourDeparture } from "@/lib/types";

export function discountPackageOptions(tours: AdminTour[]): DiscountPackageOption[] {
  return tours
    .filter((tour) => !tour.deletedAt)
    .map((tour) => ({ id: tour._id, title: tour.title, destinationName: tour.destinationName, image: tour.image, price: tour.price }))
    .sort((a, b) => a.title.localeCompare(b.title));
}

/** Upcoming departures (plus any the discount already uses), grouped later by package in the form. */
export function discountDepartureOptions(tours: AdminTour[], departures: TourDeparture[], keep: string[] = []): DiscountDepartureOption[] {
  const today = calendarToday();
  const bySlug = new Map(tours.filter((tour) => !tour.deletedAt).map((tour) => [tour.slug, tour]));
  return departures
    .filter((departure) => departure.startDate >= today || keep.includes(departure._id))
    .flatMap((departure) => {
      const tour = bySlug.get(departure.tourSlug);
      return tour ? [{ id: departure._id, tourId: tour._id, tourTitle: tour.title, startDate: departure.startDate }] : [];
    })
    .sort((a, b) => a.tourTitle.localeCompare(b.tourTitle) || a.startDate.localeCompare(b.startDate));
}
