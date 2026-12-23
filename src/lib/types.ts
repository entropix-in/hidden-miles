import type { DepartureAvailability } from "@/lib/departure-availability";
import type { BookingAddon } from "@/lib/pricing";
import type { Destination } from "@/data/destinations";
import type { Experience } from "@/data/experiences";
import type { Testimonial } from "@/data/site";
import type { Tour } from "@/data/tours";

export type DatabaseDoc = {
  _id: string;
  _creationTime: number;
};

export type AdminTour = Tour & DatabaseDoc & {
  /** Unpublished edits to a live package. */
  pendingChanges?: { savedAt: number; tour: Tour };
};
export type AdminDestination = Destination & DatabaseDoc;
export type AdminExperience = Experience & DatabaseDoc;
export type AdminTestimonial = Testimonial & DatabaseDoc;

export type EnquiryStatus = "new" | "contacted" | "closed";

export type Enquiry = {
  type: string;
  name: string;
  email: string;
  phone: string;
  destination?: string;
  travellers?: string;
  travelMonth?: string;
  message?: string;
  tour?: string;
  source?: string;
  createdAt: number;
  status?: EnquiryStatus;
};

export type AdminEnquiry = Enquiry & DatabaseDoc;

export type BookingStatus = "pending" | "confirmed" | "cancelled";

export type TourDeparture = {
  _id: string;
  tourSlug: string;
  startDate: string;
  price: number;
  capacity: number;
  booked: number;
  seatsLeft: number;
  note?: string;
  /** Online booking opens on this date (YYYY-MM-DD). */
  bookingOpensOn?: string;
  bookingPaused: boolean;
  /** Last day this date can be booked online, from the package's cutoff. */
  bookingClosesOn: string;
  availability: DepartureAvailability;
  /** Empty when bookable; otherwise "Sold out", "Bookings closed", … */
  availabilityLabel: string;
  bookable: boolean;
  createdAt?: number;
};

export type AdminDiscount = {
  _id: string;
  name: string;
  code?: string;
  kind: "percent" | "fixed";
  value: number;
  maxAmount?: number;
  scope: "all" | "selected";
  tourIds: string[];
  /** Departure ids the discount is limited to; empty means every date. */
  departureIds: string[];
  minTravellers: number;
  startsOn?: string;
  endsOn?: string;
  usageLimit?: number;
  used: number;
  active: boolean;
  createdAt: number;
};

export type TourBooking = {
  _id: string;
  departureId?: string;
  tourSlug: string;
  tourTitle: string;
  startDate?: string;
  name: string;
  email: string;
  phone: string;
  travellers: number;
  children?: number;
  amount: number;
  city?: string;
  originCity?: string;
  originState?: string;
  addons?: BookingAddon[];
  discountId?: string;
  discountName?: string;
  discountCode?: string;
  discountAmount: number;
  paymentOrderId?: string;
  paymentId?: string;
  paymentMethod?: string;
  /** "full", "emi" or a deposit percentage ("25"). */
  paymentPlan?: string;
  /** Private tours: standard, deluxe or premium. */
  tier?: string;
  paidAmount?: number;
  notes?: string;
  status: BookingStatus;
  createdAt: number;
};

export type AdminPaymentTransaction = {
  _id: string;
  provider: string;
  orderId?: string;
  paymentId?: string;
  bookingId?: string;
  status: string;
  amount: number;
  refundedAmount: number;
  currency: string;
  method?: string;
  email?: string;
  phone?: string;
  description?: string;
  notes?: Record<string, string>;
  lastEvent?: string;
  refundId?: string;
  createdAt: number;
  updatedAt: number;
};

export type AdminPaymentEvent = {
  _id: string;
  eventId?: string;
  eventType: string;
  paymentId?: string;
  orderId?: string;
  signatureVerified: boolean;
  payload?: unknown;
  createdAt: number;
};

export type ContentStatus = {
  configured: boolean;
  seeded: boolean;
  error?: string;
};
