import { connect } from "./db-env";
import {
  markContentSeeded,
  seedSampleActivity,
  seedStaticContent,
  seedUsers,
  type SeedCount,
} from "@/lib/seed";
import { destinations } from "@/data/destinations";
import { experiences } from "@/data/experiences";
import { tours } from "@/data/tours";
import { mediaDir } from "@/lib/media";
import { localiseSeedPhotos } from "@/lib/seed-photos";
import { loadSnapshot, restoreSnapshotPhotos, seedFromSnapshot } from "@/lib/seed-snapshot";

function line(label: string, count: SeedCount) {
  return `${label.padEnd(14)} added ${String(count.added).padStart(3)}   updated ${String(
    count.updated,
  ).padStart(3)}   skipped ${String(count.skipped).padStart(3)}`;
}

async function main() {
  const force = process.argv.includes("--force");
  const usersOnly = process.argv.includes("--users");
  const demo = process.argv.includes("--demo");
  const starter = process.argv.includes("--starter");
  const { pool, db, label } = connect();

  try {
    const snapshot = usersOnly || starter ? null : await loadSnapshot();

    console.log(`Seeding MySQL at ${label}`);
    console.log(
      force
        ? "Mode: force — existing rows will be overwritten.\n"
        : "Mode: safe — only missing rows will be added.\n",
    );

    if (usersOnly) {
      const usersSummary = await seedUsers(db, { force });
      console.log(line("Users", usersSummary));
      console.log("\nDone. Traveller accounts are ready in the database.");
      return;
    }

    if (snapshot) {
      console.log(`Using content snapshot from ${snapshot.exportedAt} (src/data/snapshot).`);
      const photos = await restoreSnapshotPhotos(snapshot);
      console.log(`Photos: ${photos.restored} of ${photos.total} copied into ${mediaDir()}.`);
      if (photos.missing.length) {
        console.warn(`Warning: ${photos.missing.length} photos are missing from src/data/seed-media.`);
      }
      const summary = await seedFromSnapshot(db, snapshot, { force });
      await markContentSeeded(db);
      console.log("");
      console.log(line("Tours", summary.tours));
      console.log(line("Destinations", summary.destinations));
      console.log(line("Specialities", summary.experiences));
      console.log(line("Reviews", summary.testimonials));
      console.log(line("Pages", summary.pages));
      console.log(line("Saved blocks", summary.savedBlocks));
      console.log(line("Hotels", summary.libraryHotels));
      console.log(line("Site options", summary.siteOptions));
      console.log(line("Departures", summary.departures));
      console.log(line("Discounts", summary.discounts));

      if (demo) {
        const activity = await seedSampleActivity(db, { force });
        console.log(line("Demo bookings", activity.bookings));
        console.log(line("Demo enquiries", activity.enquiries));
        console.log(line("Demo users", activity.users));
      }
      console.log("\nDone. Site content is ready in the database.");
      return;
    }

    console.log(`Downloading starter photos into ${mediaDir()}`);
    const photos = await localiseSeedPhotos(tours, destinations, experiences);
    console.log(
      `Photos: ${photos.bundled} bundled, ${photos.downloaded} downloaded, ${photos.cached} cached, ${photos.failed} failed (of ${photos.total}).\n`,
    );

    const summary = await seedStaticContent(db, { force });
    await markContentSeeded(db);
    const activity = await seedSampleActivity(db, { force });

    console.log(line("Tours", summary.tours));
    console.log(line("Destinations", summary.destinations));
    console.log(line("Experiences", summary.experiences));
    console.log(line("Reviews", summary.testimonials));
    console.log(line("Discounts", activity.discounts));
    console.log(line("Departures", activity.departures));
    console.log(line("Bookings", activity.bookings));
    console.log(line("Enquiries", activity.enquiries));
    console.log(line("Users", activity.users));

    const specialityCoverage = experiences.map((experience) => ({
      label: experience.shortTitle,
      count: tours.filter((tour) =>
        tour.experiences.includes(experience.slug),
      ).length,
    }));
    console.log(
      `\nSpeciality coverage: ${specialityCoverage
        .map((item) => `${item.label} ${item.count}`)
        .join(" · ")}`,
    );
    const sparse = specialityCoverage.filter((item) => item.count < 8);
    if (sparse.length) {
      console.warn(
        `Warning: ${sparse
          .map((item) => `${item.label} has only ${item.count}`)
          .join(", ")}. Each speciality should have at least 8 tours.`,
      );
    }

    console.log("\nDone. Starter content is ready in the database.");
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error("\nSeeding failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
