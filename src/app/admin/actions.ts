"use server";

import { parseFaqs } from "@/lib/faqs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { count, eq, and, ne, inArray, isNull, sql } from "drizzle-orm";
import {
  adminConfigured,
  createAdminSession,
  destroyAdminSession,
  isAdminPassword,
  requireAdmin,
} from "@/lib/admin-auth";
import { dbErrorMessage, getDb, type AppDb } from "@/db";
import { FieldError, fieldOf, type ActionResult } from "@/lib/field-error";
import {
  bookings as bookingsTable,
  bookingNotes as bookingNotesTable,
  destinations as destinationsTable,
  discounts as discountsTable,
  discountTours as discountToursTable,
  discountDepartures as discountDeparturesTable,
  enquiries as enquiriesTable,
  experiences as experiencesTable,
  testimonials as testimonialsTable,
  tourDepartures as tourDeparturesTable,
  savedTours as savedToursTable,
  tours as toursTable,
  libraryHotels as libraryHotelsTable,
} from "@/db/schema";
import { readRichValues, type RichFields } from "@/lib/rich-fields";
import { parseContentBlocks, type ContentBlock } from "@/lib/content-blocks";
import { MAX_REVIEW_PHOTOS, mediaPathPattern } from "@/lib/media-path";
import { photoExists } from "@/lib/media";
import { slugify } from "@/lib/utils";
import type { Destination } from "@/data/destinations";
import { experienceIconLabels, type Experience } from "@/data/experiences";
import type { Testimonial } from "@/data/site";
import type { ItineraryBadge, ItineraryBadgeKind, Tour, TourStatus } from "@/data/tours";
import { isBadgeIconKey } from "@/lib/badge-icons";
import type { EnquiryStatus } from "@/lib/types";
import { parseTourCities } from "@/lib/tour-cities";
import { parseTourAddons } from "@/lib/addons";
import { parsePaymentPlans } from "@/lib/payment-plans";
import { parseTourHotels, withLibraryFields, type TourHotel } from "@/lib/tour-hotels";
import { toLibraryHotel } from "@/lib/hotel-library";
import { normalizeCode } from "@/lib/discounts";
import { parseItineraryDayFields } from "@/lib/itinerary-day";
import { isTierKey, tierLabels, type TourTier } from "@/lib/tour-tiers";
import { sendBookingStatusEmail } from "@/lib/booking-mail";
import { phoneProblem } from "@/lib/phone";
import {
  ensureContentSeeded,
  markContentSeeded,
  seedStaticContent,
  destinationValues,
  experienceValues,
  testimonialValues,
  tourValues,
} from "@/lib/seed";

const enquiryStatuses: EnquiryStatus[] = ["new", "contacted", "closed"];

function getString(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function coverPhoto(formData: FormData, existing?: string) {
  const image = getString(formData, "image");
  if (mediaPathPattern.test(image) || (image && image === existing)) return image;
  throw new FieldError("image", "Upload a cover photo.");
}

/** Library hotels always save with the library's current details; a deleted one stays as the package's own. */
async function withCurrentLibraryHotels(db: AppDb, hotels: TourHotel[]) {
  const ids = [...new Set(hotels.map((hotel) => hotel.libraryId).filter((id): id is number => Boolean(id)))];
  if (!ids.length) return hotels;
  const rows = await db.select().from(libraryHotelsTable).where(inArray(libraryHotelsTable.id, ids));
  return hotels.map((hotel) => {
    const row = rows.find((item) => item.id === hotel.libraryId);
    if (row) return withLibraryFields(hotel, toLibraryHotel(row));
    const own = { ...hotel };
    delete own.libraryId;
    return own;
  });
}

const MAX_GALLERY_PHOTOS = 24;

/** Banner photos posted by the package form: uploaded media paths only, no repeats. */
function parseGallery(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw || "[]");
    if (!Array.isArray(parsed)) return [];
    const urls = parsed.filter((url): url is string => typeof url === "string" && mediaPathPattern.test(url));
    return [...new Set(urls)].slice(0, MAX_GALLERY_PHOTOS);
  } catch {
    return [];
  }
}

async function requireSavedPhotos(cover: string, blocks: ContentBlock[] = [], extra: string[] = []) {
  const urls = [cover, ...extra, ...blocks.flatMap((block) =>
    block.type === "gallery" ? block.photos.map((photo) => photo.url) : [])];
  const ids = [...new Set(urls.filter((url) => mediaPathPattern.test(url)).map((url) => url.split("/").at(-1)!))];
  if (!ids.length) return;

  const found = await Promise.all(ids.map(photoExists));
  if (found.includes(false)) throw new FieldError("image", "A photo is missing. Upload it again before saving.");
}

function getNumber(formData: FormData, key: string, fallback = 0) {
  const value = Number(getString(formData, key));
  return Number.isFinite(value) ? value : fallback;
}

function getBoolean(formData: FormData, key: string) {
  return formData.get(key) === "on";
}

function getLines(formData: FormData, key: string) {
  return formData.getAll(key)
    .flatMap((value) => String(value).split("\n"))
    .map((line) => line.trim())
    .filter(Boolean);
}

function richText(formData: FormData, name: "description" | "summary" | "quote") {
  const info = readRichValues(formData, name)[0];
  return { text: formData.has(name + "Rich") ? info?.text ?? "" : getString(formData, name), editor: info?.editor };
}

function richList(formData: FormData, name: "highlights" | "inclusions" | "exclusions") {
  const items = readRichValues(formData, name);
  return {
    text: formData.has(name + "Rich") ? items.map((item) => item.text) : getLines(formData, name),
    editors: items.length ? items.map((item) => item.editor) : undefined,
  };
}

function updatedAliases(current: { slug: string; aliases: string[] | null }, slug: string) {
  return [...new Set([...(current.aliases ?? []), current.slug])].filter((alias) => alias !== slug);
}

function getList(formData: FormData, key: string) {
  return formData
    .getAll(key)
    .map((value) => String(value).trim())
    .filter(Boolean);
}

const itineraryBadgeKinds: ItineraryBadgeKind[] = [
  "meal",
  "stay",
  "travel",
  "experience",
  "leisure",
];

function parseItineraryBadges(raw: string): ItineraryBadge[] {
  if (!raw) return [];

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const badges: ItineraryBadge[] = [];

    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const candidate = item as { label?: unknown; kind?: unknown; icon?: unknown };
      const label =
        typeof candidate.label === "string"
          ? candidate.label.trim().slice(0, 40)
          : "";
      const kind = candidate.kind as ItineraryBadgeKind;

      if (!label || !itineraryBadgeKinds.includes(kind)) continue;
      if (
        badges.some(
          (badge) => badge.label.toLowerCase() === label.toLowerCase(),
        )
      ) {
        continue;
      }

      badges.push(isBadgeIconKey(candidate.icon) ? { label, kind, icon: candidate.icon } : { label, kind });
      if (badges.length === 8) break;
    }

    return badges;
  } catch {
    return [];
  }
}

function parseId(value: string) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error("Invalid item id.");
  }
  return id;
}

function messageFor(error: unknown) {
  return dbErrorMessage(error);
}

function errorField(error: unknown) {
  const code = (error as { code?: string; cause?: { code?: string } }).code
    ?? (error as { cause?: { code?: string } }).cause?.code;
  return fieldOf(error) ?? (code === "ER_DUP_ENTRY" ? "slug" : undefined);
}

function withParam(path: string, key: string, value: string) {
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}${key}=${encodeURIComponent(value)}`;
}

function flashId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function fail(path: string, error: unknown): never {
  redirect(
    withParam(
      withParam(path, "error", messageFor(error)),
      "flash",
      flashId(),
    ),
  );
}

function succeed(path: string, notice: string): never {
  redirect(
    withParam(withParam(path, "notice", notice), "flash", flashId()),
  );
}

function requireDb(): AppDb {
  const db = getDb();
  if (!db) {
    throw new Error(
      "MySQL is not configured. Add DB_HOST and your credentials, then restart the app.",
    );
  }
  return db;
}

function pageSlug(formData: FormData, title: string) {
  const slug = getString(formData, "slug") || slugify(title);
  if (slug.length > 190 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new FieldError("slug", "Edit the page URL to use lowercase letters, numbers, and single hyphens.");
  }
  return slug;
}

function revalidateContent() {
  revalidatePath("/");
  revalidatePath("/tours");
  revalidatePath("/destinations");
  revalidatePath("/experiences");
  revalidatePath("/speciality-tours");
  revalidatePath("/tours/[slug]", "page");
  revalidatePath("/destinations/[slug]", "page");
  revalidatePath("/speciality-tours/[slug]", "page");
  revalidatePath("/sitemap.xml");
}

export async function loginAction(formData: FormData) {
  if (!adminConfigured()) {
    redirect(
      "/admin/login?error=" +
        encodeURIComponent(
          "ADMIN_PASSWORD and ADMIN_SESSION_SECRET must be configured.",
        ),
    );
  }

  if (!isAdminPassword(getString(formData, "password"))) {
    redirect(
      "/admin/login?error=" + encodeURIComponent("Incorrect password."),
    );
  }

  await createAdminSession();
  redirect("/admin");
}

export async function logoutAction() {
  await destroyAdminSession();
  redirect("/admin/login");
}

type TourSaveMode = "publish" | "draft";

function readItinerary(formData: FormData, prefix: string, strict: boolean) {
  const days = formData.getAll(`${prefix}itineraryDay`).map(String);
  const itineraryTitles = formData.getAll(`${prefix}itineraryTitle`).map(String);
  const itineraryBadges = formData.getAll(`${prefix}itineraryBadges`).map(String);
  const itineraryFields = formData.getAll(`${prefix}itineraryFields`).map(String);
  return itineraryTitles.flatMap((rawTitle, index) => {
    const title = rawTitle.trim();
    const fields = parseItineraryDayFields(itineraryFields[index] ?? "");
    const badges = parseItineraryBadges(itineraryBadges[index] ?? "");
    if (!title) {
      const hasContent = Object.values(fields).some((value) => Array.isArray(value) ? value.length : Boolean(value));
      if (strict && (hasContent || badges.length)) throw new FieldError(`${prefix}itineraryTitle`, `Add a title for itinerary day ${index + 1}.`);
      return [];
    }
    return [{
      day: Number(days[index]) || index + 1,
      title,
      ...fields,
      badges,
      manualBadges: itineraryBadges[index] !== "",
    }];
  });
}

/** Private tours: Deluxe and Premium from the `tier_<key>_` fields. */
async function readTiers(db: AppDb, formData: FormData, strict: boolean): Promise<TourTier[]> {
  const tiers: TourTier[] = [];
  for (const key of ["deluxe", "premium"] as const) {
    const prefix = `tier_${key}_`;
    const enabled = getBoolean(formData, `${prefix}enabled`);
    const price = Math.max(0, Math.round(getNumber(formData, `${prefix}price`)));
    if (strict && enabled && !price) throw new FieldError(`${prefix}price`, `Add a price for the ${tierLabels[key]} tier, or switch it off.`);
    const optional = (name: string) => {
      const raw = getString(formData, `${prefix}${name}`);
      const value = raw ? Number(raw) : NaN;
      return Number.isFinite(value) ? Math.max(0, Math.round(value)) : undefined;
    };
    tiers.push({
      key, enabled, price,
      childPrice: optional("childPrice"),
      oldPrice: optional("oldPrice"),
      itinerary: readItinerary(formData, prefix, strict && enabled),
      hotels: await withCurrentLibraryHotels(db, parseTourHotels(getString(formData, `${prefix}hotels`))),
      inclusions: getList(formData, `${prefix}inclusions`),
      exclusions: getList(formData, `${prefix}exclusions`),
    });
  }
  return tiers;
}

/** Read the package form. Drafts may leave out the destination, cover photo and departure cities. */
async function readTourForm(db: AppDb, formData: FormData, id: string, mode: TourSaveMode) {
  const strict = mode === "publish";
  const title = getString(formData, "title");
  if (!title) throw new FieldError("title", strict ? "Package title is required." : "Give the package a title to save a draft.");
  const destinationSlug = getString(formData, "destinationSlug");
  if (strict && !destinationSlug) throw new FieldError("destinationSlug", "Choose a destination.");

  const itinerary = readItinerary(formData, "", strict);
  const tourType = getString(formData, "tourType") === "private" ? "private" : "group";

  const oldPriceRaw = getString(formData, "oldPrice");
  const oldPrice = oldPriceRaw ? Number(oldPriceRaw) : undefined;
  const childPriceRaw = getString(formData, "childPrice");
  const childPrice = childPriceRaw ? Number(childPriceRaw) : undefined;
  const badge = getString(formData, "badge");
  const departureCities = parseTourCities(
    getString(formData, "departureCities"),
  );

  if (strict && !departureCities.length) {
    throw new FieldError("departureCities", "Add at least one departure city.");
  }
  const addons = parseTourAddons(getString(formData, "addons"));
  const paymentPlans = parsePaymentPlans(getString(formData, "paymentPlans"));
  const hotels = await withCurrentLibraryHotels(db, parseTourHotels(getString(formData, "hotels")));
  const gallery = parseGallery(getString(formData, "gallery"));
  const mobileImageInput = getString(formData, "mobileImage");
  const mobileImage = mediaPathPattern.test(mobileImageInput) ? mobileImageInput : undefined;
  const optionalPhoto = (name: string) => {
    const value = getString(formData, name);
    return mediaPathPattern.test(value) ? value : undefined;
  };
  const pdfCover = optionalPhoto("pdfCover");
  const pdfBackImage = optionalPhoto("pdfBackImage");
  // Kept for group tours too, so switching a package to Group never wipes its tiers.
  const tiers = await readTiers(db, formData, strict && tourType === "private");

  await ensureContentSeeded(db);
  const [existing] = id ? await db.select({
    image: toursTable.image, destinationSlug: toursTable.destinationSlug, destinationName: toursTable.destinationName,
    region: toursTable.region, status: toursTable.status, deletedAt: toursTable.deletedAt,
  }).from(toursTable).where(eq(toursTable.id, parseId(id))).limit(1) : [];
  if (id && !existing) throw new Error("Package not found.");
  if (existing?.deletedAt) throw new Error(deletedTourMessage);
  const [destination] = destinationSlug ? await db.select({
    name: destinationsTable.name, region: destinationsTable.region,
  }).from(destinationsTable).where(eq(destinationsTable.slug, destinationSlug)).limit(1) : [];
  const legacyDestination = existing?.destinationSlug === destinationSlug ? existing : undefined;
  if (destinationSlug && !destination && !legacyDestination) throw new FieldError("destinationSlug", "Choose an existing destination.");
  const image = getString(formData, "image");
  const summary = richText(formData, "summary");
  const highlights = richList(formData, "highlights");
  const inclusions = richList(formData, "inclusions");
  const exclusions = richList(formData, "exclusions");
  const data: Tour = {
    slug: pageSlug(formData, title),
    title,
    destinationSlug,
    destinationName: destination?.name ?? legacyDestination?.destinationName ?? "",
    region: destination?.region ?? legacyDestination?.region ?? "India",
    experiences: getList(formData, "experiences"),
    image: strict || image ? coverPhoto(formData, existing?.image) : "",
    contentBlocks: parseContentBlocks(getString(formData, "contentBlocks")),
    nights: getNumber(formData, "nights"),
    days: getNumber(formData, "days"),
    price: getNumber(formData, "price"),
    childPrice: Number.isFinite(childPrice) ? childPrice : undefined,
    oldPrice: Number.isFinite(oldPrice) ? oldPrice : undefined,
    rating: getNumber(formData, "rating", 4.8),
    reviews: getNumber(formData, "reviews"),
    badge: badge || undefined,
    departure: "", // Shown on cards from departure dates (see loadTours), not edited here.
    groupSize: getString(formData, "groupSize"),
    bookingCutoffDays: Math.min(365, Math.max(0, Math.floor(getNumber(formData, "bookingCutoffDays")) || 0)),
    tourType,
    tiers,
    pdfCover,
    pdfBackImage,
    summary: summary.text,
    highlights: highlights.text,
    inclusions: inclusions.text,
    exclusions: exclusions.text,
    itinerary,
    departureCities,
    addons,
    paymentPlans,
    hotels,
    gallery,
    mobileImage,
    faqs: getBoolean(formData, "ownFaqs") ? parseFaqs(getString(formData, "faqs")) : undefined,
    hideFaqs: getBoolean(formData, "hideFaqs"),
    hideTestimonial: getBoolean(formData, "hideTestimonial"),
    testimonialId: Number(getString(formData, "testimonialId")) || undefined,
    featured: getBoolean(formData, "featured"),
    featuredWidth: ["two", "full"].includes(getString(formData, "featuredWidth")) ? (getString(formData, "featuredWidth") as "two" | "full") : "normal",
    richFields: { summary: summary.editor, highlights: highlights.editors, inclusions: inclusions.editors, exclusions: exclusions.editors } satisfies RichFields,
  };

  await requireSavedPhotos(data.image, data.contentBlocks ?? [],
    [...hotels.flatMap((hotel) => hotel.photos), ...itinerary.flatMap((day) => day.photos ?? []), ...gallery, ...(mobileImage ? [mobileImage] : []),
      ...tiers.flatMap((tier) => [...tier.hotels.flatMap((hotel) => hotel.photos), ...tier.itinerary.flatMap((day) => day.photos ?? [])]),
      ...(pdfCover ? [pdfCover] : []), ...(pdfBackImage ? [pdfBackImage] : [])]);
  return { data, status: existing?.status };
}

const deletedTourMessage = "This package was deleted and can no longer be edited. Restore it first.";

/** Deleted packages are read-only: every edit path calls this first. */
async function requireEditableTour(db: AppDb, where: { id: number } | { slug: string }) {
  const [tour] = await db.select({ id: toursTable.id, slug: toursTable.slug, deletedAt: toursTable.deletedAt }).from(toursTable)
    .where("id" in where ? eq(toursTable.id, where.id) : eq(toursTable.slug, where.slug)).limit(1);
  if (!tour) throw new Error("Package not found.");
  if (tour.deletedAt) throw new Error(deletedTourMessage);
  return tour;
}

/** A deleted package gives up its slug so a new package can use it: `kashmir` becomes `kashmir-deleted-17`. */
function deletedSlug(slug: string, id: number) {
  const suffix = `-deleted-${id}`;
  return `${slug.slice(0, 190 - suffix.length)}${suffix}`;
}

function originalSlug(slug: string, id: number) {
  return slug.replace(new RegExp(`-deleted-${id}$`), "");
}

/**
 * Save the package form.
 * - publish: writes the package and makes a new or draft package live (archived ones stay archived).
 * - draft: a new or unpublished package is saved as a draft; a live package keeps its
 *   published content and the edits are held as pending changes until they are published.
 */
async function persistTour(formData: FormData, mode: TourSaveMode) {
  const db = requireDb();
  const id = getString(formData, "id");
  const { data, status } = await readTourForm(db, formData, id, mode);

  if (mode === "draft" && status === "published") {
    await db.update(toursTable).set({ pendingChanges: { savedAt: Date.now(), tour: data } })
      .where(eq(toursTable.id, parseId(id)));
    return { id, pending: true, wentLive: false };
  }

  const nextStatus = mode === "draft" ? (status === "archived" ? "archived" : "draft") : (status === "archived" ? "archived" : "published");
  if (!id) {
    const [created] = await db.insert(toursTable).values({ ...tourValues(data), status: nextStatus }).$returningId();
    return { id: String(created.id), pending: false, wentLive: nextStatus === "published" };
  }

  const numericId = parseId(id);
  await db.transaction(async (tx) => {
    const [current] = await tx.select({ slug: toursTable.slug, aliases: toursTable.urlAliases }).from(toursTable)
      .where(eq(toursTable.id, numericId)).for("update");
    if (!current) throw new Error("Package not found.");
    await tx.update(toursTable).set({
      ...tourValues(data), status: nextStatus, pendingChanges: null, urlAliases: updatedAliases(current, data.slug),
    }).where(eq(toursTable.id, numericId));
    if (current.slug !== data.slug) {
      await tx.update(tourDeparturesTable).set({ tourSlug: data.slug }).where(eq(tourDeparturesTable.tourSlug, current.slug));
      await tx.update(bookingsTable).set({ tourSlug: data.slug }).where(eq(bookingsTable.tourSlug, current.slug));
    }
  });
  return { id, pending: false, wentLive: nextStatus === "published" && status !== "published" };
}

export async function saveTourAction(formData: FormData) {
  await requireAdmin();
  const mode: TourSaveMode = getString(formData, "intent") === "draft" ? "draft" : "publish";
  let saved: Awaited<ReturnType<typeof persistTour>>;

  try {
    saved = await persistTour(formData, mode);
  } catch (error) {
    return { error: messageFor(error), field: errorField(error) };
  }

  if (mode === "draft") {
    succeed(`/admin/tours/${saved.id}/edit`, saved.pending
      ? "Draft saved. The live package is unchanged until you save changes."
      : "Draft saved. It stays off the website until you publish it.");
  }
  revalidateContent();
  succeed(`/admin/tours/${saved.id}`, saved.wentLive ? "Package published. It is live on the website." : "Package updated.");
}

export type AutosaveResult = { id?: string; savedAt?: number; error?: string };

/** Background save from the package editor. Behaves like "Save draft" but never redirects. */
export async function autosaveTourAction(formData: FormData): Promise<AutosaveResult> {
  await requireAdmin();
  try {
    const saved = await persistTour(formData, "draft");
    return { id: saved.id, savedAt: Date.now() };
  } catch (error) {
    return { error: messageFor(error) };
  }
}

/** Discard edits held as pending changes on a live package. */
export async function discardTourDraftAction(formData: FormData) {
  await requireAdmin();
  const id = getString(formData, "id");
  try {
    const db = requireDb();
    await requireEditableTour(db, { id: parseId(id) });
    await db.update(toursTable).set({ pendingChanges: null }).where(eq(toursTable.id, parseId(id)));
  } catch (error) {
    fail(`/admin/tours/${id}/edit`, error);
  }
  succeed(`/admin/tours/${id}/edit`, "Draft changes discarded.");
}

/**
 * Delete a package. Always a soft delete: the package is hidden from the website and admin lists,
 * read-only, and its slug is freed for reuse. Departure dates nobody booked are removed with it;
 * dates that have bookings are kept (under the renamed slug) so travellers still see the trip in
 * their account and admins still see it on the booking. Restore brings the package back.
 */
export async function deleteTourAction(formData: FormData) {
  await requireAdmin();
  let keptDates = 0;

  try {
    const db = requireDb();
    const numericId = parseId(getString(formData, "id"));
    await db.transaction(async (tx) => {
      const [tour] = await tx.select({ slug: toursTable.slug, deletedAt: toursTable.deletedAt }).from(toursTable)
        .where(eq(toursTable.id, numericId)).for("update");
      if (!tour) throw new Error("Package not found.");
      if (tour.deletedAt) throw new Error("This package is already deleted.");
      const slug = deletedSlug(tour.slug, numericId);
      const departures = await tx.select({ id: tourDeparturesTable.id }).from(tourDeparturesTable)
        .where(eq(tourDeparturesTable.tourSlug, tour.slug));
      const booked = new Set((await tx.select({ departureId: bookingsTable.departureId }).from(bookingsTable)
        .where(eq(bookingsTable.tourSlug, tour.slug))).map((row) => row.departureId));
      const unbooked = departures.map((row) => row.id).filter((id) => !booked.has(id));
      keptDates = departures.length - unbooked.length;
      if (unbooked.length) await tx.delete(tourDeparturesTable).where(inArray(tourDeparturesTable.id, unbooked));
      await tx.update(toursTable).set({ deletedAt: new Date(), status: "archived", featured: 0, pendingChanges: null, slug })
        .where(eq(toursTable.id, numericId));
      await tx.update(tourDeparturesTable).set({ tourSlug: slug }).where(eq(tourDeparturesTable.tourSlug, tour.slug));
      await tx.update(bookingsTable).set({ tourSlug: slug }).where(eq(bookingsTable.tourSlug, tour.slug));
      await tx.delete(savedToursTable).where(eq(savedToursTable.tourSlug, tour.slug));
    });
  } catch (error) {
    fail("/admin/tours", error);
  }

  revalidateContent();
  succeed("/admin/tours", keptDates
    ? "Package deleted. Dates with bookings are kept read-only for travellers and your records."
    : "Package deleted. You can restore it from the deleted list.");
}

/** Bring a soft-deleted package back as an archived draft, taking its old slug back when it is still free. */
export async function restoreTourAction(formData: FormData) {
  await requireAdmin();
  const id = getString(formData, "id");
  let renamed = false;

  try {
    const db = requireDb();
    const numericId = parseId(id);
    await db.transaction(async (tx) => {
      const [tour] = await tx.select({ slug: toursTable.slug, deletedAt: toursTable.deletedAt }).from(toursTable)
        .where(eq(toursTable.id, numericId)).for("update");
      if (!tour) throw new Error("Package not found.");
      if (!tour.deletedAt) throw new Error("This package is not deleted.");
      const wanted = originalSlug(tour.slug, numericId);
      const [taken] = wanted === tour.slug ? [] : await tx.select({ id: toursTable.id }).from(toursTable)
        .where(eq(toursTable.slug, wanted)).limit(1);
      const slug = taken ? tour.slug : wanted;
      renamed = Boolean(taken);
      await tx.update(toursTable).set({ deletedAt: null, status: "archived", slug }).where(eq(toursTable.id, numericId));
      if (slug !== tour.slug) {
        await tx.update(tourDeparturesTable).set({ tourSlug: slug }).where(eq(tourDeparturesTable.tourSlug, tour.slug));
        await tx.update(bookingsTable).set({ tourSlug: slug }).where(eq(bookingsTable.tourSlug, tour.slug));
      }
    });
  } catch (error) {
    fail("/admin/tours?status=deleted", error);
  }

  revalidateContent();
  succeed(`/admin/tours/${id}`, renamed
    ? "Package restored as archived. Its old URL is used by another package, so give it a new one before publishing."
    : "Package restored as archived. Publish it when it is ready.");
}

/** Copy a package as a new draft (departures and bookings stay with the original), then open it for editing. */
export async function duplicateTourAction(formData: FormData) {
  await requireAdmin();
  let copyId = 0;

  try {
    const db = requireDb();
    const [source] = await db.select().from(toursTable)
      .where(eq(toursTable.id, parseId(getString(formData, "id")))).limit(1);
    if (!source) throw new Error("Package not found.");
    const base = `${originalSlug(source.slug, Number(source.id)).replace(/-copy(?:-\d+)?$/, "")}-copy`.slice(0, 180);
    const taken = new Set((await db.select({ slug: toursTable.slug }).from(toursTable)
      .where(sql`${toursTable.slug} LIKE ${`${base}%`}`)).map((row) => row.slug));
    let slug = base;
    for (let n = 2; taken.has(slug); n += 1) slug = `${base}-${n}`;
    const copy: Omit<typeof source, "id" | "createdAt" | "updatedAt"> & Partial<typeof source> = { ...source };
    delete copy.id; delete copy.createdAt; delete copy.updatedAt;
    const [created] = await db.insert(toursTable).values({
      ...copy, slug, title: `${source.title} (copy)`.slice(0, 190),
      urlAliases: null, featured: 0, status: "draft", pendingChanges: null,
    }).$returningId();
    copyId = Number(created.id);
  } catch (error) {
    fail("/admin/tours", error);
  }

  succeed(`/admin/tours/${copyId}/edit`, "Package duplicated as a draft. Edit it, then publish.");
}

const tourStatusNotices: Record<TourStatus, string> = {
  published: "Package published. It is live on the website.",
  draft: "Package unpublished. It is now a draft.",
  archived: "Package archived. It is hidden from the website.",
};

/** Move a package between draft, published and archived. Publishing checks the package is complete. */
export async function setTourStatusAction(formData: FormData) {
  await requireAdmin();
  const id = getString(formData, "id");
  const status = getString(formData, "status") as TourStatus;
  const back = getString(formData, "returnTo").startsWith("/admin/") ? getString(formData, "returnTo") : `/admin/tours/${id}`;

  try {
    if (!(status in tourStatusNotices)) throw new Error("Unknown package status.");
    const db = requireDb();
    const numericId = parseId(id);
    const [tour] = await db.select().from(toursTable).where(eq(toursTable.id, numericId)).limit(1);
    if (!tour) throw new Error("Package not found.");
    if (tour.deletedAt) throw new Error(deletedTourMessage);
    if (status === "published") {
      const missing = [
        !tour.destinationSlug && "a destination",
        !tour.image && "a cover photo",
        !tour.departureCities?.length && "a departure city",
      ].filter(Boolean);
      if (missing.length) throw new Error(`Add ${missing.join(", ")} before publishing.`);
    }
    await db.update(toursTable).set({ status }).where(eq(toursTable.id, numericId));
  } catch (error) {
    fail(back, error);
  }

  revalidateContent();
  succeed(back, tourStatusNotices[status]);
}

export async function persistDestinationAction(formData: FormData) {
  await requireAdmin();

  const id = getString(formData, "id");

  try {
    const db = requireDb();
    const name = getString(formData, "name");
    if (!name) throw new FieldError("name", "Destination name is required.");

    const [existingPhoto] = id ? await db.select({ image: destinationsTable.image })
      .from(destinationsTable).where(eq(destinationsTable.id, parseId(id))).limit(1) : [];
    if (id && !existingPhoto) throw new Error("Destination not found.");
    const description = richText(formData, "description");
    const highlights = richList(formData, "highlights");
    const data: Destination = {
      slug: pageSlug(formData, name),
      name,
      region:
        getString(formData, "region") === "International"
          ? "International"
          : "India",
      tagline: getString(formData, "tagline"),
      description: description.text,
      image: coverPhoto(formData, existingPhoto?.image),
      contentBlocks: parseContentBlocks(getString(formData, "contentBlocks")),
      bestTime: getString(formData, "bestTime"),
      highlights: highlights.text,
      richFields: { description: description.editor, highlights: highlights.editors } satisfies RichFields,
    };

    await requireSavedPhotos(data.image, data.contentBlocks);
    await ensureContentSeeded(db);

    if (id) {
      const numericId = parseId(id);
      await db.transaction(async (tx) => {
        const [current] = await tx.select({ slug: destinationsTable.slug, aliases: destinationsTable.urlAliases }).from(destinationsTable)
          .where(eq(destinationsTable.id, numericId)).for("update");
        if (!current) throw new Error("Destination not found.");
        await tx.update(destinationsTable).set({ ...destinationValues(data), urlAliases: updatedAliases(current, data.slug) }).where(eq(destinationsTable.id, numericId));
        await tx.update(toursTable).set({
          destinationSlug: data.slug, destinationName: data.name, region: data.region,
        }).where(eq(toursTable.destinationSlug, current.slug));
      });
    } else {
      await db.insert(destinationsTable).values(destinationValues(data));
    }
    revalidateContent();
    return { destination: { slug: data.slug, name: data.name, region: data.region } };
  } catch (error) {
    return { error: messageFor(error), field: errorField(error) };
  }

}

export async function saveDestinationAction(formData: FormData) {
  const result = await persistDestinationAction(formData);
  if (result.error) return { error: result.error, field: result.field };
  succeed("/admin/destinations", getString(formData, "id") ? "Destination updated." : "Destination added.");
}

export async function deleteDestinationAction(formData: FormData) {
  await requireAdmin();

  try {
    const db = requireDb();
    const numericId = parseId(getString(formData, "id"));
    const [destination] = await db
      .select({ slug: destinationsTable.slug })
      .from(destinationsTable)
      .where(eq(destinationsTable.id, numericId))
      .limit(1);

    if (!destination) throw new Error("Destination not found.");

    const [linked] = await db
      .select({ value: count() })
      .from(toursTable)
      .where(eq(toursTable.destinationSlug, destination.slug));

    if (Number(linked?.value ?? 0) > 0) {
      throw new Error(
        "This destination still has packages. Move or delete them first.",
      );
    }

    await db
      .delete(destinationsTable)
      .where(eq(destinationsTable.id, numericId));
  } catch (error) {
    fail("/admin/destinations", error);
  }

  revalidateContent();
  succeed("/admin/destinations", "Destination deleted.");
}

export async function persistExperienceAction(formData: FormData) {
  await requireAdmin();

  const id = getString(formData, "id");

  try {
    const db = requireDb();
    const title = getString(formData, "title");
    if (!title) throw new FieldError("title", "Experience title is required.");

    const icon = getString(formData, "icon");
    if (!Object.hasOwn(experienceIconLabels, icon)) throw new FieldError("icon", "Choose a valid icon.");

    const [existingPhoto] = id ? await db.select({ image: experiencesTable.image })
      .from(experiencesTable).where(eq(experiencesTable.id, parseId(id))).limit(1) : [];
    if (id && !existingPhoto) throw new Error("Experience not found.");
    const description = richText(formData, "description");
    const highlights = richList(formData, "highlights");
    const data: Experience = {
      slug: pageSlug(formData, title),
      title,
      shortTitle: getString(formData, "shortTitle") || title,
      description: description.text,
      image: coverPhoto(formData, existingPhoto?.image),
      contentBlocks: parseContentBlocks(getString(formData, "contentBlocks")),
      icon: icon as Experience["icon"],
      highlights: highlights.text,
      richFields: { description: description.editor, highlights: highlights.editors } satisfies RichFields,
    };

    await requireSavedPhotos(data.image, data.contentBlocks);
    await ensureContentSeeded(db);

    if (id) {
      const numericId = parseId(id);
      await db.transaction(async (tx) => {
        const [current] = await tx.select({ slug: experiencesTable.slug, aliases: experiencesTable.urlAliases }).from(experiencesTable)
          .where(eq(experiencesTable.id, numericId)).for("update");
        if (!current) throw new Error("Experience not found.");
        await tx.update(experiencesTable).set({ ...experienceValues(data), urlAliases: updatedAliases(current, data.slug) }).where(eq(experiencesTable.id, numericId));
        if (current.slug !== data.slug) {
          const linked = sql`JSON_SEARCH(${toursTable.experiences}, 'one', ${current.slug})`;
          await tx.update(toursTable)
            .set({ experiences: sql`JSON_SET(${toursTable.experiences}, JSON_UNQUOTE(${linked}), ${data.slug})` })
            .where(sql`${linked} IS NOT NULL`);
        }
      });
    } else {
      await db.insert(experiencesTable).values(experienceValues(data));
    }
    revalidateContent();
    return { experience: { slug: data.slug, title: data.title, shortTitle: data.shortTitle } };
  } catch (error) {
    return { error: messageFor(error), field: errorField(error) };
  }
}

export async function saveExperienceAction(formData: FormData) {
  const result = await persistExperienceAction(formData);
  if (result.error) return { error: result.error, field: result.field };
  succeed("/admin/experiences", getString(formData, "id") ? "Experience updated." : "Experience added.");
}

export async function deleteExperienceAction(formData: FormData) {
  await requireAdmin();

  try {
    const db = requireDb();
    const [result] = await db
      .delete(experiencesTable)
      .where(eq(experiencesTable.id, parseId(getString(formData, "id"))));
    if (!result.affectedRows) throw new Error("Experience not found.");
  } catch (error) {
    fail("/admin/experiences", error);
  }

  revalidateContent();
  succeed("/admin/experiences", "Experience deleted.");
}

export async function saveTestimonialAction(formData: FormData) {
  await requireAdmin();

  const id = getString(formData, "id");
  const backPath = id ? `/admin/testimonials/${id}` : "/admin/testimonials/new";

  try {
    const db = requireDb();
    const name = getString(formData, "name");
    if (!name) throw new Error("Guest name is required.");

    const quote = richText(formData, "quote");
    const data: Testimonial = {
      name,
      city: getString(formData, "city"),
      tour: getString(formData, "tour"),
      rating: getNumber(formData, "rating", 5),
      quote: quote.text,
      richFields: { quote: quote.editor } satisfies RichFields,
    };

    await ensureContentSeeded(db);

    // Google reviews post no photo fields, so theirs are left alone.
    const photos: { authorPhoto?: string | null; media?: Array<{ url: string }> } = {};
    if (formData.has("authorPhoto")) {
      const authorPhoto = getString(formData, "authorPhoto");
      photos.authorPhoto = mediaPathPattern.test(authorPhoto) ? authorPhoto : null;
      photos.media = parseGallery(getString(formData, "media"))
        .slice(0, MAX_REVIEW_PHOTOS).map((url) => ({ url }));
      await requireSavedPhotos(photos.authorPhoto ?? "", [], photos.media.map((item) => item.url));
    }

    if (id) {
      const numericId = parseId(id);
      const existing = await db
        .select({ id: testimonialsTable.id })
        .from(testimonialsTable)
        .where(eq(testimonialsTable.id, numericId))
        .limit(1);
      if (!existing.length) throw new Error("Testimonial not found.");

      await db
        .update(testimonialsTable)
        .set({ ...testimonialValues(data), ...photos })
        .where(eq(testimonialsTable.id, numericId));
    } else {
      await db.insert(testimonialsTable).values({ ...testimonialValues(data), ...photos });
    }
  } catch (error) {
    fail(backPath, error);
  }

  revalidateContent();
  succeed(
    "/admin/testimonials",
    id ? "Testimonial updated." : "Testimonial added.",
  );
}

export async function deleteTestimonialAction(formData: FormData) {
  await requireAdmin();

  try {
    const db = requireDb();
    const [result] = await db
      .delete(testimonialsTable)
      .where(eq(testimonialsTable.id, parseId(getString(formData, "id"))));
    if (!result.affectedRows) throw new Error("Testimonial not found.");
  } catch (error) {
    fail("/admin/testimonials", error);
  }

  revalidateContent();
  succeed("/admin/testimonials", "Testimonial deleted.");
}

export async function updateEnquiryStatusAction(formData: FormData) {
  await requireAdmin();
  const requested = getString(formData, "returnTo");
  const back = /^\/admin\/enquiries(?:\/\d+)?(?:\?|$)/.test(requested) ? requested : "/admin/enquiries";

  try {
    const db = requireDb();
    const status = getString(formData, "status") as EnquiryStatus;

    if (!enquiryStatuses.includes(status)) {
      throw new Error("Invalid enquiry status.");
    }

    const numericId = parseId(getString(formData, "id"));
    const existing = await db
      .select({ id: enquiriesTable.id })
      .from(enquiriesTable)
      .where(eq(enquiriesTable.id, numericId))
      .limit(1);
    if (!existing.length) throw new Error("Enquiry not found.");

    await db
      .update(enquiriesTable)
      .set({ status })
      .where(eq(enquiriesTable.id, numericId));
  } catch (error) {
    fail(back, error);
  }

  revalidatePath("/admin/enquiries");
  revalidatePath("/admin");
  succeed(back, "Enquiry status updated.");
}

/** Admin edits to an enquiry or newsletter signup. */
export async function saveEnquiryAction(formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  try {
    const db = requireDb();
    const numericId = parseId(getString(formData, "id"));
    const [before] = await db.select({ id: enquiriesTable.id, type: enquiriesTable.type }).from(enquiriesTable)
      .where(and(eq(enquiriesTable.id, numericId), ne(enquiriesTable.type, "collaboration"))).limit(1);
    if (!before) throw new Error("Enquiry not found.");

    const email = getString(formData, "email").toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new FieldError("email", "Enter a valid email address.");
    const phone = getString(formData, "phone").slice(0, 40);
    const phoneError = phoneProblem(phone);
    if (phoneError) throw new FieldError("phone", phoneError);
    const optional = (key: string, max: number) => getString(formData, key).slice(0, max) || null;
    const values: Partial<typeof enquiriesTable.$inferInsert> = {
      name: getString(formData, "name").slice(0, 120), email: email.slice(0, 190), phone,
    };
    if (before.type !== "newsletter") {
      const interest = getString(formData, "interest").replace(/[\r\n.]+/g, " ").trim().slice(0, 80);
      const message = getString(formData, "message");
      Object.assign(values, {
        tour: optional("tour", 190), destination: optional("destination", 80),
        travellers: optional("travellers", 20), travelMonth: optional("travelMonth", 40),
        message: (interest ? `Interested in: ${interest}. ${message}` : message).trim() || null,
      });
    }
    await db.update(enquiriesTable).set(values).where(eq(enquiriesTable.id, numericId));
  } catch (error) {
    return { error: messageFor(error), field: fieldOf(error) };
  }
  revalidatePath("/admin/enquiries");
  revalidatePath("/admin");
  return { error: "" };
}

export async function deleteEnquiryAction(formData: FormData) {
  await requireAdmin();
  const requested = getString(formData, "returnTo");
  const back = /^\/admin\/enquiries(?:\?|$)/.test(requested) ? requested : "/admin/enquiries";

  try {
    const db = requireDb();
    const numericId = parseId(getString(formData, "id"));
    const [existing] = await db.select({ id: enquiriesTable.id }).from(enquiriesTable)
      .where(eq(enquiriesTable.id, numericId)).limit(1);
    if (!existing) throw new Error("Enquiry not found.");
    await db.delete(enquiriesTable).where(eq(enquiriesTable.id, numericId));
  } catch (error) {
    fail(back, error);
  }

  revalidatePath("/admin/enquiries");
  revalidatePath("/admin");
  succeed(back, "Enquiry deleted.");
}

function collaborationsBackPath(formData: FormData) {
  const requested = getString(formData, "returnTo");
  return /^\/admin\/collaborations(?:\/\d+)?(?:\?|$)/.test(requested)
    ? requested
    : "/admin/collaborations";
}

export async function updateCollaborationStatusAction(formData: FormData) {
  await requireAdmin();
  const back = collaborationsBackPath(formData);

  try {
    const db = requireDb();
    const status = getString(formData, "status") as EnquiryStatus;
    if (!enquiryStatuses.includes(status)) throw new Error("Invalid request status.");

    const numericId = parseId(getString(formData, "id"));
    const [existing] = await db
      .select({ id: enquiriesTable.id, type: enquiriesTable.type })
      .from(enquiriesTable)
      .where(eq(enquiriesTable.id, numericId))
      .limit(1);
    if (!existing || existing.type !== "collaboration") throw new Error("Collaboration request not found.");

    await db.update(enquiriesTable).set({ status }).where(eq(enquiriesTable.id, numericId));
  } catch (error) {
    fail(back, error);
  }

  revalidatePath("/admin/collaborations");
  revalidatePath("/admin");
  succeed(back, "Collaboration status updated.");
}

export async function deleteCollaborationAction(formData: FormData) {
  await requireAdmin();
  const back = collaborationsBackPath(formData);

  try {
    const db = requireDb();
    const numericId = parseId(getString(formData, "id"));
    const [existing] = await db
      .select({ id: enquiriesTable.id, type: enquiriesTable.type })
      .from(enquiriesTable)
      .where(eq(enquiriesTable.id, numericId))
      .limit(1);
    if (!existing || existing.type !== "collaboration") throw new Error("Collaboration request not found.");
    await db.delete(enquiriesTable).where(eq(enquiriesTable.id, numericId));
  } catch (error) {
    fail(back, error);
  }

  revalidatePath("/admin/collaborations");
  revalidatePath("/admin");
  succeed(back, "Collaboration request deleted.");
}

export async function seedContentAction() {
  await requireAdmin();

  try {
    const db = requireDb();
    await seedStaticContent(db);
    await markContentSeeded(db);
  } catch (error) {
    fail("/admin", error);
  }

  revalidateContent();
  succeed("/admin", "Starter content imported.");
}

const bookingStatuses = ["pending", "confirmed", "cancelled"] as const;

function bookingsBackPath(formData: FormData) {
  const returnTo = getString(formData, "returnTo");
  return /^\/admin\/bookings(?:[/?]|$)/.test(returnTo) ? returnTo : "/admin/bookings";
}

function departuresBackPath(formData: FormData) {
  const returnTo = getString(formData, "returnTo");
  if (/^\/admin\/departures(?:[/?]|$)/.test(returnTo)) return returnTo;
  const slug = getString(formData, "tourSlug");
  return slug ? `/admin/departures?tour=${encodeURIComponent(slug)}` : "/admin/departures";
}

export async function saveDepartureAction(formData: FormData) {
  await requireAdmin();

  const id = getString(formData, "id");
  const tourSlug = getString(formData, "tourSlug");
  const backPath = departuresBackPath(formData);

  let message = "Departure updated.";

  try {
    const db = requireDb();
    const dates = [
      ...new Set(
        formData
          .getAll("startDate")
          .map((value) => String(value).trim())
          .filter(Boolean),
      ),
    ].sort();
    const price = getNumber(formData, "price");
    const capacity = getNumber(formData, "capacity", 20);
    const note = getString(formData, "note");
    const bookingOpensOn = getString(formData, "bookingOpensOn") || null;
    const bookingPaused = getBoolean(formData, "bookingPaused");
    if (tourSlug) {
      const [tour] = await db.select({ deletedAt: toursTable.deletedAt }).from(toursTable).where(eq(toursTable.slug, tourSlug)).limit(1);
      if (tour?.deletedAt) throw new Error(deletedTourMessage);
    }

    if (!tourSlug) throw new FieldError("tourSlug", "Choose a tour package first.");
    if (bookingOpensOn && (!/^\d{4}-\d{2}-\d{2}$/.test(bookingOpensOn) || bookingOpensOn > dates[dates.length - 1])) {
      throw new FieldError("bookingOpensOn", "Bookings must open on or before the departure date.");
    }
    if (!dates.length) throw new FieldError("startDate", "Choose at least one departure date.");
    if (dates.some((startDate) => {
      const date = new Date(`${startDate}T00:00:00Z`);
      return !/^\d{4}-\d{2}-\d{2}$/.test(startDate)
        || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== startDate;
    })) {
      throw new FieldError("startDate", "Choose valid departure dates.");
    }
    if (price <= 0) throw new FieldError("price", "Price must be greater than zero.");
    if (capacity <= 0) throw new FieldError("capacity", "Seats per date must be at least 1.");

    await ensureContentSeeded(db);

    if (id) {
      const numericId = parseId(id);
      const [existing] = await db
        .select({ id: tourDeparturesTable.id, tourSlug: tourDeparturesTable.tourSlug, startDate: tourDeparturesTable.startDate })
        .from(tourDeparturesTable)
        .where(eq(tourDeparturesTable.id, numericId))
        .limit(1);
      if (existing?.tourSlug !== tourSlug) throw new Error("Departure not found.");
      if (existing.startDate !== dates[0]) {
        const [duplicate] = await db.select({ id: tourDeparturesTable.id }).from(tourDeparturesTable)
          .where(and(eq(tourDeparturesTable.tourSlug, tourSlug), eq(tourDeparturesTable.startDate, dates[0]))).limit(1);
        if (duplicate) throw new FieldError("startDate", "That date is already scheduled for this package.");
      }

      await db
        .update(tourDeparturesTable)
        .set({
          tourSlug,
          startDate: dates[0],
          price,
          capacity,
          note: note || null,
          bookingOpensOn,
          bookingPaused,
        })
        .where(eq(tourDeparturesTable.id, numericId));

      message = "Departure updated.";
    } else {
      const [tour] = await db.select({ id: toursTable.id }).from(toursTable).where(eq(toursTable.slug, tourSlug)).limit(1);
      if (!tour) throw new FieldError("tourSlug", "Choose an existing package.");
      const existingRows = await db
        .select({ startDate: tourDeparturesTable.startDate })
        .from(tourDeparturesTable)
        .where(eq(tourDeparturesTable.tourSlug, tourSlug));
      const existingDates = new Set(
        existingRows.map((row) => String(row.startDate)),
      );
      const datesToAdd = dates.filter(
        (startDate) => !existingDates.has(startDate),
      );

      if (!datesToAdd.length) {
        throw new FieldError("startDate", "Those dates already exist for this tour.");
      }

      await db.insert(tourDeparturesTable).values(
        datesToAdd.map((startDate) => ({
          tourSlug,
          startDate,
          price,
          capacity,
          note: note || null,
          bookingOpensOn,
          bookingPaused,
        })),
      );

      const skipped = dates.length - datesToAdd.length;
      message = `${
        datesToAdd.length === 1
          ? "Departure added"
          : `${datesToAdd.length} departures added`
      }.${
        skipped
          ? ` ${skipped} already existed and ${
              skipped === 1 ? "was" : "were"
            } skipped.`
          : ""
      }`;
    }
  } catch (error) {
    return { error: messageFor(error), field: errorField(error) };
  }

  revalidatePath(`/tours/${tourSlug}`);
  revalidatePath("/admin/departures");
  revalidatePath("/admin/bookings");
  succeed(backPath, message);
}

/** Pause or resume online booking for one departure without opening the editor. */
export async function setDeparturePausedAction(formData: FormData) {
  await requireAdmin();
  const backPath = departuresBackPath(formData);
  const paused = getBoolean(formData, "paused");
  let tourSlug = "";
  try {
    const db = requireDb();
    const numericId = parseId(getString(formData, "id"));
    const [departure] = await db.select({ tourSlug: tourDeparturesTable.tourSlug }).from(tourDeparturesTable)
      .where(eq(tourDeparturesTable.id, numericId)).limit(1);
    if (!departure) throw new Error("Departure not found.");
    await requireEditableTour(db, { slug: departure.tourSlug });
    tourSlug = departure.tourSlug;
    await db.update(tourDeparturesTable).set({ bookingPaused: paused }).where(eq(tourDeparturesTable.id, numericId));
  } catch (error) {
    fail(backPath, error);
  }
  revalidatePath(`/tours/${tourSlug}`);
  revalidatePath("/admin/departures");
  succeed(backPath, paused ? "Bookings paused for this date." : "Bookings resumed for this date.");
}

export async function deleteDepartureAction(formData: FormData) {
  await requireAdmin();

  const backPath = departuresBackPath(formData);

  try {
    const db = requireDb();
    const numericId = parseId(getString(formData, "id"));

    const [departure] = await db
      .select({
        tourSlug: tourDeparturesTable.tourSlug,
      })
      .from(tourDeparturesTable)
      .where(eq(tourDeparturesTable.id, numericId))
      .limit(1);
    if (!departure) throw new Error("Departure not found.");
    const [owner] = await db.select({ id: toursTable.id }).from(toursTable)
      .where(eq(toursTable.slug, departure.tourSlug)).limit(1);
    // A date whose package no longer exists is an orphan: let it be deleted.
    if (owner) await requireEditableTour(db, { slug: departure.tourSlug });

    const [activeBookings] = await db
      .select({ value: count() })
      .from(bookingsTable)
      .where(
        and(
          eq(bookingsTable.departureId, numericId),
          ne(bookingsTable.status, "cancelled"),
        ),
      );
    if (Number(activeBookings?.value ?? 0) > 0) {
      throw new Error(
        "This departure has bookings. Cancel them before deleting the date.",
      );
    }

    await db
      .delete(tourDeparturesTable)
      .where(eq(tourDeparturesTable.id, numericId));

    revalidatePath(`/tours/${departure.tourSlug}`);
  } catch (error) {
    fail(backPath, error);
  }

  revalidatePath("/admin/departures");
  revalidatePath("/admin/bookings");
  succeed(backPath, "Departure deleted.");
}

export async function updateBookingStatusAction(formData: FormData) {
  await requireAdmin();

  const backPath = bookingsBackPath(formData);

  try {
    const db = requireDb();
    const status = getString(formData, "status") as (typeof bookingStatuses)[number];

    if (!bookingStatuses.includes(status)) {
      throw new Error("Invalid booking status.");
    }

    const numericId = parseId(getString(formData, "id"));
    const [before] = await db.select().from(bookingsTable).where(eq(bookingsTable.id, numericId)).limit(1);
    if (!before) throw new Error("Booking not found.");
    await db
      .update(bookingsTable)
      .set({ status })
      .where(eq(bookingsTable.id, numericId));
    if (before.status !== status) {
      await sendBookingStatusEmail({ ...before, id: Number(before.id), status, travellers: Number(before.travellers), children: before.children,
        amount: Number(before.amount), paidAmount: Number(before.paidAmount) }).catch(() => false);
    }
  } catch (error) {
    fail(backPath, error);
  }

  revalidatePath("/admin/bookings");
  revalidatePath("/admin/departures");
  succeed(backPath, "Booking status updated.");
}

export async function deleteBookingAction(formData: FormData) {
  await requireAdmin();

  const backPath = bookingsBackPath(formData);

  try {
    const db = requireDb();
    const [booking] = await db
      .select({ tourSlug: bookingsTable.tourSlug })
      .from(bookingsTable)
      .where(eq(bookingsTable.id, parseId(getString(formData, "id"))))
      .limit(1);
    if (!booking) throw new Error("Booking not found.");

    await db
      .delete(bookingsTable)
      .where(eq(bookingsTable.id, parseId(getString(formData, "id"))));
    await db.delete(bookingNotesTable).where(eq(bookingNotesTable.bookingId, parseId(getString(formData, "id"))));

    revalidatePath(`/tours/${booking.tourSlug}`);
  } catch (error) {
    fail(backPath, error);
  }

  revalidatePath("/admin/bookings");
  revalidatePath("/admin/departures");
  succeed(backPath, "Booking deleted.");
}

/** Adds a note to a booking request's timeline. Returns it, so the page can show it without reloading. */
export async function addBookingNoteAction(bookingId: string, text: string):
  Promise<{ error: string; note?: { _id: string; body: string; createdAt: number } }> {
  await requireAdmin();
  try {
    const body = text.trim().slice(0, 5000);
    if (!body) throw new Error("Write a note first.");
    const db = requireDb();
    const [booking] = await db.select({ id: bookingsTable.id }).from(bookingsTable).where(eq(bookingsTable.id, parseId(bookingId))).limit(1);
    if (!booking) throw new Error("Booking not found.");
    const [result] = await db.insert(bookingNotesTable).values({ bookingId: booking.id, body });
    return { error: "", note: { _id: String(result.insertId), body, createdAt: Date.now() } };
  } catch (error) {
    return { error: messageFor(error) };
  }
}

export async function deleteBookingNoteAction(bookingId: string, id: string): Promise<{ error: string }> {
  await requireAdmin();
  try {
    await requireDb().delete(bookingNotesTable).where(and(
      eq(bookingNotesTable.id, parseId(id)), eq(bookingNotesTable.bookingId, parseId(bookingId))));
    return { error: "" };
  } catch (error) {
    return { error: messageFor(error) };
  }
}

/** Admin edits to a booking request. Seats follow automatically, since they are counted from bookings. */
export async function saveBookingAction(formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const id = getString(formData, "id");
  try {
    const db = requireDb();
    const numericId = parseId(id);
    const [before] = await db.select().from(bookingsTable).where(eq(bookingsTable.id, numericId)).limit(1);
    if (!before) throw new Error("Booking not found.");

    const name = getString(formData, "name");
    if (!name) throw new FieldError("name", "Add the traveller's name.");
    const email = getString(formData, "email");
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new FieldError("email", "Enter a valid email address.");
    const phone = getString(formData, "phone").slice(0, 40);
    const phoneError = phoneProblem(phone, { noun: "WhatsApp number" });
    if (phoneError) throw new FieldError("phone", phoneError);
    const adults = optionalWhole(formData, "adults", "Adults", 1);
    if (adults === null) throw new FieldError("adults", "Add the number of adults.");
    // Left blank, an older booking stays without a recorded split.
    const children = optionalWhole(formData, "children", "Children");
    const travellers = adults + (children ?? 0);
    const amount = optionalWhole(formData, "amount", "Amount") ?? 0;
    const optional = (key: string, max: number) => getString(formData, key).slice(0, max) || null;

    let departureId = before.departureId;
    let startDate = before.startDate;
    let tier = before.tier;
    if (before.tier) {
      startDate = optionalDate(formData, "startDate");
      if (!startDate) throw new FieldError("startDate", "Pick a travel date.");
      const picked = getString(formData, "tier");
      if (!isTierKey(picked)) throw new FieldError("tier", "Choose a category.");
      tier = picked;
    } else if (formData.has("departureId")) {
      const raw = getString(formData, "departureId");
      if (!raw) {
        departureId = null;
        startDate = null;
      } else {
        const [departure] = await db.select().from(tourDeparturesTable)
          .where(and(eq(tourDeparturesTable.id, parseId(raw)), eq(tourDeparturesTable.tourSlug, before.tourSlug))).limit(1);
        if (!departure) throw new FieldError("departureId", "Choose a departure of this package.");
        const status = before.status;
        if (status !== "cancelled") {
          const [taken] = await db.select({ seats: sql<number>`coalesce(sum(${bookingsTable.travellers}), 0)` }).from(bookingsTable)
            .where(and(eq(bookingsTable.departureId, departure.id), ne(bookingsTable.status, "cancelled"), ne(bookingsTable.id, numericId)));
          const left = Number(departure.capacity) - Number(taken?.seats ?? 0);
          if (travellers > left) {
            throw new FieldError(raw === String(before.departureId) ? "adults" : "departureId",
              `Only ${Math.max(0, left)} ${left === 1 ? "seat is" : "seats are"} left on that date.`);
          }
        }
        departureId = departure.id;
        startDate = departure.startDate;
      }
    }

    await db.update(bookingsTable).set({
      name: name.slice(0, 120), email: email.slice(0, 190), phone,
      originCity: optional("originCity", 120), originState: optional("originState", 120), city: optional("city", 120),
      travellers, children, amount, departureId, startDate, tier, notes: getString(formData, "notes") || null,
    }).where(eq(bookingsTable.id, numericId));
    revalidatePath(`/tours/${before.tourSlug}`);
  } catch (error) {
    return { error: messageFor(error), field: fieldOf(error) };
  }
  revalidatePath("/admin/bookings");
  revalidatePath("/admin/departures");
  // The form navigates back itself; an empty error means saved.
  return { error: "" };
}

function optionalWhole(formData: FormData, key: string, label: string, min = 0) {
  const raw = getString(formData, key);
  if (!raw) return null;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min) throw new FieldError(key, `${label} must be a whole number of at least ${min}.`);
  return value;
}

function optionalDate(formData: FormData, key: string) {
  const raw = getString(formData, key);
  if (!raw) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw) || Number.isNaN(Date.parse(`${raw}T00:00:00Z`))) {
    throw new FieldError(key, "Pick a valid date.");
  }
  return raw;
}

export async function saveDiscountAction(formData: FormData) {
  await requireAdmin();

  const id = getString(formData, "id");

  try {
    const db = requireDb();
    const name = getString(formData, "name").slice(0, 120);
    if (!name) throw new FieldError("name", "Give the discount a name.");

    const code = normalizeCode(getString(formData, "code"));
    if (code && !/^[A-Z0-9_-]{3,40}$/.test(code)) {
      throw new FieldError("code", "Use 3–40 letters, numbers, hyphens or underscores.");
    }

    const kind = getString(formData, "kind") === "fixed" ? "fixed" : "percent";
    const value = optionalWhole(formData, "value", "Amount", 1);
    if (value === null) throw new FieldError("value", "Enter the discount amount.");
    if (kind === "percent" && value > 100) throw new FieldError("value", "A percentage can be at most 100.");
    const maxAmount = kind === "percent" ? optionalWhole(formData, "maxAmount", "Maximum saving", 1) : null;

    const scope = getString(formData, "scope") === "selected" ? "selected" : "all";
    const tourIds = [...new Set(getList(formData, "tourIds").map(Number))]
      .filter((tourId) => Number.isSafeInteger(tourId) && tourId > 0);
    if (scope === "selected" && !tourIds.length) throw new FieldError("tourIds", "Choose at least one package.");

    const limitDates = getString(formData, "dateScope") === "selected";
    const departureIds = limitDates ? [...new Set(getList(formData, "departureIds").map(Number))]
      .filter((departureId) => Number.isSafeInteger(departureId) && departureId > 0) : [];
    if (limitDates && !departureIds.length) throw new FieldError("departureIds", "Choose at least one departure date.");

    const startsOn = optionalDate(formData, "startsOn");
    const endsOn = optionalDate(formData, "endsOn");
    if (startsOn && endsOn && endsOn < startsOn) throw new FieldError("endsOn", "The end date must be on or after the start date.");

    const values = {
      name,
      code: code || null,
      kind,
      value,
      maxAmount,
      scope,
      minTravellers: optionalWhole(formData, "minTravellers", "Minimum travellers", 1) ?? 1,
      startsOn,
      endsOn,
      usageLimit: optionalWhole(formData, "usageLimit", "Usage limit", 1),
      active: getBoolean(formData, "active"),
    } satisfies typeof discountsTable.$inferInsert;

    await db.transaction(async (tx) => {
      if (code) {
        const [taken] = await tx.select({ id: discountsTable.id }).from(discountsTable)
          .where(id ? and(eq(discountsTable.code, code), ne(discountsTable.id, parseId(id))) : eq(discountsTable.code, code))
          .limit(1);
        if (taken) throw new FieldError("code", "Another discount already uses this code.");
      }

      let discountId: number;
      if (id) {
        discountId = parseId(id);
        const [result] = await tx.update(discountsTable).set(values).where(eq(discountsTable.id, discountId));
        if (!result.affectedRows) throw new Error("Discount not found.");
        await tx.delete(discountToursTable).where(eq(discountToursTable.discountId, discountId));
        await tx.delete(discountDeparturesTable).where(eq(discountDeparturesTable.discountId, discountId));
      } else {
        const [result] = await tx.insert(discountsTable).values(values);
        discountId = Number(result.insertId);
      }

      if (scope === "selected") {
        const found = await tx.select({ id: toursTable.id }).from(toursTable)
          .where(and(inArray(toursTable.id, tourIds), isNull(toursTable.deletedAt)));
        if (!found.length) throw new FieldError("tourIds", "Choose at least one existing package.");
        await tx.insert(discountToursTable).values(found.map((tour) => ({ discountId, tourId: Number(tour.id) })));
      }

      if (departureIds.length) {
        const found = await tx.select({ id: tourDeparturesTable.id, tourSlug: tourDeparturesTable.tourSlug })
          .from(tourDeparturesTable).where(inArray(tourDeparturesTable.id, departureIds));
        if (!found.length) throw new FieldError("departureIds", "Choose at least one existing departure date.");
        if (scope === "selected") {
          const slugs = new Set((await tx.select({ slug: toursTable.slug }).from(toursTable)
            .where(inArray(toursTable.id, tourIds))).map((tour) => tour.slug));
          if (found.some((departure) => !slugs.has(departure.tourSlug))) {
            throw new FieldError("departureIds", "Some chosen dates belong to packages this discount doesn't apply to.");
          }
        }
        await tx.insert(discountDeparturesTable).values(found.map((departure) => ({ discountId, departureId: Number(departure.id) })));
      }
    });
  } catch (error) {
    const code = (error as { code?: string; cause?: { code?: string } }).code
      ?? (error as { cause?: { code?: string } }).cause?.code;
    if (code === "ER_DUP_ENTRY") {
      return { error: "Another discount already uses this code.", field: "code" };
    }
    return { error: messageFor(error), field: errorField(error) };
  }

  revalidatePath("/admin/discounts");
  succeed("/admin/discounts", id ? "Discount updated." : "Discount created.");
}

export async function toggleDiscountAction(formData: FormData) {
  await requireAdmin();

  try {
    const db = requireDb();
    const [result] = await db.update(discountsTable)
      .set({ active: getString(formData, "active") === "true" })
      .where(eq(discountsTable.id, parseId(getString(formData, "id"))));
    if (!result.affectedRows) throw new Error("Discount not found.");
  } catch (error) {
    fail("/admin/discounts", error);
  }

  revalidatePath("/admin/discounts");
  succeed("/admin/discounts", getString(formData, "active") === "true" ? "Discount switched on." : "Discount paused.");
}

export async function deleteDiscountAction(formData: FormData) {
  await requireAdmin();

  try {
    const db = requireDb();
    const [result] = await db.delete(discountsTable).where(eq(discountsTable.id, parseId(getString(formData, "id"))));
    if (!result.affectedRows) throw new Error("Discount not found.");
  } catch (error) {
    fail("/admin/discounts", error);
  }

  revalidatePath("/admin/discounts");
  succeed("/admin/discounts", "Discount deleted.");
}
