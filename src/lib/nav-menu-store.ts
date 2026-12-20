import "server-only";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { siteOptions } from "@/db/schema";
import { defaultNavMenu, parseNavMenu, type NavMenu } from "@/lib/nav-menu";

const KEY = "navMenu";

export const loadNavMenu = cache(async (): Promise<NavMenu> => {
  const db = getDb();
  if (!db) return defaultNavMenu;
  try {
    const [row] = await db.select().from(siteOptions).where(eq(siteOptions.optionKey, KEY)).limit(1);
    return row?.value ? parseNavMenu(JSON.parse(row.value)) : defaultNavMenu;
  } catch {
    return defaultNavMenu;
  }
});

export async function saveNavMenu(menu: NavMenu | null) {
  const db = getDb();
  if (!db) throw new Error("The database is not configured.");
  if (!menu) {
    await db.delete(siteOptions).where(eq(siteOptions.optionKey, KEY));
    return;
  }
  const value = JSON.stringify(menu);
  await db.insert(siteOptions).values({ optionKey: KEY, value }).onDuplicateKeyUpdate({ set: { value } });
}
