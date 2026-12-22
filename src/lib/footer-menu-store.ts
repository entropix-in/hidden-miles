import "server-only";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { siteOptions } from "@/db/schema";
import { defaultFooterMenu, parseFooterMenu, type FooterMenu } from "@/lib/footer-menu";

const KEY = "footerMenu";

export const loadFooterMenu = cache(async (): Promise<FooterMenu> => {
  const db = getDb();
  if (!db) return defaultFooterMenu;
  try {
    const [row] = await db.select().from(siteOptions).where(eq(siteOptions.optionKey, KEY)).limit(1);
    return row?.value ? parseFooterMenu(JSON.parse(row.value)) : defaultFooterMenu;
  } catch {
    return defaultFooterMenu;
  }
});

export async function saveFooterMenu(menu: FooterMenu | null) {
  const db = getDb();
  if (!db) throw new Error("The database is not configured.");
  if (!menu) {
    await db.delete(siteOptions).where(eq(siteOptions.optionKey, KEY));
    return;
  }
  const value = JSON.stringify(menu);
  await db.insert(siteOptions).values({ optionKey: KEY, value }).onDuplicateKeyUpdate({ set: { value } });
}
