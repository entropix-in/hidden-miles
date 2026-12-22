import "server-only";
import { cache } from "react";
import { desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { pages as pagesTable, savedBlocks as savedBlocksTable, type PageRow, type SavedBlockRow } from "@/db/schema";
import { loadDestinations } from "./content";
import { parseContentBlocks } from "./content-blocks";
import { homeTemplate } from "./page-templates";
import { blockDefinitionMap, cleanBlockData, newBlockId, type PageBlock } from "./page-blocks";

export type AdminPage = Omit<PageRow, "createdAt" | "updatedAt"> & { updatedAt: string };
export type SavedBlock = Omit<SavedBlockRow, "createdAt" | "updatedAt"> & { updatedAt: string; usedBy?: number };

const cleaners = {
  rich: (value: unknown) => {
    const [block] = parseContentBlocks(JSON.stringify([{ type: "text", editor: value }]));
    return block?.type === "text" ? block.editor : null;
  },
  document: (value: unknown) => parseContentBlocks(JSON.stringify(Array.isArray(value) ? value : [])),
};

/** Validates editor JSON into stored blocks. Throws a readable error on bad input. */
export function cleanPageBlocks(raw: string): PageBlock[] {
  if (raw.length > 600_000) throw new Error("This page is too large. Split it into two pages.");
  let parsed: unknown;
  try { parsed = JSON.parse(raw || "[]"); } catch { throw new Error("The page blocks could not be read."); }
  if (!Array.isArray(parsed) || parsed.length > 60) throw new Error("Add up to 60 blocks per page.");

  // Blocks whose type was retired are dropped quietly.
  return parsed.filter((item) => (item as PageBlock)?.ref || blockDefinitionMap.has((item as PageBlock)?.type)).map((item, index): PageBlock => {
    const block = (item ?? {}) as Partial<PageBlock>;
    const id = typeof block.id === "string" && /^[a-z0-9]{1,16}$/.test(block.id) ? block.id : newBlockId();
    const hidden = block.hidden === true || undefined;
    if (typeof block.ref === "number" && Number.isInteger(block.ref) && block.ref > 0) {
      return { id, type: String(block.type ?? ""), ref: block.ref, hidden, data: {} };
    }
    const type = String(block.type ?? "");
    const where = `Block ${index + 1} (${blockDefinitionMap.get(type)?.label ?? "unknown"})`;
    return { id, type, hidden, data: cleanBlockData(type, block.data, cleaners, where) };
  });
}

export function cleanSavedBlockData(type: string, data: unknown) {
  return cleanBlockData(type, data, cleaners, blockDefinitionMap.get(type)?.label ?? "Block");
}

function toAdminPage({ id, slug, title, description, blocks, published, isLanding, updatedAt }: PageRow): AdminPage {
  return { id, slug, title, description, blocks, published, isLanding, updatedAt: updatedAt.toISOString() };
}

function toSavedBlock({ id, name, type, data, updatedAt }: SavedBlockRow): SavedBlock {
  return { id, name, type, data, updatedAt: updatedAt.toISOString() };
}

export async function loadAdminPages() {
  const db = getDb();
  if (!db) return [];
  const rows = await db.select().from(pagesTable).orderBy(desc(pagesTable.updatedAt));
  return rows.map(toAdminPage);
}

export async function loadAdminPage(id: string) {
  const db = getDb();
  const numericId = Number(id);
  if (!db || !Number.isInteger(numericId) || numericId <= 0) return undefined;
  const [row] = await db.select().from(pagesTable).where(eq(pagesTable.id, numericId)).limit(1);
  return row ? toAdminPage(row) : undefined;
}

export async function loadSavedBlocks(): Promise<SavedBlock[]> {
  const db = getDb();
  if (!db) return [];
  const [rows, pageRows] = await Promise.all([
    db.select().from(savedBlocksTable).orderBy(desc(savedBlocksTable.updatedAt)),
    db.select({ blocks: pagesTable.blocks }).from(pagesTable),
  ]);
  return rows.map((row) => ({
    ...toSavedBlock(row),
    usedBy: pageRows.filter((page) => page.blocks.some((block) => block.ref === row.id)).length,
  }));
}

export async function loadSavedBlock(id: string) {
  const db = getDb();
  const numericId = Number(id);
  if (!db || !Number.isInteger(numericId) || numericId <= 0) return undefined;
  const [row] = await db.select().from(savedBlocksTable).where(eq(savedBlocksTable.id, numericId)).limit(1);
  return row ? toSavedBlock(row) : undefined;
}

/** A published page with synced blocks resolved, ready to render. */
export const loadPublishedPage = cache(async (slug: string) => {
  const db = getDb();
  if (!db) return undefined;
  const [row] = await db.select().from(pagesTable).where(eq(pagesTable.slug, slug)).limit(1);
  if (!row || !row.published) return undefined;
  return { ...row, blocks: await resolveBlocks(row.blocks) };
});

/** The page shown at "/", or undefined before one has been created. */
export const loadLandingPage = cache(async () => {
  const db = getDb();
  if (!db) return undefined;
  const [row] = await db.select().from(pagesTable).where(eq(pagesTable.isLanding, 1)).limit(1);
  return row ? { ...row, blocks: await resolveBlocks(row.blocks) } : undefined;
});

/** Adds the home page to Pages the first time it is needed, so it can be edited. */
export async function ensureLandingPage() {
  const db = getDb();
  if (!db) return;
  const [landing] = await db.select({ id: pagesTable.id }).from(pagesTable).where(eq(pagesTable.isLanding, 1)).limit(1);
  if (landing) return;
  const template = homeTemplate({ destinations: await loadDestinations(), experiences: [] });
  const slug = (await pageSlugTaken(template.slug)) ? `${template.slug}-${newBlockId()}` : template.slug;
  await db.insert(pagesTable).values({
    slug, title: template.title, description: template.description, published: 1, isLanding: 1,
    blocks: cleanPageBlocks(JSON.stringify(template.blocks)),
  });
}

/** True when any page (draft or published) owns this URL. */
export async function pageSlugTaken(slug: string) {
  const db = getDb();
  if (!db) return false;
  const [row] = await db.select({ id: pagesTable.id }).from(pagesTable).where(eq(pagesTable.slug, slug)).limit(1);
  return Boolean(row);
}

export async function loadPreviewPage(id: string) {
  const page = await loadAdminPage(id);
  return page ? { ...page, blocks: await resolveBlocks(page.blocks) } : undefined;
}

async function resolveBlocks(blocks: PageBlock[]) {
  const db = getDb();
  const refs = [...new Set(blocks.flatMap((block) => block.ref ? [block.ref] : []))];
  const saved = refs.length && db
    ? await db.select().from(savedBlocksTable).where(inArray(savedBlocksTable.id, refs))
    : [];
  return blocks.flatMap((block): PageBlock[] => {
    if (block.hidden) return [];
    if (!block.ref) return [block];
    const source = saved.find((item) => item.id === block.ref);
    return source ? [{ id: block.id, type: source.type, data: source.data }] : [];
  });
}

export async function loadPublishedPageSlugs() {
  const db = getDb();
  if (!db) return [];
  return db.select({ slug: pagesTable.slug, updatedAt: pagesTable.updatedAt, isLanding: pagesTable.isLanding })
    .from(pagesTable).where(eq(pagesTable.published, 1));
}
