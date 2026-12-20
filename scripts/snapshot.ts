import { connect } from "./db-env";
import { readSnapshotFromDb, snapshotDir, writeSnapshot } from "@/lib/seed-snapshot";

/** Exports the current site content into src/data/snapshot so `pnpm db:seed` can rebuild it elsewhere. */
async function main() {
  const { pool, db, label } = connect();
  try {
    console.log(`Exporting content from ${label}`);
    const snapshot = await readSnapshotFromDb(db);
    const photos = await writeSnapshot(snapshot);
    console.log(
      [
        `Tours ${snapshot.tours.length}`,
        `Destinations ${snapshot.destinations.length}`,
        `Specialities ${snapshot.experiences.length}`,
        `Reviews ${snapshot.testimonials.length}`,
        `Pages ${snapshot.pages.length}`,
        `Saved blocks ${snapshot.savedBlocks.length}`,
        `Library hotels ${snapshot.libraryHotels.length}`,
        `Site options ${snapshot.siteOptions.length}`,
        `Departures ${snapshot.departures.length}`,
        `Discounts ${snapshot.discounts.length}`,
      ].join(" · "),
    );
    console.log(`Photos: ${photos.photos} referenced, ${photos.copied} newly bundled into src/data/seed-media.`);
    if (photos.missing.length) {
      console.warn(`Warning: ${photos.missing.length} photos were not found in the media directory:\n  ${photos.missing.join("\n  ")}`);
    }
    console.log(`\nDone. Snapshot written to ${snapshotDir}. Commit it with src/data/seed-media.`);
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error("\nSnapshot failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
