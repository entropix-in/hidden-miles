"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq, inArray, isNull } from "drizzle-orm";
import { requireAdmin } from "@/lib/admin-auth";
import { dbErrorMessage, getDb } from "@/db";
import { libraryHotels as libraryHotelsTable, tours as toursTable } from "@/db/schema";
import { FieldError, fieldOf, type ActionResult } from "@/lib/field-error";
import { photoExists } from "@/lib/media";
import { parseLibraryHotelFields, withLibraryFields, type LibraryHotel, type TourHotel } from "@/lib/tour-hotels";
import { toLibraryHotel } from "@/lib/hotel-library";

function requireDb() {
  const db = getDb();
  if (!db) throw new Error("MySQL is not configured. Add DB_HOST and your credentials, then restart the app.");
  return db;
}

function flash(path: string, notice: string): never {
  redirect(`${path}?notice=${encodeURIComponent(notice)}&flash=${Date.now().toString(36)}`);
}

async function requirePhotos(photos: string[]) {
  const found = await Promise.all(photos.map((url) => photoExists(url.split("/").at(-1)!)));
  if (found.includes(false)) throw new FieldError("photos", "A photo is missing. Upload it again before saving.");
}

/**
 * Rewrites the copy of a library hotel inside every package that uses it, including unpublished
 * draft changes, or unlinks it when the hotel was deleted. Returns the slugs to refresh.
 */
async function syncPackages(id: number, library: LibraryHotel | null) {
  const db = requireDb();
  const rows = await db.select({ id: toursTable.id, slug: toursTable.slug, hotels: toursTable.hotels, pending: toursTable.pendingChanges })
    .from(toursTable).where(isNull(toursTable.deletedAt)); // deleted packages are read-only
  const update = (hotels: TourHotel[] = []) => hotels.map((hotel) => {
    if (hotel.libraryId !== id) return hotel;
    if (library) return withLibraryFields(hotel, library);
    const unlinked = { ...hotel };
    delete unlinked.libraryId;
    return unlinked;
  });
  const affected = rows.filter((row) => row.hotels?.some((hotel) => hotel.libraryId === id)
    || row.pending?.tour.hotels?.some((hotel) => hotel.libraryId === id));
  for (const row of affected) {
    await db.update(toursTable).set({
      hotels: update(row.hotels ?? []),
      pendingChanges: row.pending ? { ...row.pending, tour: { ...row.pending.tour, hotels: update(row.pending.tour.hotels) } } : null,
    }).where(eq(toursTable.id, row.id));
  }
  return affected.map((row) => row.slug);
}

/** Adds a hotel from a package editor to the library. Returns the saved hotel so the editor can link it. */
export async function createLibraryHotelAction(input: Record<string, unknown>): Promise<LibraryHotel | { error: string }> {
  await requireAdmin();
  try {
    const db = requireDb();
    // A package hotel brings its one room type along as the library's first.
    const fields = parseLibraryHotelFields({ ...input, roomTypes: input.roomTypes ?? [input.roomType] });
    if (!fields.name) throw new Error("Name the hotel before saving it to the library.");
    await requirePhotos(fields.photos);
    const [result] = await db.insert(libraryHotelsTable).values(fields);
    return { id: Number(result.insertId), ...fields };
  } catch (error) {
    return { error: dbErrorMessage(error) };
  }
}

/** Library editor: creates or updates a hotel, then updates every package that uses it. */
export async function saveLibraryHotelAction(formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const id = Number(formData.get("id") || 0);
  let synced = 0;
  try {
    const db = requireDb();
    const fields = parseLibraryHotelFields({
      name: formData.get("name"), location: formData.get("location"), stars: formData.get("stars"),
      description: formData.get("description"), photos: JSON.parse(String(formData.get("photos") || "[]")),
      roomTypes: formData.getAll("roomTypes"),
    });
    if (!fields.name) throw new FieldError("name", "Name the hotel.");
    await requirePhotos(fields.photos);
    if (id) {
      const [existing] = await db.select().from(libraryHotelsTable).where(eq(libraryHotelsTable.id, id)).limit(1);
      if (!existing) throw new Error("Hotel not found.");
      await db.update(libraryHotelsTable).set(fields).where(eq(libraryHotelsTable.id, id));
      const slugs = await syncPackages(id, toLibraryHotel({ ...existing, ...fields }));
      synced = slugs.length;
      slugs.forEach((slug) => revalidatePath(`/tours/${slug}`));
    } else {
      await db.insert(libraryHotelsTable).values(fields);
    }
  } catch (error) {
    return { error: dbErrorMessage(error), field: fieldOf(error) };
  }
  flash("/admin/hotels", id
    ? `Hotel saved.${synced ? ` ${synced} ${synced === 1 ? "package" : "packages"} updated.` : ""}`
    : "Hotel added to the library.");
}

/** Deletes a library hotel. Packages keep their copy of it as their own hotel. */
export async function deleteLibraryHotelAction(formData: FormData) {
  await requireAdmin();
  const db = requireDb();
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id) || id <= 0) throw new Error("Invalid id.");
  await syncPackages(id, null);
  await db.delete(libraryHotelsTable).where(inArray(libraryHotelsTable.id, [id]));
  flash("/admin/hotels", "Hotel removed from the library. Packages keep their own copy.");
}
