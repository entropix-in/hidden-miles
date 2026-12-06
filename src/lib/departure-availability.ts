import { dateLabel, shiftDay } from "./departure-dates";

export type DepartureAvailability = "open" | "upcoming" | "closed" | "paused" | "soldout";

/**
 * Whether a departure can be booked online today, and the short reason when it cannot.
 * Used by the booking API, the website date pickers and the admin, so the rules match everywhere.
 */
export function departureAvailability(departure: {
  startDate: string;
  seatsLeft: number;
  bookingOpensOn?: string | null;
  bookingPaused?: boolean;
}, cutoffDays: number, today: string) {
  const closesOn = shiftDay(departure.startDate, -Math.max(0, Math.floor(cutoffDays) || 0));
  const state: DepartureAvailability =
    departure.startDate < today || today > closesOn ? "closed"
      : departure.bookingPaused ? "paused"
        : departure.bookingOpensOn && today < departure.bookingOpensOn ? "upcoming"
          : departure.seatsLeft <= 0 ? "soldout"
            : "open";
  const label = {
    open: "",
    upcoming: `Bookings open ${dateLabel(departure.bookingOpensOn ?? today)}`,
    closed: "Bookings closed",
    paused: "Not taking bookings",
    soldout: "Sold out",
  }[state];
  return { availability: state, availabilityLabel: label, bookable: state === "open", bookingClosesOn: closesOn };
}
