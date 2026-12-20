import "server-only";
import { asc } from "drizzle-orm";
import { getDb } from "@/db";
import { libraryHotels as libraryHotelsTable, tours as toursTable, type LibraryHotelRow } from "@/db/schema";
import type { LibraryHotel } from "./tour-hotels";

export function toLibraryHotel(row: LibraryHotelRow): LibraryHotel {
  return {
    id: row.id, name: row.name, location: row.location, stars: row.stars,
    description: row.description, photos: row.photos ?? [], roomTypes: row.roomTypes ?? [],
  };
}

/** Every library hotel, A–Z, with the packages that use it. */
export async function loadLibraryHotels(): Promise<(LibraryHotel & { usedBy: string[] })[]> {
  const db = getDb();
  if (!db) return [];
  const [rows, tourRows] = await Promise.all([
    db.select().from(libraryHotelsTable).orderBy(asc(libraryHotelsTable.name)),
    db.select({ title: toursTable.title, hotels: toursTable.hotels }).from(toursTable),
  ]);
  return rows.map((row) => ({
    ...toLibraryHotel(row),
    usedBy: tourRows.filter((tour) => tour.hotels?.some((hotel) => hotel.libraryId === row.id)).map((tour) => tour.title),
  }));
}
