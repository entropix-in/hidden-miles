import { connect } from "./db-env";
import { mediaDir } from "@/lib/media";
import { loadSnapshot, restoreSnapshotPhotos, seedFromSnapshot } from "@/lib/seed-snapshot";

/**
 * One-off: loads only pages (and the saved blocks they use) from src/data/snapshot.
 * Run on the server after deploy, then delete this script.
 *   tsx scripts/push-pages.ts            add missing pages only
 *   tsx scripts/push-pages.ts --force    also overwrite existing pages
 */
async function main() {
  const force = process.argv.includes("--force");
  const snapshot = await loadSnapshot();
  if (!snapshot) throw new Error("No content snapshot found in src/data/snapshot.");

  const { pool, db, label } = connect();
  try {
    console.log(`Pushing pages to MySQL at ${label}, snapshot ${snapshot.exportedAt}`);
    console.log(force ? "Mode: force, existing pages will be overwritten.\n" : "Mode: safe, only missing pages will be added.\n");

    const pagesSnapshot = {
      exportedAt: snapshot.exportedAt,
      tours: [],
      destinations: [],
      experiences: [],
      testimonials: [],
      pages: snapshot.pages,
      savedBlocks: snapshot.savedBlocks,
      libraryHotels: [],
      siteOptions: [],
      departures: [],
      discounts: [],
    };

    const photos = await restoreSnapshotPhotos(pagesSnapshot);
    console.log(`Photos: ${photos.restored} of ${photos.total} copied into ${mediaDir()}.`);
    if (photos.missing.length) console.warn(`Warning: ${photos.missing.length} photos are missing from src/data/seed-media.`);

    const summary = await seedFromSnapshot(db, pagesSnapshot, { force });
    for (const [name, count] of [["Pages", summary.pages], ["Saved blocks", summary.savedBlocks]] as const) {
      console.log(`${name.padEnd(14)} added ${count.added}   updated ${count.updated}   skipped ${count.skipped}`);
    }
    console.log("\nDone.");
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error("\nPush failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
