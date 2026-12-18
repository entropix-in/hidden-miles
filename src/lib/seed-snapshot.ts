import { copyFile, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { eq } from "drizzle-orm";
import type { AppDb } from "@/db";
import {
  destinations,
  discountDepartures,
  discounts,
  discountTours,
  experiences,
  libraryHotels,
  pages,
  savedBlocks,
  siteOptions,
  testimonials,
  tourDepartures,
  tours,
} from "@/db/schema";
import { mediaDir } from "@/lib/media";
import type { SeedCount } from "@/lib/seed";

/**
 * A snapshot is the site's content exported from a running database into the repo
 * (`pnpm db:snapshot`), so a new instance can be seeded with exactly the same packages,
 * pages, specialities and settings. Bookings, enquiries, users and payments are never exported.
 */
export const snapshotDir = path.join(process.cwd(), "src", "data", "snapshot");
const bundledMediaDir = path.join(process.cwd(), "src", "data", "seed-media");
const mediaRef = /\/api\/media\/([a-f0-9]{64})/g;

type Omitted = "id" | "createdAt" | "updatedAt";
type Row<T extends { $inferSelect: object }> = Omit<T["$inferSelect"], Omitted>;

type SnapshotDiscount = Row<typeof discounts> & {
  tourSlugs: string[];
  /** `<tourSlug>|<startDate>` keys of the departures the discount is limited to. */
  departures: string[];
};

export type Snapshot = {
  exportedAt: string;
  tours: Omit<Row<typeof tours>, "pendingChanges">[];
  destinations: Row<typeof destinations>[];
  experiences: Row<typeof experiences>[];
  testimonials: Row<typeof testimonials>[];
  pages: Row<typeof pages>[];
  /** Ids are kept: pages reference saved blocks by id. */
  savedBlocks: (typeof savedBlocks.$inferSelect)[];
  /** Ids are kept: package hotels reference the library by id. */
  libraryHotels: (typeof libraryHotels.$inferSelect)[];
  siteOptions: { optionKey: string; value: string }[];
  departures: Row<typeof tourDepartures>[];
  discounts: SnapshotDiscount[];
};

export type SnapshotSummary = Record<Exclude<keyof Snapshot, "exportedAt">, SeedCount>;

const files = [
  "tours",
  "destinations",
  "experiences",
  "testimonials",
  "pages",
  "savedBlocks",
  "libraryHotels",
  "siteOptions",
  "departures",
  "discounts",
] as const satisfies readonly (keyof SnapshotSummary)[];

function strip<T extends Record<string, unknown>, K extends string>(row: T, keys: readonly K[]) {
  const copy = { ...row };
  for (const key of keys) delete copy[key];
  return copy as Omit<T, K>;
}

const meta = ["id", "createdAt", "updatedAt"] as const;
const stamps = ["createdAt", "updatedAt"] as const;

/** Reads the current database content into a snapshot. */
export async function readSnapshotFromDb(db: AppDb): Promise<Snapshot> {
  const [
    tourRows,
    destinationRows,
    experienceRows,
    testimonialRows,
    pageRows,
    blockRows,
    hotelRows,
    optionRows,
    departureRows,
    discountRows,
    discountTourRows,
    discountDepartureRows,
  ] = await Promise.all([
    db.select().from(tours).orderBy(tours.id),
    db.select().from(destinations).orderBy(destinations.id),
    db.select().from(experiences).orderBy(experiences.id),
    db.select().from(testimonials).orderBy(testimonials.id),
    db.select().from(pages).orderBy(pages.id),
    db.select().from(savedBlocks).orderBy(savedBlocks.id),
    db.select().from(libraryHotels).orderBy(libraryHotels.id),
    db.select().from(siteOptions).orderBy(siteOptions.optionKey),
    db.select().from(tourDepartures).orderBy(tourDepartures.tourSlug, tourDepartures.startDate),
    db.select().from(discounts).orderBy(discounts.id),
    db.select().from(discountTours),
    db.select().from(discountDepartures),
  ]);

  const tourSlugById = new Map(tourRows.map((row) => [Number(row.id), row.slug]));
  const departureKeyById = new Map(
    departureRows.map((row) => [Number(row.id), `${row.tourSlug}|${row.startDate}`]),
  );

  return {
    exportedAt: new Date().toISOString(),
    tours: tourRows.map((row) => strip(row, [...meta, "pendingChanges"] as const)),
    destinations: destinationRows.map((row) => strip(row, meta)),
    experiences: experienceRows.map((row) => strip(row, meta)),
    testimonials: testimonialRows.map((row) => strip(row, meta)),
    pages: pageRows.map((row) => strip(row, meta)),
    savedBlocks: blockRows.map((row) => strip(row, stamps) as typeof row),
    libraryHotels: hotelRows.map((row) => strip(row, stamps) as typeof row),
    siteOptions: optionRows.map(({ optionKey, value }) => ({ optionKey, value })),
    departures: departureRows.map((row) => strip(row, meta)),
    discounts: discountRows.map((row) => ({
      ...strip(row, meta),
      tourSlugs: discountTourRows
        .filter((link) => link.discountId === row.id)
        .map((link) => tourSlugById.get(Number(link.tourId)))
        .filter((slug): slug is string => Boolean(slug)),
      departures: discountDepartureRows
        .filter((link) => link.discountId === row.id)
        .map((link) => departureKeyById.get(Number(link.departureId)))
        .filter((key): key is string => Boolean(key)),
    })),
  };
}

/** Writes the snapshot JSON files and copies every photo it references into src/data/seed-media. */
export async function writeSnapshot(snapshot: Snapshot) {
  await mkdir(snapshotDir, { recursive: true });
  await mkdir(bundledMediaDir, { recursive: true });

  for (const name of files) {
    await writeFile(path.join(snapshotDir, `${name}.json`), `${JSON.stringify(snapshot[name], null, 2)}\n`);
  }
  await writeFile(
    path.join(snapshotDir, "meta.json"),
    `${JSON.stringify({ exportedAt: snapshot.exportedAt }, null, 2)}\n`,
  );

  const ids = new Set([...JSON.stringify(snapshot).matchAll(mediaRef)].map((match) => match[1]));
  const bundled = new Set(await readdir(bundledMediaDir));
  let copied = 0;
  const missing: string[] = [];
  for (const id of ids) {
    const file = `${id}.webp`;
    if (bundled.has(file)) continue;
    try {
      await copyFile(path.join(mediaDir(), file), path.join(bundledMediaDir, file));
      copied += 1;
    } catch {
      missing.push(id);
    }
  }
  return { photos: ids.size, copied, missing };
}

export async function loadSnapshot(): Promise<Snapshot | null> {
  try {
    const meta = JSON.parse(await readFile(path.join(snapshotDir, "meta.json"), "utf8"));
    const snapshot = { exportedAt: meta.exportedAt } as Snapshot;
    for (const name of files) {
      try {
        (snapshot as Record<string, unknown>)[name] = JSON.parse(
          await readFile(path.join(snapshotDir, `${name}.json`), "utf8"),
        );
      } catch {
        (snapshot as Record<string, unknown>)[name] = [];
      }
    }
    return snapshot;
  } catch {
    return null;
  }
}

/** Copies the snapshot's bundled photos into the media directory. */
export async function restoreSnapshotPhotos(snapshot: Snapshot) {
  const ids = new Set([...JSON.stringify(snapshot).matchAll(mediaRef)].map((match) => match[1]));
  await mkdir(mediaDir(), { recursive: true });
  let restored = 0;
  const missing: string[] = [];
  for (const id of ids) {
    try {
      await copyFile(path.join(bundledMediaDir, `${id}.webp`), path.join(mediaDir(), `${id}.webp`));
      restored += 1;
    } catch {
      missing.push(id);
    }
  }
  return { total: ids.size, restored, missing };
}

const empty = (): SeedCount => ({ added: 0, updated: 0, skipped: 0 });

/**
 * Loads a snapshot into the database. Rows are matched by their natural key (slug, quote,
 * option key, tour + date, discount name; id for saved blocks and library hotels).
 * Existing rows are left alone unless `force` is set.
 */
export async function seedFromSnapshot(
  db: AppDb,
  snapshot: Snapshot,
  { force = false }: { force?: boolean } = {},
): Promise<SnapshotSummary> {
  const summary = Object.fromEntries(files.map((name) => [name, empty()])) as SnapshotSummary;

  async function upsert<T>(
    rows: T[],
    count: SeedCount,
    exists: (row: T) => Promise<boolean>,
    insert: (row: T) => Promise<unknown>,
    update: (row: T) => Promise<unknown>,
  ) {
    for (const row of rows) {
      if (await exists(row)) {
        if (!force) {
          count.skipped += 1;
          continue;
        }
        await update(row);
        count.updated += 1;
      } else {
        await insert(row);
        count.added += 1;
      }
    }
  }

  const has = async (query: Promise<unknown[]>) => (await query).length > 0;

  await upsert(
    snapshot.libraryHotels,
    summary.libraryHotels,
    (row) => has(db.select({ id: libraryHotels.id }).from(libraryHotels).where(eq(libraryHotels.id, row.id))),
    (row) => db.insert(libraryHotels).values(row),
    (row) => db.update(libraryHotels).set(row).where(eq(libraryHotels.id, row.id)),
  );
  await upsert(
    snapshot.savedBlocks,
    summary.savedBlocks,
    (row) => has(db.select({ id: savedBlocks.id }).from(savedBlocks).where(eq(savedBlocks.id, row.id))),
    (row) => db.insert(savedBlocks).values(row),
    (row) => db.update(savedBlocks).set(row).where(eq(savedBlocks.id, row.id)),
  );
  await upsert(
    snapshot.destinations,
    summary.destinations,
    (row) => has(db.select({ id: destinations.id }).from(destinations).where(eq(destinations.slug, row.slug))),
    (row) => db.insert(destinations).values(row),
    (row) => db.update(destinations).set(row).where(eq(destinations.slug, row.slug)),
  );
  await upsert(
    snapshot.experiences,
    summary.experiences,
    (row) => has(db.select({ id: experiences.id }).from(experiences).where(eq(experiences.slug, row.slug))),
    (row) => db.insert(experiences).values(row),
    (row) => db.update(experiences).set(row).where(eq(experiences.slug, row.slug)),
  );
  await upsert(
    snapshot.tours,
    summary.tours,
    (row) => has(db.select({ id: tours.id }).from(tours).where(eq(tours.slug, row.slug))),
    (row) => db.insert(tours).values(row),
    (row) => db.update(tours).set({ ...row, pendingChanges: null }).where(eq(tours.slug, row.slug)),
  );
  await upsert(
    snapshot.testimonials,
    summary.testimonials,
    (row) => has(db.select({ id: testimonials.id }).from(testimonials).where(eq(testimonials.quote, row.quote))),
    (row) => db.insert(testimonials).values(row),
    (row) => db.update(testimonials).set(row).where(eq(testimonials.quote, row.quote)),
  );
  await upsert(
    snapshot.pages,
    summary.pages,
    (row) => has(db.select({ id: pages.id }).from(pages).where(eq(pages.slug, row.slug))),
    (row) => db.insert(pages).values(row),
    (row) => db.update(pages).set(row).where(eq(pages.slug, row.slug)),
  );
  await upsert(
    snapshot.siteOptions,
    summary.siteOptions,
    (row) => has(db.select({ key: siteOptions.optionKey }).from(siteOptions).where(eq(siteOptions.optionKey, row.optionKey))),
    (row) => db.insert(siteOptions).values(row),
    (row) => db.update(siteOptions).set({ value: row.value }).where(eq(siteOptions.optionKey, row.optionKey)),
  );

  const departureKey = (row: { tourSlug: string; startDate: string }) => `${row.tourSlug}|${row.startDate}`;
  const existingDepartures = await db
    .select({ id: tourDepartures.id, tourSlug: tourDepartures.tourSlug, startDate: tourDepartures.startDate })
    .from(tourDepartures);
  const departureIds = new Map(existingDepartures.map((row) => [departureKey(row), Number(row.id)]));
  for (const row of snapshot.departures) {
    const id = departureIds.get(departureKey(row));
    if (id) {
      if (!force) {
        summary.departures.skipped += 1;
        continue;
      }
      await db.update(tourDepartures).set(row).where(eq(tourDepartures.id, id));
      summary.departures.updated += 1;
    } else {
      const [result] = await db.insert(tourDepartures).values(row);
      departureIds.set(departureKey(row), Number(result.insertId));
      summary.departures.added += 1;
    }
  }

  const tourIds = new Map(
    (await db.select({ id: tours.id, slug: tours.slug }).from(tours)).map((row) => [row.slug, Number(row.id)]),
  );
  for (const { tourSlugs, departures: departureKeys, ...values } of snapshot.discounts) {
    const [existing] = await db.select({ id: discounts.id }).from(discounts).where(eq(discounts.name, values.name)).limit(1);
    if (existing && !force) {
      summary.discounts.skipped += 1;
      continue;
    }
    if (values.code) {
      const [taken] = await db.select({ id: discounts.id }).from(discounts).where(eq(discounts.code, values.code)).limit(1);
      if (taken && taken.id !== existing?.id) {
        summary.discounts.skipped += 1;
        continue;
      }
    }
    const linkedTours = tourSlugs.map((slug) => tourIds.get(slug)).filter((id): id is number => Boolean(id));
    const linkedDepartures = departureKeys.map((key) => departureIds.get(key)).filter((id): id is number => Boolean(id));
    await db.transaction(async (tx) => {
      let id: number;
      if (existing) {
        id = Number(existing.id);
        await tx.update(discounts).set(values).where(eq(discounts.id, id));
        await tx.delete(discountTours).where(eq(discountTours.discountId, id));
        await tx.delete(discountDepartures).where(eq(discountDepartures.discountId, id));
      } else {
        const [result] = await tx.insert(discounts).values(values);
        id = Number(result.insertId);
      }
      if (linkedTours.length) await tx.insert(discountTours).values(linkedTours.map((tourId) => ({ discountId: id, tourId })));
      if (linkedDepartures.length) {
        await tx.insert(discountDepartures).values(linkedDepartures.map((departureId) => ({ discountId: id, departureId })));
      }
    });
    summary.discounts[existing ? "updated" : "added"] += 1;
  }

  return summary;
}
