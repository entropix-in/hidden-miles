import { calendarToday } from "@/lib/departure-dates";
import type { AdminTour, TourBooking, TourDeparture } from "@/lib/types";

export type TourActivity = { confirmed: number; pending: number; dates: string[] };

/**
 * Booking counts and upcoming dates per tour slug. Group tours leave on their
 * scheduled departures, private tours on their confirmed bookings.
 */
export function tourActivity(tours: AdminTour[], bookings: TourBooking[], departures: TourDeparture[]) {
  const today = calendarToday();
  const privateSlugs = new Set(tours.filter((tour) => tour.tourType === "private").map((tour) => tour.slug));
  const activity = new Map<string, TourActivity>();
  const entry = (slug: string) => {
    let found = activity.get(slug);
    if (!found) activity.set(slug, found = { confirmed: 0, pending: 0, dates: [] });
    return found;
  };
  const addDate = (slug: string, date?: string) => {
    if (date && date >= today) entry(slug).dates.push(date);
  };

  for (const departure of departures) {
    if (!privateSlugs.has(departure.tourSlug)) addDate(departure.tourSlug, departure.startDate);
  }
  for (const booking of bookings) {
    // Cancelled bookings count for nothing.
    if (booking.status === "cancelled") continue;
    entry(booking.tourSlug)[booking.status] += 1;
    if (booking.status === "confirmed" && privateSlugs.has(booking.tourSlug)) addDate(booking.tourSlug, booking.startDate);
  }
  for (const item of activity.values()) item.dates = [...new Set(item.dates)].sort();

  return (slug: string): TourActivity => activity.get(slug) ?? { confirmed: 0, pending: 0, dates: [] };
}
