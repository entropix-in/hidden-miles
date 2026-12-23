"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { destinations, experiences, testimonials, tours } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";

const tables = { tours, destinations, experiences, testimonials } as const;
export type OrderedKind = keyof typeof tables;

/** Saves the order the admin dragged the items into; the whole site lists them by it. */
export async function saveOrderAction(kind: OrderedKind, ids: string[]): Promise<{ error: string }> {
  await requireAdmin();
  const db = getDb();
  if (!db) return { error: "The database is not configured." };
  if (!(kind in tables)) return { error: "Nothing to reorder." };
  const table = tables[kind];
  const numbers = ids.map(Number);
  if (!numbers.every((id) => Number.isInteger(id) && id > 0)) return { error: "The list is out of date. Reload and try again." };
  try {
    await db.transaction(async (tx) => {
      for (const [index, id] of numbers.entries()) {
        await tx.update(table).set({ sortOrder: index + 1 }).where(eq(table.id, id));
      }
    });
  } catch (error) {
    console.error("[hidden-miles] could not save order", error instanceof Error ? error.message : error);
    return { error: "Could not save the order. Try again." };
  }
  revalidatePath("/", "layout");
  return { error: "" };
}
