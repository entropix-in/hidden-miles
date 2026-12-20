import { NextResponse } from "next/server";
import { and, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { savedTours } from "@/db/schema";
import { getSessionUser } from "@/lib/user-auth";
import { loadSavedTourSlugs, MAX_SAVED_TOURS } from "@/lib/saved-tours";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function cleanSlugs(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const slugs = value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter((item) => /^[a-z0-9-]{1,190}$/i.test(item));
  return [...new Set(slugs)].slice(0, MAX_SAVED_TOURS);
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ signedIn: false, slugs: [] });
  return NextResponse.json({ signedIn: true, slugs: await loadSavedTourSlugs(user.id) });
}

/**
 * Body: { add?: string[], remove?: string[] }.
 * `add` also merges a guest's local list after sign-in; it never removes anything.
 */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ ok: false, requiresAuth: true }, { status: 401 });
  }
  const db = getDb();
  if (!db) return NextResponse.json({ ok: false, error: "Saving is unavailable." }, { status: 503 });

  let body: { add?: unknown; remove?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request body." }, { status: 400 });
  }
  const add = cleanSlugs(body.add);
  const remove = cleanSlugs(body.remove);

  try {
    if (add.length) {
      await db
        .insert(savedTours)
        .values(add.map((tourSlug) => ({ userId: user.id, tourSlug })))
        .onDuplicateKeyUpdate({ set: { tourSlug: sql`${savedTours.tourSlug}` } });
    }
    if (remove.length) {
      await db
        .delete(savedTours)
        .where(and(eq(savedTours.userId, user.id), inArray(savedTours.tourSlug, remove)));
    }
  } catch (error) {
    console.error("[hidden-miles] failed to update saved tours", error instanceof Error ? error.message : error);
    return NextResponse.json({ ok: false, error: "Could not update saved tours." }, { status: 500 });
  }

  return NextResponse.json({ ok: true, slugs: await loadSavedTourSlugs(user.id) });
}
