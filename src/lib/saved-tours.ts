import "server-only";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { savedTours } from "@/db/schema";

export const MAX_SAVED_TOURS = 200;

/** Slugs of the tours a traveller has saved, newest first. */
export async function loadSavedTourSlugs(userId: number): Promise<string[]> {
  const db = getDb();
  if (!db) return [];
  try {
    const rows = await db
      .select({ slug: savedTours.tourSlug })
      .from(savedTours)
      .where(eq(savedTours.userId, userId))
      .orderBy(desc(savedTours.createdAt));
    return rows.map((row) => row.slug);
  } catch (error) {
    console.error("[hidden-miles] failed to load saved tours", error instanceof Error ? error.message : error);
    return [];
  }
}
