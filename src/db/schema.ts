import type { Faq } from "../lib/faqs";
import type { RichFields } from "@/lib/rich-fields";
import type { ItineraryDay, Tour } from "@/data/tours";
import type { TourAddon } from "@/lib/addons";
import type { PaymentPlans } from "@/lib/payment-plans";
import type { TourHotel } from "@/lib/tour-hotels";
import type { BookingAddon } from "@/lib/pricing";
import type { TourTier } from "@/lib/tour-tiers";
import {
  bigint,
  boolean,
  date,
  customType,
  decimal,
  index,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  primaryKey,
  text,
  timestamp,
  tinyint,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";

import type { ContentBlock } from "@/lib/content-blocks";
import type { PageBlock } from "@/lib/page-blocks";

const photoData = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => "mediumblob",
});

/** Legacy: photos now live on disk (see src/lib/media.ts). Read only to migrate old uploads. */
export const legacyPhotos = mysqlTable("photos", {
  id: varchar("id", { length: 64 }).primaryKey(),
  data: photoData("data").notNull(),
});

export const tours = mysqlTable(
  "tours",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    slug: varchar("slug", { length: 190 }).notNull(),
    title: varchar("title", { length: 190 }).notNull(),
    destinationSlug: varchar("destination_slug", { length: 190 }).notNull(),
    destinationName: varchar("destination_name", { length: 190 }).notNull(),
    region: mysqlEnum("region", ["India", "International"])
      .notNull()
      .default("India"),
    experiences: json("experiences").$type<string[]>().notNull(),
    image: varchar("image", { length: 1000 }).notNull(),
    contentBlocks: json("content_blocks").$type<ContentBlock[]>(),
    richFields: json("rich_fields").$type<RichFields>(),
    urlAliases: json("url_aliases").$type<string[]>(),
    nights: int("nights", { unsigned: true }).notNull().default(0),
    days: int("days", { unsigned: true }).notNull().default(1),
    price: int("price", { unsigned: true }).notNull().default(0),
    childPrice: int("child_price", { unsigned: true }),
    oldPrice: int("old_price", { unsigned: true }),
    rating: decimal("rating", { precision: 2, scale: 1 })
      .notNull()
      .default("4.8"),
    reviews: int("reviews", { unsigned: true }).notNull().default(0),
    badge: varchar("badge", { length: 80 }),
    departure: varchar("departure", { length: 190 }).notNull().default(""),
    groupSize: varchar("group_size", { length: 80 }).notNull().default(""),
    /** Online booking for a date closes this many days before it departs (0 = open until the day). */
    bookingCutoffDays: int("booking_cutoff_days", { unsigned: true }).notNull().default(0),
    /** Group tours run on fixed departures; private tours are bookable any day in Standard/Deluxe/Premium tiers. */
    tourType: mysqlEnum("tour_type", ["group", "private"]).notNull().default("group"),
    /** Private tours: the Deluxe and Premium tiers. Standard uses the package's own price, itinerary and hotels. */
    tiers: json("tiers").$type<TourTier[]>(),
    /** Itinerary PDF: full-page cover photo and closing-page photo. */
    pdfCover: varchar("pdf_cover", { length: 1000 }),
    pdfBackImage: varchar("pdf_back_image", { length: 1000 }),
    summary: text("summary").notNull(),
    highlights: json("highlights").$type<string[]>().notNull(),
    inclusions: json("inclusions").$type<string[]>().notNull(),
    exclusions: json("exclusions").$type<string[]>().notNull(),
    itinerary: json("itinerary").$type<ItineraryDay[]>().notNull(),
    departureCities: json("departure_cities").$type<Array<{ name: string }>>(),
    addons: json("addons").$type<TourAddon[]>(),
    /** Deposit options and pay-in-full discount. Null = full payment only. */
    paymentPlans: json("payment_plans").$type<PaymentPlans>(),
    hotels: json("hotels").$type<TourHotel[]>(),
    /** "Good to know" questions. Null = the standard ones from Settings. */
    faqs: json("faqs").$type<Faq[]>(),
    hideFaqs: tinyint("hide_faqs").notNull().default(0),
    hideTestimonial: tinyint("hide_testimonial").notNull().default(0),
    /** The testimonial shown on the package page. Null = one written for this package, if any. */
    testimonialId: bigint("testimonial_id", { mode: "number", unsigned: true }),
    /** Optional portrait cover shown on phones instead of the main cover. */
    mobileImage: varchar("mobile_image", { length: 1000 }),
    /** Extra banner photos after the cover, in display order. */
    gallery: json("gallery").$type<string[]>(),
    featured: tinyint("featured").notNull().default(0),
    /** How wide a featured package's card is in grids: normal, two or full. */
    featuredWidth: varchar("featured_width", { length: 8 }).notNull().default("normal"),
    /** Only published packages appear on the website. */
    status: mysqlEnum("status", ["draft", "published", "archived"])
      .notNull()
      .default("published"),
    /** Unpublished edits to a live package (saved as draft or autosaved). Cleared when changes are saved. */
    pendingChanges: json("pending_changes").$type<{ savedAt: number; tour: Tour }>(),
    /** Soft delete: set when a package with bookings is deleted. Hidden everywhere except past bookings. */
    deletedAt: timestamp("deleted_at"),
    /** Position the admin dragged it to. New rows sort after the arranged ones. */
    sortOrder: int("sort_order").notNull().default(1000000),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .defaultNow()
      .onUpdateNow(),
  },
  (table) => [
    uniqueIndex("uniq_tours_slug").on(table.slug),
    index("idx_tours_status").on(table.status),
    index("idx_tours_destination").on(table.destinationSlug),
    index("idx_tours_featured").on(table.featured),
    index("idx_tours_deleted").on(table.deletedAt),
  ],
);

export const destinations = mysqlTable(
  "destinations",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    slug: varchar("slug", { length: 190 }).notNull(),
    name: varchar("name", { length: 190 }).notNull(),
    region: mysqlEnum("region", ["India", "International"])
      .notNull()
      .default("India"),
    tagline: varchar("tagline", { length: 255 }).notNull().default(""),
    description: text("description").notNull(),
    image: varchar("image", { length: 1000 }).notNull(),
    contentBlocks: json("content_blocks").$type<ContentBlock[]>(),
    richFields: json("rich_fields").$type<RichFields>(),
    urlAliases: json("url_aliases").$type<string[]>(),
    bestTime: varchar("best_time", { length: 190 }).notNull().default(""),
    highlights: json("highlights").$type<string[]>().notNull(),
    /** Position the admin dragged it to. New rows sort after the arranged ones. */
    sortOrder: int("sort_order").notNull().default(1000000),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .defaultNow()
      .onUpdateNow(),
  },
  (table) => [uniqueIndex("uniq_destinations_slug").on(table.slug)],
);

export const experiences = mysqlTable(
  "experiences",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    slug: varchar("slug", { length: 190 }).notNull(),
    title: varchar("title", { length: 190 }).notNull(),
    shortTitle: varchar("short_title", { length: 120 }).notNull(),
    description: text("description").notNull(),
    image: varchar("image", { length: 1000 }).notNull(),
    contentBlocks: json("content_blocks").$type<ContentBlock[]>(),
    richFields: json("rich_fields").$type<RichFields>(),
    urlAliases: json("url_aliases").$type<string[]>(),
    icon: varchar("icon", { length: 32 }).notNull().default("sparkles"),
    highlights: json("highlights").$type<string[]>().notNull(),
    /** Position the admin dragged it to. New rows sort after the arranged ones. */
    sortOrder: int("sort_order").notNull().default(1000000),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .defaultNow()
      .onUpdateNow(),
  },
  (table) => [uniqueIndex("uniq_experiences_slug").on(table.slug)],
);

export const testimonials = mysqlTable("testimonials", {
  id: bigint("id", { mode: "number", unsigned: true })
    .autoincrement()
    .primaryKey(),
  name: varchar("name", { length: 190 }).notNull(),
  city: varchar("city", { length: 120 }).notNull().default(""),
  tour: varchar("tour", { length: 190 }).notNull().default(""),
  rating: tinyint("rating", { unsigned: true }).notNull().default(5),
  quote: text("quote").notNull(),
  richFields: json("rich_fields").$type<RichFields>(),
  authorPhoto: varchar("author_photo", { length: 1000 }),
  media: json("media").$type<Array<{ url: string; video?: string }>>(),
  /** The Google review id, for imported reviews. */
  externalId: varchar("external_id", { length: 190 }),
  hidden: tinyint("hidden").notNull().default(0),
  sortOrder: int("sort_order").notNull().default(1000000),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
}, (table) => [uniqueIndex("uniq_testimonials_external").on(table.externalId)]);

export const enquiries = mysqlTable(
  "enquiries",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    type: varchar("type", { length: 32 }).notNull().default("enquiry"),
    name: varchar("name", { length: 120 }).notNull(),
    email: varchar("email", { length: 190 }).notNull(),
    phone: varchar("phone", { length: 40 }).notNull().default(""),
    destination: varchar("destination", { length: 80 }),
    travellers: varchar("travellers", { length: 20 }),
    travelMonth: varchar("travel_month", { length: 40 }),
    message: text("message"),
    tour: varchar("tour", { length: 190 }),
    source: varchar("source", { length: 190 }),
    status: mysqlEnum("status", ["new", "contacted", "closed"])
      .notNull()
      .default("new"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    index("idx_enquiries_created_at").on(table.createdAt),
    index("idx_enquiries_status").on(table.status),
  ],
);

// ── Traveller accounts (managed by Better Auth, see src/lib/auth.ts) ──
// Ids stay numeric (`generateId: "serial"`) so bookings.user_id keeps working.

export const users = mysqlTable(
  "users",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    name: varchar("name", { length: 120 }).notNull(),
    email: varchar("email", { length: 190 }).notNull(),
    emailVerified: boolean("email_verified").notNull().default(false),
    image: text("image"),
    phone: varchar("phone", { length: 40 }).notNull().default(""),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .defaultNow()
      .onUpdateNow(),
  },
  (table) => [uniqueIndex("uniq_users_email").on(table.email)],
);

export const authSessions = mysqlTable(
  "auth_sessions",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    token: varchar("token", { length: 255 }).notNull(),
    userId: bigint("user_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at").notNull(),
    ipAddress: varchar("ip_address", { length: 64 }),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .defaultNow()
      .onUpdateNow(),
  },
  (table) => [
    uniqueIndex("uniq_auth_sessions_token").on(table.token),
    index("idx_auth_sessions_user").on(table.userId),
  ],
);

export const authAccounts = mysqlTable(
  "auth_accounts",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    accountId: varchar("account_id", { length: 190 }).notNull(),
    providerId: varchar("provider_id", { length: 64 }).notNull(),
    userId: bigint("user_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: varchar("password", { length: 255 }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .defaultNow()
      .onUpdateNow(),
  },
  (table) => [index("idx_auth_accounts_user").on(table.userId)],
);

export const authVerifications = mysqlTable(
  "auth_verifications",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    identifier: varchar("identifier", { length: 255 }).notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .defaultNow()
      .onUpdateNow(),
  },
  (table) => [index("idx_auth_verifications_identifier").on(table.identifier)],
);

export const authRateLimits = mysqlTable("auth_rate_limits", {
  id: bigint("id", { mode: "number", unsigned: true })
    .autoincrement()
    .primaryKey(),
  key: varchar("key", { length: 255 }).notNull().unique(),
  count: int("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

export const settings = mysqlTable("settings", {
  settingKey: varchar("setting_key", { length: 64 }).primaryKey(),
  seeded: tinyint("seeded").notNull().default(0),
  updatedAt: timestamp("updated_at")
    .notNull()
    .defaultNow()
    .onUpdateNow(),
});

/** Editable site-wide values, e.g. the itinerary terms and notification settings. */
export const siteOptions = mysqlTable("site_options", {
  optionKey: varchar("option_key", { length: 64 }).primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
});

export const tourDepartures = mysqlTable(
  "tour_departures",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    tourSlug: varchar("tour_slug", { length: 190 }).notNull(),
    startDate: date("start_date", { mode: "string" }).notNull(),
    price: int("price", { unsigned: true }).notNull().default(0),
    capacity: int("capacity", { unsigned: true }).notNull().default(20),
    note: varchar("note", { length: 190 }),
    /** Online booking opens on this date. Null means open as soon as the date is added. */
    bookingOpensOn: date("booking_opens_on", { mode: "string" }),
    /** Paused dates stay on the website but cannot be booked. */
    bookingPaused: boolean("booking_paused").notNull().default(false),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .defaultNow()
      .onUpdateNow(),
  },
  (table) => [
    index("idx_departures_tour").on(table.tourSlug),
    index("idx_departures_start_date").on(table.startDate),
  ],
);

export const bookings = mysqlTable(
  "bookings",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    departureId: bigint("departure_id", { mode: "number", unsigned: true }),
    userId: bigint("user_id", { mode: "number", unsigned: true }),
    tourSlug: varchar("tour_slug", { length: 190 }).notNull(),
    tourTitle: varchar("tour_title", { length: 190 }).notNull().default(""),
    startDate: date("start_date", { mode: "string" }),
    name: varchar("name", { length: 120 }).notNull(),
    email: varchar("email", { length: 190 }).notNull(),
    phone: varchar("phone", { length: 40 }).notNull().default(""),
    travellers: int("travellers", { unsigned: true }).notNull().default(1),
    /** Children among `travellers`. Null on bookings taken before the split was recorded. */
    children: int("children", { unsigned: true }),
    amount: int("amount", { unsigned: true }).notNull().default(0),
    city: varchar("city", { length: 120 }),
    /** Where the lead traveller is travelling from (customer origin). */
    originCity: varchar("origin_city", { length: 120 }),
    originState: varchar("origin_state", { length: 120 }),
    addons: json("addons").$type<BookingAddon[]>(),
    discountId: bigint("discount_id", { mode: "number", unsigned: true }),
    discountName: varchar("discount_name", { length: 120 }),
    discountCode: varchar("discount_code", { length: 40 }),
    discountAmount: int("discount_amount", { unsigned: true }).notNull().default(0),
    /** Razorpay order and payment references for paid bookings. */
    paymentOrderId: varchar("payment_order_id", { length: 120 }),
    paymentId: varchar("payment_id", { length: 120 }),
    paymentMethod: varchar("payment_method", { length: 40 }),
    paymentPlan: varchar("payment_plan", { length: 20 }),
    paidAmount: int("paid_amount", { unsigned: true }).notNull().default(0),
    /** Private tours: standard, deluxe or premium. */
    tier: varchar("tier", { length: 20 }),
    /** When the pre-trip reminder email went out. */
    reminderSentAt: timestamp("reminder_sent_at"),
    notes: text("notes"),
    status: mysqlEnum("status", ["pending", "confirmed", "cancelled"])
      .notNull()
      .default("pending"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    index("idx_bookings_tour").on(table.tourSlug),
    index("idx_bookings_departure").on(table.departureId),
    index("idx_bookings_user").on(table.userId),
    index("idx_bookings_status").on(table.status),
    index("idx_bookings_discount").on(table.discountId),
    uniqueIndex("uniq_bookings_payment_id").on(table.paymentId),
  ],
);

/** One row per Razorpay order / payment attempt, kept up to date by webhooks and bookings. */
export const paymentTransactions = mysqlTable(
  "payment_transactions",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    provider: varchar("provider", { length: 32 }).notNull().default("razorpay"),
    orderId: varchar("order_id", { length: 120 }),
    paymentId: varchar("payment_id", { length: 120 }),
    bookingId: bigint("booking_id", { mode: "number", unsigned: true }),
    status: varchar("status", { length: 40 }).notNull().default("created"),
    /** Amount in paise, as Razorpay reports it. */
    amount: int("amount", { unsigned: true }).notNull().default(0),
    refundedAmount: int("refunded_amount", { unsigned: true }).notNull().default(0),
    currency: varchar("currency", { length: 8 }).notNull().default("INR"),
    method: varchar("method", { length: 40 }),
    email: varchar("email", { length: 190 }),
    phone: varchar("phone", { length: 40 }),
    description: varchar("description", { length: 255 }),
    notes: json("notes").$type<Record<string, string>>(),
    lastEvent: varchar("last_event", { length: 80 }),
    refundId: varchar("refund_id", { length: 120 }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
  },
  (table) => [
    uniqueIndex("uniq_payment_transactions_payment").on(table.paymentId),
    index("idx_payment_transactions_order").on(table.orderId),
    index("idx_payment_transactions_status").on(table.status),
    index("idx_payment_transactions_created").on(table.createdAt),
  ],
);

/** Every verified Razorpay webhook event, with the raw payload for auditing. */
export const paymentEvents = mysqlTable(
  "payment_events",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    eventId: varchar("event_id", { length: 190 }),
    eventType: varchar("event_type", { length: 80 }).notNull(),
    paymentId: varchar("payment_id", { length: 120 }),
    orderId: varchar("order_id", { length: 120 }),
    signatureVerified: boolean("signature_verified").notNull().default(true),
    payload: json("payload").$type<unknown>(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("uniq_payment_events_event").on(table.eventId),
    index("idx_payment_events_payment").on(table.paymentId),
    index("idx_payment_events_order").on(table.orderId),
    index("idx_payment_events_created").on(table.createdAt),
  ],
);

export const discounts = mysqlTable(
  "discounts",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    name: varchar("name", { length: 120 }).notNull(),
    /** Null means the discount applies automatically, without a code. */
    code: varchar("code", { length: 40 }),
    kind: mysqlEnum("kind", ["percent", "fixed"]).notNull().default("percent"),
    /** Percent (1–100) or rupees per booking, depending on kind. */
    value: int("value", { unsigned: true }).notNull(),
    /** Upper limit in rupees for percent discounts. */
    maxAmount: int("max_amount", { unsigned: true }),
    scope: mysqlEnum("scope", ["all", "selected"]).notNull().default("all"),
    minTravellers: int("min_travellers", { unsigned: true }).notNull().default(1),
    startsOn: date("starts_on", { mode: "string" }),
    endsOn: date("ends_on", { mode: "string" }),
    usageLimit: int("usage_limit", { unsigned: true }),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .defaultNow()
      .onUpdateNow(),
  },
  (table) => [uniqueIndex("uniq_discounts_code").on(table.code)],
);

export const discountTours = mysqlTable(
  "discount_tours",
  {
    discountId: bigint("discount_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => discounts.id, { onDelete: "cascade" }),
    tourId: bigint("tour_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => tours.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.discountId, table.tourId] }),
    index("idx_discount_tours_tour").on(table.tourId),
  ],
);

/** Limits a discount to these departure dates. No rows means it applies to every date. */
export const discountDepartures = mysqlTable(
  "discount_departures",
  {
    discountId: bigint("discount_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => discounts.id, { onDelete: "cascade" }),
    departureId: bigint("departure_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => tourDepartures.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.discountId, table.departureId] }),
    index("idx_discount_departures_departure").on(table.departureId),
  ],
);

export type TourRow = typeof tours.$inferSelect;
export type DestinationRow = typeof destinations.$inferSelect;
export type ExperienceRow = typeof experiences.$inferSelect;
export type TestimonialRow = typeof testimonials.$inferSelect;
export type EnquiryRow = typeof enquiries.$inferSelect;
export type DepartureRow = typeof tourDepartures.$inferSelect;
export type BookingRow = typeof bookings.$inferSelect;
export type PaymentTransactionRow = typeof paymentTransactions.$inferSelect;
export type PaymentEventRow = typeof paymentEvents.$inferSelect;
export type DiscountRow = typeof discounts.$inferSelect;
export type UserRow = typeof users.$inferSelect;
export type AuthSessionRow = typeof authSessions.$inferSelect;

export const pages = mysqlTable(
  "pages",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    slug: varchar("slug", { length: 190 }).notNull(),
    title: varchar("title", { length: 190 }).notNull(),
    description: varchar("description", { length: 320 }).notNull().default(""),
    blocks: json("blocks").$type<PageBlock[]>().notNull(),
    published: tinyint("published").notNull().default(0),
    /** The page served at "/". Exactly one page carries it, and it cannot be deleted. */
    isLanding: tinyint("is_landing").notNull().default(0),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .defaultNow()
      .onUpdateNow(),
  },
  (table) => [uniqueIndex("uniq_pages_slug").on(table.slug)],
);

/** Admin notes on a booking request, shown as a timeline. */
export const bookingNotes = mysqlTable(
  "booking_notes",
  {
    id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
    bookingId: bigint("booking_id", { mode: "number", unsigned: true }).notNull(),
    body: text("body").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [index("idx_booking_notes_booking").on(table.bookingId)],
);

/**
 * Hotel library: hotels reused across packages. Packages keep a copy of the shared fields
 * (with libraryId); saving a library hotel rewrites those copies so every package stays in sync.
 */
export const libraryHotels = mysqlTable("library_hotels", {
  id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
  name: varchar("name", { length: 160 }).notNull(),
  location: varchar("location", { length: 120 }).notNull().default(""),
  stars: int("stars").notNull().default(0),
  description: text("description").notNull(),
  photos: json("photos").$type<string[]>().notNull(),
  /** Room categories a package can pick from. */
  roomTypes: json("room_types").$type<string[]>(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
});

export type LibraryHotelRow = typeof libraryHotels.$inferSelect;

/** Reusable blocks: pages reference them by id, so edits sync everywhere. */
export const savedBlocks = mysqlTable("saved_blocks", {
  id: bigint("id", { mode: "number", unsigned: true })
    .autoincrement()
    .primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  type: varchar("type", { length: 40 }).notNull(),
  data: json("data").$type<Record<string, unknown>>().notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at")
    .notNull()
    .defaultNow()
    .onUpdateNow(),
});

export type PageRow = typeof pages.$inferSelect;
export type SavedBlockRow = typeof savedBlocks.$inferSelect;

export const agentRegistrations = mysqlTable(
  "agent_registrations",
  {
    id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
    agency: varchar("agency", { length: 160 }).notNull(),
    contactName: varchar("contact_name", { length: 120 }).notNull(),
    email: varchar("email", { length: 190 }).notNull(),
    phone: varchar("phone", { length: 40 }).notNull(),
    city: varchar("city", { length: 80 }).notNull().default(""),
    state: varchar("state", { length: 80 }).notNull().default(""),
    agencyType: varchar("agency_type", { length: 40 }).notNull().default(""),
    yearsInBusiness: varchar("years_in_business", { length: 20 }).notNull().default(""),
    gstin: varchar("gstin", { length: 20 }).notNull().default(""),
    licence: varchar("licence", { length: 80 }).notNull().default(""),
    website: varchar("website", { length: 190 }).notNull().default(""),
    message: text("message"),
    status: mysqlEnum("status", ["new", "approved", "rejected"]).notNull().default("new"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    index("idx_agent_registrations_created_at").on(table.createdAt),
    index("idx_agent_registrations_status").on(table.status),
  ],
);

export type AgentRegistrationRow = typeof agentRegistrations.$inferSelect;

export const savedTours = mysqlTable(
  "saved_tours",
  {
    userId: bigint("user_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tourSlug: varchar("tour_slug", { length: 190 }).notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.tourSlug] })],
);
