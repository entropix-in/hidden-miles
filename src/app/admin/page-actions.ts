"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { requireAdmin } from "@/lib/admin-auth";
import { dbErrorMessage, getDb } from "@/db";
import { pages as pagesTable, savedBlocks as savedBlocksTable } from "@/db/schema";
import { FieldError, fieldOf, type ActionResult } from "@/lib/field-error";
import { blockDefinitionMap, reservedPageSlugs, type PageBlock } from "@/lib/page-blocks";
import { cleanPageBlocks, cleanSavedBlockData } from "@/lib/pages";
import { photoExists } from "@/lib/media";
import { mediaPathPattern } from "@/lib/media-path";
import { slugify } from "@/lib/utils";
import { loadDestinations, loadExperiences } from "@/lib/content";
import { sitePageTemplates } from "@/lib/page-templates";
import { demoPageBlocks, demoReusableCta } from "@/lib/page-demo";

function requireDb() {
  const db = getDb();
  if (!db) throw new Error("MySQL is not configured. Add DB_HOST and your credentials, then restart the app.");
  return db;
}

function str(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function parseId(value: string) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new Error("Invalid id.");
  return id;
}

function failure(error: unknown): ActionResult {
  const code = (error as { code?: string; cause?: { code?: string } }).code
    ?? (error as { cause?: { code?: string } }).cause?.code;
  return { error: dbErrorMessage(error), field: fieldOf(error) ?? (code === "ER_DUP_ENTRY" ? "slug" : undefined) };
}

function flash(path: string, notice: string): never {
  redirect(`${path}${path.includes("?") ? "&" : "?"}notice=${encodeURIComponent(notice)}&flash=${Date.now().toString(36)}`);
}

/** Every uploaded photo a block refers to must still exist on disk. */
async function requirePhotos(data: unknown) {
  const urls = new Set<string>();
  JSON.stringify(data, (_key, value) => {
    if (typeof value === "string" && mediaPathPattern.test(value)) urls.add(value);
    return value;
  });
  const found = await Promise.all([...urls].map((url) => photoExists(url.split("/").at(-1)!)));
  if (found.includes(false)) throw new Error("A photo is missing. Upload it again before saving.");
}

function revalidatePages(slug?: string) {
  if (slug) revalidatePath(`/${slug}`);
  revalidatePath("/sitemap.xml");
}

export async function savePageAction(formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const id = str(formData, "id");
  let savedId = id;
  try {
    const db = requireDb();
    const title = str(formData, "title");
    if (!title) throw new FieldError("title", "Give the page a title.");
    if (title.length > 190) throw new FieldError("title", "Keep the title under 190 characters.");
    const slug = str(formData, "slug") || slugify(title);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 190) {
      throw new FieldError("slug", "Use lowercase letters, numbers, and single hyphens in the URL.");
    }
    if (reservedPageSlugs.has(slug)) throw new FieldError("slug", `/${slug} is already a page on the site. Pick another URL.`);
    const blocks = cleanPageBlocks(str(formData, "blocks"));
    await requirePhotos(blocks);
    const values = {
      title, slug, blocks,
      description: str(formData, "description").slice(0, 320),
      published: formData.get("published") === "on" ? 1 : 0,
    };

    if (id) {
      const numericId = parseId(id);
      const [current] = await db.select({ slug: pagesTable.slug, isLanding: pagesTable.isLanding })
        .from(pagesTable).where(eq(pagesTable.id, numericId)).limit(1);
      if (!current) throw new Error("Page not found.");
      // The home page is always live.
      if (current.isLanding) { values.published = 1; revalidatePath("/"); }
      await db.update(pagesTable).set(values).where(eq(pagesTable.id, numericId));
      revalidatePages(current.slug);
    } else {
      const [result] = await db.insert(pagesTable).values(values);
      savedId = String(result.insertId);
    }
    revalidatePages(slug);
  } catch (error) {
    return failure(error);
  }
  flash(`/admin/pages/${savedId}`, id ? "Page saved." : "Page created.");
}

export async function deletePageAction(formData: FormData) {
  await requireAdmin();
  const db = requireDb();
  const id = parseId(str(formData, "id"));
  const [page] = await db.select({ slug: pagesTable.slug, isLanding: pagesTable.isLanding }).from(pagesTable).where(eq(pagesTable.id, id)).limit(1);
  if (page?.isLanding) flash("/admin/pages", "The landing page cannot be deleted. Make another page the landing page first.");
  await db.delete(pagesTable).where(and(eq(pagesTable.id, id), eq(pagesTable.isLanding, 0)));
  revalidatePages(page?.slug);
  flash("/admin/pages", "Page deleted.");
}

export async function setLandingPageAction(formData: FormData) {
  await requireAdmin();
  const db = requireDb();
  const id = parseId(str(formData, "id"));
  await db.transaction(async (tx) => {
    const [page] = await tx.select({ id: pagesTable.id }).from(pagesTable).where(eq(pagesTable.id, id)).limit(1);
    if (!page) throw new Error("Page not found.");
    await tx.update(pagesTable).set({ isLanding: 0 }).where(eq(pagesTable.isLanding, 1));
    await tx.update(pagesTable).set({ isLanding: 1, published: 1 }).where(eq(pagesTable.id, id));
  });
  revalidatePath("/");
  flash("/admin/pages", "Landing page changed.");
}

/** Saves a block to the library. Returns its id so the editor can link it. */
export async function createSavedBlockAction(input: { name: string; block: PageBlock }) {
  await requireAdmin();
  try {
    const db = requireDb();
    const name = input.name.trim().slice(0, 120);
    if (!name) throw new Error("Name the block so you can find it later.");
    if (!blockDefinitionMap.has(input.block.type)) throw new Error("Unknown block type.");
    const data = cleanSavedBlockData(input.block.type, input.block.data);
    await requirePhotos(data);
    const [result] = await db.insert(savedBlocksTable).values({ name, type: input.block.type, data });
    return { id: result.insertId, name, type: input.block.type, data };
  } catch (error) {
    return { error: dbErrorMessage(error) };
  }
}

export async function saveSavedBlockAction(formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const id = str(formData, "id");
  try {
    const db = requireDb();
    const numericId = parseId(id);
    const name = str(formData, "name").slice(0, 120);
    if (!name) throw new FieldError("name", "Name the block.");
    const [current] = await db.select({ type: savedBlocksTable.type }).from(savedBlocksTable).where(eq(savedBlocksTable.id, numericId)).limit(1);
    if (!current) throw new Error("Block not found.");
    const data = cleanSavedBlockData(current.type, JSON.parse(str(formData, "data") || "{}"));
    await requirePhotos(data);
    await db.update(savedBlocksTable).set({ name, data }).where(eq(savedBlocksTable.id, numericId));
    const pages = await db.select({ slug: pagesTable.slug }).from(pagesTable);
    pages.forEach((page) => revalidatePath(`/${page.slug}`));
  } catch (error) {
    return failure(error);
  }
  flash("/admin/blocks", "Reusable block saved. Every page using it is updated.");
}

export async function deleteSavedBlockAction(formData: FormData) {
  await requireAdmin();
  const db = requireDb();
  await db.delete(savedBlocksTable).where(eq(savedBlocksTable.id, parseId(str(formData, "id"))));
  flash("/admin/blocks", "Reusable block deleted. Pages that used it no longer show it.");
}

/** Creates (or rebuilds) /demo-page with one of every block, plus a synced library block. */
export async function createDemoPageAction() {
  await requireAdmin();
  const db = requireDb();
  const destinations = await loadDestinations();
  const reusable = demoReusableCta(destinations.find((item) => item.slug === "japan")?.image ?? destinations[0]?.image ?? "");
  // Rebuilding reuses the demo's library block instead of adding another copy.
  const data = cleanSavedBlockData(reusable.type, reusable.data);
  const [existingBlock] = await db.select({ id: savedBlocksTable.id }).from(savedBlocksTable)
    .where(eq(savedBlocksTable.name, reusable.name)).limit(1);
  let savedId = existingBlock?.id;
  if (savedId) await db.update(savedBlocksTable).set({ data }).where(eq(savedBlocksTable.id, savedId));
  else savedId = (await db.insert(savedBlocksTable).values({ ...reusable, data }))[0].insertId;
  const blocks = cleanPageBlocks(JSON.stringify(demoPageBlocks({ destinations }, { id: savedId, type: "cta" })));
  const values = {
    title: "Demo page", slug: "demo-page", blocks, published: 1,
    description: "Every page-builder block on one page.",
  };
  const [existing] = await db.select({ id: pagesTable.id }).from(pagesTable).where(eq(pagesTable.slug, "demo-page")).limit(1);
  let id = existing?.id;
  if (id) await db.update(pagesTable).set(values).where(eq(pagesTable.id, id));
  else id = (await db.insert(pagesTable).values(values))[0].insertId;
  revalidatePages("demo-page");
  flash(`/admin/pages/${id}`, "Demo page ready at /demo-page.");
}

/** Adds any missing built-in page (About, Contact, MICE…) to Pages so it can be edited. */
export async function createSitePagesAction() {
  await requireAdmin();
  const db = requireDb();
  const [destinations, experiences, existing] = await Promise.all([
    loadDestinations(), loadExperiences(), db.select({ slug: pagesTable.slug }).from(pagesTable),
  ]);
  const taken = new Set(existing.map((page) => page.slug));
  const missing = sitePageTemplates({ destinations, experiences }).filter((template) => !taken.has(template.slug));
  for (const template of missing) {
    await db.insert(pagesTable).values({
      slug: template.slug, title: template.title, description: template.description, published: 1,
      blocks: cleanPageBlocks(JSON.stringify(template.blocks)),
    });
    revalidatePages(template.slug);
  }
  flash("/admin/pages", missing.length ? `Added ${missing.length} site ${missing.length === 1 ? "page" : "pages"}. Edit them like any other page.` : "Every site page is already here.");
}
