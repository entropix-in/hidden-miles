import { cache } from "react";
import { and, asc, desc, eq, gte, isNull, ne, or, sum } from "drizzle-orm";
import { dbErrorMessage, getDb, type AppDb } from "@/db";
import {
  bookings as bookingsTable,
  bookingNotes as bookingNotesTable,
  destinations as destinationsTable,
  discounts as discountsTable,
  discountTours as discountToursTable,
  enquiries as enquiriesTable,
  experiences as experiencesTable,
  paymentEvents as paymentEventsTable,
  paymentTransactions as paymentTransactionsTable,
  settings,
  testimonials as testimonialsTable,
  tourDepartures as tourDeparturesTable,
  tours as toursTable,
  type BookingRow,
  type DepartureRow,
  type DestinationRow,
  type EnquiryRow,
  type ExperienceRow,
  type PaymentEventRow,
  type PaymentTransactionRow,
  type TestimonialRow,
  type TourRow,
} from "@/db/schema";
import { departureAvailability } from "@/lib/departure-availability";
import { availableDiscounts, discountDepartureIds, discountUsage, toDiscountRules } from "@/lib/discounts";
import type { DiscountRule } from "@/lib/pricing";
import type {
  AdminDiscount,
  AdminDestination,
  AdminEnquiry,
  AdminExperience,
  AdminPaymentEvent,
  AdminPaymentTransaction,
  AdminTestimonial,
  AdminTour,
  ContentStatus,
  EnquiryStatus,
  TourBooking,
  TourDeparture,
} from "@/lib/types";
import { destinations as staticDestinations } from "@/data/destinations";
import type { Destination } from "@/data/destinations";
import { experiences as staticExperiences } from "@/data/experiences";
import type { Experience } from "@/data/experiences";
import { testimonials as staticTestimonials } from "@/data/site";
import type { Testimonial } from "@/data/site";
import { tours as staticTours } from "@/data/tours";
import type { Tour } from "@/data/tours";
import { normalizeFaqs } from "@/lib/faqs";
import { normalizePaymentPlans } from "@/lib/payment-plans";

export type AdminResult<T> = {
  data: T[];
  status: ContentStatus;
};

function mapTour(row: TourRow): AdminTour {
  return {
    _id: String(row.id),
    _creationTime: row.createdAt.getTime(),
    slug: row.slug,
    title: row.title,
    destinationSlug: row.destinationSlug,
    destinationName: row.destinationName,
    region: row.region,
    experiences: row.experiences,
    image: row.image,
    contentBlocks: row.contentBlocks ?? undefined,
    richFields: row.richFields ?? undefined,
    urlAliases: row.urlAliases ?? undefined,
    nights: Number(row.nights),
    days: Number(row.days),
    price: Number(row.price),
    childPrice: row.childPrice === null ? undefined : Number(row.childPrice),
    oldPrice: row.oldPrice === null ? undefined : Number(row.oldPrice),
    rating: Number(row.rating),
    reviews: Number(row.reviews),
    badge: row.badge ?? undefined,
    departure: row.departure,
    groupSize: row.groupSize,
    bookingCutoffDays: Number(row.bookingCutoffDays),
    tourType: row.tourType ?? "group",
    tiers: row.tiers ?? [],
    pdfCover: row.pdfCover || undefined,
    pdfBackImage: row.pdfBackImage || undefined,
    summary: row.summary,
    highlights: row.highlights,
    inclusions: row.inclusions,
    exclusions: row.exclusions,
    itinerary: row.itinerary,
    departureCities: row.departureCities ?? undefined,
    addons: row.addons ?? [],
    paymentPlans: normalizePaymentPlans(row.paymentPlans),
    hotels: row.hotels ?? [],
    gallery: row.gallery ?? [],
    mobileImage: row.mobileImage || undefined,
    faqs: row.faqs ? normalizeFaqs(row.faqs) : undefined,
    hideFaqs: Boolean(row.hideFaqs),
    hideTestimonial: Boolean(row.hideTestimonial),
    testimonialId: row.testimonialId ?? undefined,
    featured: Boolean(row.featured),
    featuredWidth: row.featuredWidth === "two" || row.featuredWidth === "full" ? row.featuredWidth : "normal",
    status: row.status,
    pendingChanges: row.pendingChanges ?? undefined,
    deletedAt: row.deletedAt ? row.deletedAt.getTime() : undefined,
  };
}

function mapDestination(row: DestinationRow): AdminDestination {
  return {
    _id: String(row.id),
    _creationTime: row.createdAt.getTime(),
    slug: row.slug,
    name: row.name,
    region: row.region,
    tagline: row.tagline,
    description: row.description,
    image: row.image,
    contentBlocks: row.contentBlocks ?? undefined,
    richFields: row.richFields ?? undefined,
    urlAliases: row.urlAliases ?? undefined,
    bestTime: row.bestTime,
    highlights: row.highlights,
  };
}

function mapExperience(row: ExperienceRow): AdminExperience {
  return {
    _id: String(row.id),
    _creationTime: row.createdAt.getTime(),
    slug: row.slug,
    title: row.title,
    shortTitle: row.shortTitle,
    description: row.description,
    image: row.image,
    contentBlocks: row.contentBlocks ?? undefined,
    richFields: row.richFields ?? undefined,
    urlAliases: row.urlAliases ?? undefined,
    icon: row.icon as Experience["icon"],
    highlights: row.highlights,
  };
}

function mapTestimonial(row: TestimonialRow): AdminTestimonial {
  return {
    _id: String(row.id),
    _creationTime: row.createdAt.getTime(),
    name: row.name,
    city: row.city,
    tour: row.tour,
    rating: Number(row.rating),
    quote: row.quote,
    richFields: row.richFields ?? undefined,
    createdAt: row.createdAt.getTime(),
    authorPhoto: row.authorPhoto ?? undefined,
    media: row.media ?? undefined,
    fromGoogle: Boolean(row.externalId),
    hidden: row.hidden === 1,
  };
}

function mapEnquiry(row: EnquiryRow): AdminEnquiry {
  const status = row.status as EnquiryStatus;

  return {
    _id: String(row.id),
    _creationTime: row.createdAt.getTime(),
    type: row.type,
    name: row.name,
    email: row.email,
    phone: row.phone,
    destination: row.destination ?? undefined,
    travellers: row.travellers ?? undefined,
    travelMonth: row.travelMonth ?? undefined,
    message: row.message ?? undefined,
    tour: row.tour ?? undefined,
    source: row.source ?? undefined,
    status,
    createdAt: row.createdAt.getTime(),
  };
}

export const getContentStatus = cache(async (): Promise<ContentStatus> => {
  const db = getDb();
  if (!db) return { configured: false, seeded: false };

  try {
    const rows = await db
      .select({ seeded: settings.seeded })
      .from(settings)
      .where(eq(settings.settingKey, "content"))
      .limit(1);
    return { configured: true, seeded: Boolean(rows[0]?.seeded) };
  } catch (error) {
    return { configured: true, seeded: false, error: dbErrorMessage(error) };
  }
});

/**
 * Published packages only, unless `includeUnlisted` (e.g. to show a traveller's past bookings),
 * which also returns drafts, archived and deleted packages.
 */
export async function loadTours({ includeUnlisted = false } = {}): Promise<Tour[]> {
  const status = await getContentStatus();
  if (!status.configured || !status.seeded) return staticTours;

  const db = getDb();
  if (!db) return staticTours;

  try {
    const rows = await db
      .select()
      .from(toursTable)
      .where(includeUnlisted ? undefined : and(eq(toursTable.status, "published"), isNull(toursTable.deletedAt)))
      .orderBy(
        asc(toursTable.sortOrder),
        desc(toursTable.featured),
        desc(toursTable.rating),
        asc(toursTable.id),
      );
    const departures = await loadDepartureSummaries(db);
    return rows.map((row) => {
      const tour = mapTour(row);
      const dates = departures.get(tour.slug) ?? [];
      return { ...tour, pendingChanges: undefined, departure: departureLabel(dates), departureDates: dates.filter((date) => date.bookable).map((date) => date.startDate) };
    });
  } catch {
    return staticTours;
  }
}

const nextDateFormatter = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** "Sat, 9 Jan", plus a seat warning when few remain; "Sold out" or "" when nothing is bookable. */
function departureLabel(dates: TourDeparture[]) {
  const next = dates.find((date) => date.bookable);
  if (!next) return dates.some((date) => date.availability === "soldout") ? "Sold out" : "";
  const label = nextDateFormatter.format(new Date(`${next.startDate}T00:00:00Z`));
  return next.seatsLeft <= 5 ? `${label} (only ${next.seatsLeft} left)` : label;
}

/** Upcoming departures for every tour, earliest first, with seats left. */
async function loadDepartureSummaries(db: AppDb) {
  const today = new Date().toISOString().slice(0, 10);
  const [rows, booked] = await Promise.all([
    db.select().from(tourDeparturesTable)
      .where(gte(tourDeparturesTable.startDate, today))
      .orderBy(asc(tourDeparturesTable.startDate)),
    departureContext(db),
  ]);
  const byTour = new Map<string, TourDeparture[]>();
  for (const row of rows) {
    const departure = booked(row);
    if (hiddenFromSite(departure)) continue;
    byTour.set(row.tourSlug, [...(byTour.get(row.tourSlug) ?? []), departure]);
  }
  return byTour;
}

export async function loadTour(slug: string): Promise<Tour | undefined> {
  const tours = await loadTours();
  return tours.find((tour) => tour.slug === slug) ?? tours.find((tour) => tour.urlAliases?.includes(slug));
}

export async function loadDestinations(): Promise<Destination[]> {
  const status = await getContentStatus();
  if (!status.configured || !status.seeded) return staticDestinations;

  const db = getDb();
  if (!db) return staticDestinations;

  try {
    const rows = await db
      .select()
      .from(destinationsTable)
      .orderBy(asc(destinationsTable.sortOrder), asc(destinationsTable.id));
    return rows.map(mapDestination);
  } catch {
    return staticDestinations;
  }
}

export async function loadDestination(
  slug: string,
): Promise<Destination | undefined> {
  const destinations = await loadDestinations();
  return destinations.find((destination) => destination.slug === slug)
    ?? destinations.find((destination) => destination.urlAliases?.includes(slug));
}

export async function loadExperiences(): Promise<Experience[]> {
  const status = await getContentStatus();
  if (!status.configured || !status.seeded) return staticExperiences;

  const db = getDb();
  if (!db) return staticExperiences;

  try {
    const rows = await db
      .select()
      .from(experiencesTable)
      .orderBy(asc(experiencesTable.sortOrder), asc(experiencesTable.id));
    return rows.map(mapExperience);
  } catch {
    return staticExperiences;
  }
}

async function bookedSeatsByDeparture(db: AppDb) {
  const rows = await db
    .select({
      departureId: bookingsTable.departureId,
      travellers: sum(bookingsTable.travellers),
    })
    .from(bookingsTable)
    .where(ne(bookingsTable.status, "cancelled"))
    .groupBy(bookingsTable.departureId);

  const booked = new Map<number, number>();
  for (const row of rows) {
    if (row.departureId === null) continue;
    booked.set(Number(row.departureId), Number(row.travellers ?? 0));
  }
  return booked;
}

/** Dates not yet open for booking, or paused, are left off the website entirely. */
function hiddenFromSite(departure: TourDeparture) {
  return departure.availability === "upcoming" || departure.availability === "paused";
}

/** Seats taken per departure and each package's booking cutoff, for mapDeparture. */
async function departureContext(db: AppDb) {
  const [booked, cutoffRows] = await Promise.all([
    bookedSeatsByDeparture(db),
    db.select({ slug: toursTable.slug, days: toursTable.bookingCutoffDays }).from(toursTable),
  ]);
  const cutoffs = new Map(cutoffRows.map((row) => [row.slug, Number(row.days)]));
  return (row: DepartureRow) => mapDeparture(row, booked.get(Number(row.id)) ?? 0, cutoffs.get(row.tourSlug) ?? 0);
}

function mapDeparture(row: DepartureRow, booked: number, cutoffDays: number): TourDeparture {
  const capacity = Number(row.capacity);
  const base = {
    _id: String(row.id),
    tourSlug: row.tourSlug,
    startDate: String(row.startDate),
    price: Number(row.price),
    capacity,
    booked,
    seatsLeft: Math.max(0, capacity - booked),
    note: row.note ?? undefined,
    bookingOpensOn: row.bookingOpensOn ? String(row.bookingOpensOn) : undefined,
    bookingPaused: Boolean(row.bookingPaused),
    createdAt: row.createdAt.getTime(),
  };
  return { ...base, ...departureAvailability(base, cutoffDays, new Date().toISOString().slice(0, 10)) };
}

/** Upcoming departures shown on the website; `hasHidden` is true when some are not open yet or paused. */
export async function loadDepartures(
  tourSlug: string,
): Promise<{ departures: TourDeparture[]; hasHidden: boolean }> {
  const db = getDb();
  if (!db) return { departures: [], hasHidden: false };

  try {
    const today = new Date().toISOString().slice(0, 10);
    const [rows, booked] = await Promise.all([
      db
        .select()
        .from(tourDeparturesTable)
        .where(
          and(
            eq(tourDeparturesTable.tourSlug, tourSlug),
            gte(tourDeparturesTable.startDate, today),
          ),
        )
        .orderBy(asc(tourDeparturesTable.startDate)),
      departureContext(db),
    ]);

    const all = rows.map(booked);
    const departures = all.filter((departure) => !hiddenFromSite(departure));
    return { departures, hasHidden: departures.length < all.length };
  } catch {
    return { departures: [], hasHidden: false };
  }
}

export async function loadAdminDepartures(
  tourSlug?: string,
): Promise<AdminResult<TourDeparture>> {
  const status = await getContentStatus();
  if (!status.configured) return { data: [], status };

  const db = getDb();
  if (!db) return { data: [], status };

  try {
    const [rows, booked] = await Promise.all([
      tourSlug
        ? db
            .select()
            .from(tourDeparturesTable)
            .where(eq(tourDeparturesTable.tourSlug, tourSlug))
            .orderBy(asc(tourDeparturesTable.startDate))
        : db
            .select()
            .from(tourDeparturesTable)
            .orderBy(asc(tourDeparturesTable.startDate)),
      departureContext(db),
    ]);

    return {
      data: rows.map(booked),
      status,
    };
  } catch (error) {
    return {
      data: [],
      status: { ...status, error: dbErrorMessage(error) },
    };
  }
}

function mapBooking(row: BookingRow): TourBooking {
  return {
    _id: String(row.id),
    departureId: row.departureId === null ? undefined : String(row.departureId),
    tourSlug: row.tourSlug,
    tourTitle: row.tourTitle,
    startDate: row.startDate ? String(row.startDate) : undefined,
    name: row.name,
    email: row.email,
    phone: row.phone,
    travellers: Number(row.travellers),
    children: row.children === null ? undefined : Number(row.children),
    amount: Number(row.amount),
    city: row.city ?? undefined,
    originCity: row.originCity ?? undefined,
    originState: row.originState ?? undefined,
    addons: row.addons ?? undefined,
    discountId: row.discountId ? String(row.discountId) : undefined,
    discountName: row.discountName ?? undefined,
    discountCode: row.discountCode ?? undefined,
    discountAmount: Number(row.discountAmount ?? 0),
    paymentOrderId: row.paymentOrderId ?? undefined,
    paymentId: row.paymentId ?? undefined,
    paymentMethod: row.paymentMethod ?? undefined,
    paymentPlan: (row.paymentPlan as TourBooking["paymentPlan"]) ?? undefined,
    paidAmount: Number(row.paidAmount ?? 0),
    tier: row.tier ?? undefined,
    notes: row.notes ?? undefined,
    status: row.status,
    createdAt: row.createdAt.getTime(),
  };
}

export async function loadAdminBookings(
  tourSlug?: string,
): Promise<AdminResult<TourBooking>> {
  const status = await getContentStatus();
  if (!status.configured) return { data: [], status };

  const db = getDb();
  if (!db) return { data: [], status };

  try {
    const rows = tourSlug
      ? await db
          .select()
          .from(bookingsTable)
          .where(eq(bookingsTable.tourSlug, tourSlug))
          .orderBy(desc(bookingsTable.createdAt))
      : await db
          .select()
          .from(bookingsTable)
          .orderBy(desc(bookingsTable.createdAt));

    return { data: rows.map(mapBooking), status };
  } catch (error) {
    return {
      data: [],
      status: { ...status, error: dbErrorMessage(error) },
    };
  }
}

export async function loadUserBookings(userId: number): Promise<TourBooking[]> {
  const db = getDb();
  if (!db) return [];

  try {
    const rows = await db
      .select()
      .from(bookingsTable)
      .where(eq(bookingsTable.userId, userId))
      .orderBy(desc(bookingsTable.createdAt));

    return rows.map(mapBooking);
  } catch (error) {
    console.error("[hidden-miles] failed to load traveller bookings", error);
    return [];
  }
}

export async function loadUserBooking(
  userId: number,
  id: string,
): Promise<TourBooking | undefined> {
  const db = getDb();
  if (!db) return undefined;

  const numericId = Number(id);
  if (!/^\d+$/.test(id) || !Number.isSafeInteger(numericId) || numericId <= 0) {
    return undefined;
  }

  try {
    const rows = await db
      .select()
      .from(bookingsTable)
      .where(and(eq(bookingsTable.id, numericId), eq(bookingsTable.userId, userId)))
      .limit(1);

    return rows[0] ? mapBooking(rows[0]) : undefined;
  } catch (error) {
    console.error("[hidden-miles] failed to load traveller booking", error);
    return undefined;
  }
}

export async function loadTestimonials(): Promise<Testimonial[]> {
  const status = await getContentStatus();
  if (!status.configured || !status.seeded) return staticTestimonials;

  const db = getDb();
  if (!db) return staticTestimonials;

  try {
    const rows = await db
      .select()
      .from(testimonialsTable)
      .where(eq(testimonialsTable.hidden, 0))
      .orderBy(asc(testimonialsTable.sortOrder), asc(testimonialsTable.id));
    return rows.map(mapTestimonial);
  } catch {
    return staticTestimonials;
  }
}

async function adminResult<Row, T>(
  load: (db: AppDb) => Promise<Row[]>,
  mapper: (row: Row) => T,
): Promise<AdminResult<T>> {
  const status = await getContentStatus();
  if (!status.configured) return { data: [], status };

  const db = getDb();
  if (!db) return { data: [], status };

  try {
    const rows = await load(db);
    return { data: rows.map(mapper), status };
  } catch (error) {
    return {
      data: [],
      status: { ...status, error: dbErrorMessage(error) },
    };
  }
}

/** Every package, deleted ones included (bookings and reports still need them). Pickers should filter `deletedAt`. */
export async function loadAdminTours(): Promise<AdminResult<AdminTour>> {
  return adminResult(
    (db) => db.select().from(toursTable).orderBy(asc(toursTable.sortOrder), asc(toursTable.id)),
    mapTour,
  );
}

export async function loadAdminTour(
  id: string,
): Promise<AdminTour | undefined> {
  const result = await loadAdminTours();
  return result.data.find((tour) => tour._id === id);
}

export async function loadAdminDestinations(): Promise<
  AdminResult<AdminDestination>
> {
  return adminResult(
    (db) =>
      db.select().from(destinationsTable).orderBy(asc(destinationsTable.sortOrder), asc(destinationsTable.id)),
    mapDestination,
  );
}

export async function loadAdminDestination(
  id: string,
): Promise<AdminDestination | undefined> {
  const result = await loadAdminDestinations();
  return result.data.find((destination) => destination._id === id);
}

export async function loadAdminExperiences(): Promise<
  AdminResult<AdminExperience>
> {
  return adminResult(
    (db) =>
      db.select().from(experiencesTable).orderBy(asc(experiencesTable.sortOrder), asc(experiencesTable.id)),
    mapExperience,
  );
}

export async function loadAdminExperience(
  id: string,
): Promise<AdminExperience | undefined> {
  const result = await loadAdminExperiences();
  return result.data.find((experience) => experience._id === id);
}

export async function loadAdminTestimonials(): Promise<
  AdminResult<AdminTestimonial>
> {
  return adminResult(
    (db) =>
      db.select().from(testimonialsTable).orderBy(asc(testimonialsTable.sortOrder), asc(testimonialsTable.id)),
    mapTestimonial,
  );
}

export async function loadAdminTestimonial(
  id: string,
): Promise<AdminTestimonial | undefined> {
  const result = await loadAdminTestimonials();
  return result.data.find((testimonial) => testimonial._id === id);
}

export async function loadAdminEnquiry(id: string): Promise<AdminResult<AdminEnquiry>> {
  const numericId = Number(id);
  return adminResult(
    (db) => /^\d+$/.test(id) && Number.isSafeInteger(numericId) && numericId > 0
      ? db.select().from(enquiriesTable)
          .where(and(eq(enquiriesTable.id, numericId), ne(enquiriesTable.type, "collaboration")))
          .limit(1)
      : Promise.resolve([]),
    mapEnquiry,
  );
}

export async function loadAdminEnquiries(): Promise<AdminResult<AdminEnquiry>> {
  return adminResult(
    (db) =>
      db
        .select()
        .from(enquiriesTable)
        .where(ne(enquiriesTable.type, "collaboration"))
        .orderBy(desc(enquiriesTable.createdAt))
        .limit(200),
    mapEnquiry,
  );
}

export async function loadAdminCollaborations(): Promise<AdminResult<AdminEnquiry>> {
  return adminResult(
    (db) =>
      db
        .select()
        .from(enquiriesTable)
        .where(eq(enquiriesTable.type, "collaboration"))
        .orderBy(desc(enquiriesTable.createdAt))
        .limit(200),
    mapEnquiry,
  );
}

export async function loadAdminCollaboration(id: string): Promise<AdminResult<AdminEnquiry>> {
  const numericId = Number(id);
  return adminResult(
    (db) => /^\d+$/.test(id) && Number.isSafeInteger(numericId) && numericId > 0
      ? db.select().from(enquiriesTable)
          .where(and(eq(enquiriesTable.id, numericId), eq(enquiriesTable.type, "collaboration")))
          .limit(1)
      : Promise.resolve([]),
    mapEnquiry,
  );
}

export type BookingNote = { _id: string; body: string; createdAt: number };

/** A booking request's admin notes, newest first. */
export function loadBookingNotes(id: string): Promise<AdminResult<BookingNote>> {
  const numericId = Number(id);
  return adminResult(
    (db) => /^\d+$/.test(id) && Number.isSafeInteger(numericId) && numericId > 0
      ? db.select().from(bookingNotesTable).where(eq(bookingNotesTable.bookingId, numericId))
        .orderBy(desc(bookingNotesTable.createdAt), desc(bookingNotesTable.id))
      : Promise.resolve([]),
    (row) => ({ _id: String(row.id), body: row.body, createdAt: row.createdAt.getTime() }),
  );
}

export function loadAdminBooking(id: string): Promise<AdminResult<TourBooking>> {
  const numericId = Number(id);
  return adminResult(
    (db) => /^\d+$/.test(id) && Number.isSafeInteger(numericId) && numericId > 0
      ? db.select().from(bookingsTable).where(eq(bookingsTable.id, numericId)).limit(1)
      : Promise.resolve([]),
    mapBooking,
  );
}

function mapPaymentTransaction(row: PaymentTransactionRow): AdminPaymentTransaction {
  return {
    _id: String(row.id),
    provider: row.provider,
    orderId: row.orderId ?? undefined,
    paymentId: row.paymentId ?? undefined,
    bookingId: row.bookingId === null ? undefined : String(row.bookingId),
    status: row.status,
    amount: Number(row.amount),
    refundedAmount: Number(row.refundedAmount ?? 0),
    currency: row.currency,
    method: row.method ?? undefined,
    email: row.email ?? undefined,
    phone: row.phone ?? undefined,
    description: row.description ?? undefined,
    notes: row.notes ?? undefined,
    lastEvent: row.lastEvent ?? undefined,
    refundId: row.refundId ?? undefined,
    createdAt: row.createdAt.getTime(),
    updatedAt: row.updatedAt.getTime(),
  };
}

function mapPaymentEvent(row: PaymentEventRow): AdminPaymentEvent {
  return {
    _id: String(row.id),
    eventId: row.eventId ?? undefined,
    eventType: row.eventType,
    paymentId: row.paymentId ?? undefined,
    orderId: row.orderId ?? undefined,
    signatureVerified: Boolean(row.signatureVerified),
    payload: row.payload ?? undefined,
    createdAt: row.createdAt.getTime(),
  };
}

export async function loadAdminPayments(): Promise<AdminResult<AdminPaymentTransaction>> {
  return adminResult(
    (db) =>
      db
        .select()
        .from(paymentTransactionsTable)
        .orderBy(desc(paymentTransactionsTable.createdAt))
        .limit(200),
    mapPaymentTransaction,
  );
}

export function loadAdminPayment(id: string): Promise<AdminResult<AdminPaymentTransaction>> {
  const numericId = Number(id);
  return adminResult(
    (db) => /^\d+$/.test(id) && Number.isSafeInteger(numericId) && numericId > 0
      ? db.select().from(paymentTransactionsTable)
          .where(eq(paymentTransactionsTable.id, numericId))
          .limit(1)
      : Promise.resolve([]),
    mapPaymentTransaction,
  );
}

export async function loadBookingIdForPayment(lookup: {
  bookingId?: string;
  orderId?: string;
  paymentId?: string;
}): Promise<string | undefined> {
  if (lookup.bookingId) return lookup.bookingId;
  const db = getDb();
  if (!db) return undefined;
  try {
    const conditions = [
      ...(lookup.paymentId ? [eq(bookingsTable.paymentId, lookup.paymentId)] : []),
      ...(lookup.orderId ? [eq(bookingsTable.paymentOrderId, lookup.orderId)] : []),
    ];
    if (!conditions.length) return undefined;
    const [row] = await db
      .select({ id: bookingsTable.id })
      .from(bookingsTable)
      .where(or(...conditions))
      .limit(1);
    return row ? String(row.id) : undefined;
  } catch {
    return undefined;
  }
}

export async function loadPaymentEvents(paymentId?: string, orderId?: string): Promise<AdminPaymentEvent[]> {
  if (!paymentId && !orderId) return [];
  const db = getDb();
  if (!db) return [];
  try {
    const conditions = [
      ...(paymentId ? [eq(paymentEventsTable.paymentId, paymentId)] : []),
      ...(orderId ? [eq(paymentEventsTable.orderId, orderId)] : []),
    ];
    const rows = await db
      .select()
      .from(paymentEventsTable)
      .where(or(...conditions))
      .orderBy(desc(paymentEventsTable.createdAt))
      .limit(200);
    return rows.map(mapPaymentEvent);
  } catch (error) {
    console.error("[hidden-miles] failed to load payment events", error instanceof Error ? error.message : error);
    return [];
  }
}

export async function loadAdminDiscounts(): Promise<AdminResult<AdminDiscount>> {
  return adminResult(async (db) => {
    const [rows, links, usage, dates] = await Promise.all([
      db.select().from(discountsTable).orderBy(desc(discountsTable.createdAt)),
      db.select().from(discountToursTable),
      discountUsage(db),
      discountDepartureIds(db),
    ]);
    return rows.map((row) => ({
      row,
      tourIds: links.filter((link) => link.discountId === row.id).map((link) => String(link.tourId)),
      departureIds: dates.get(Number(row.id)) ?? [],
      used: usage.get(Number(row.id)) ?? 0,
    }));
  }, ({ row, tourIds, departureIds, used }) => ({
    _id: String(row.id),
    name: row.name,
    code: row.code ?? undefined,
    kind: row.kind,
    value: Number(row.value),
    maxAmount: row.maxAmount === null ? undefined : Number(row.maxAmount),
    scope: row.scope,
    tourIds,
    departureIds,
    minTravellers: Number(row.minTravellers),
    startsOn: row.startsOn ?? undefined,
    endsOn: row.endsOn ?? undefined,
    usageLimit: row.usageLimit === null ? undefined : Number(row.usageLimit),
    used,
    active: Boolean(row.active),
    createdAt: row.createdAt.getTime(),
  }));
}

export async function loadAdminDiscount(id: string): Promise<AdminDiscount | undefined> {
  const result = await loadAdminDiscounts();
  return result.data.find((discount) => discount._id === id);
}

/** Automatic (code-free) discounts the checkout should apply for a package. */
export async function loadAutomaticDiscounts(tourSlug: string): Promise<DiscountRule[]> {
  const db = getDb();
  if (!db) return [];
  try {
    return await toDiscountRules(db, await availableDiscounts(db, tourSlug));
  } catch {
    return [];
  }
}
