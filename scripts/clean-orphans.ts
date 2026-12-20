import type { RowDataPacket } from "mysql2/promise";
import { connect } from "./db-env";

/**
 * Removes rows left behind by packages that were hard-deleted before deletes became soft deletes:
 * departure dates, booking requests, saved-trip rows and discount links whose package no longer exists.
 *
 * Dry run by default. Pass --apply to delete.
 * Paid bookings (any payment recorded) are never deleted: they are listed so you can refund or
 * reconcile them first, and the departure dates they use are kept.
 *
 *   pnpm db:clean-orphans            # report only
 *   pnpm db:clean-orphans --apply    # delete
 */
const apply = process.argv.includes("--apply");

const orphanTour = (column: string) => `NOT EXISTS (SELECT 1 FROM tours t WHERE t.slug = ${column})`;

async function main() {
  const { pool, label } = connect();
  const rows = async (sql: string, params: unknown[] = []) => (await pool.query<RowDataPacket[]>(sql, params))[0];

  try {
    console.log(`${apply ? "Cleaning" : "Dry run on"} ${label}\n`);

    const bookings = await rows(
      `SELECT id, tour_slug, start_date, name, status, paid_amount, payment_id FROM bookings b WHERE ${orphanTour("b.tour_slug")}`,
    );
    const paid = bookings.filter((b) => Number(b.paid_amount) > 0 || b.payment_id);
    const unpaid = bookings.filter((b) => !paid.includes(b));
    const unpaidIds = unpaid.map((b) => Number(b.id));
    const paidIds = paid.map((b) => Number(b.id));

    const departures = await rows(
      `SELECT d.id, d.tour_slug, d.start_date FROM tour_departures d WHERE ${orphanTour("d.tour_slug")}`,
    );
    const keptDepartureIds = new Set(paidIds.length
      ? (await rows(`SELECT DISTINCT departure_id FROM bookings WHERE id IN (?) AND departure_id IS NOT NULL`, [paidIds]))
        .map((r) => Number(r.departure_id))
      : []);
    const departureIds = departures.map((d) => Number(d.id)).filter((id) => !keptDepartureIds.has(id));

    const [saved] = await rows(`SELECT COUNT(*) AS n FROM saved_tours s WHERE ${orphanTour("s.tour_slug")}`);
    const [discountLinks] = await rows(
      `SELECT COUNT(*) AS n FROM discount_tours dt WHERE NOT EXISTS (SELECT 1 FROM tours t WHERE t.id = dt.tour_id)`,
    );

    console.log(`Booking requests for missing packages: ${bookings.length} (${unpaid.length} unpaid to delete, ${paid.length} paid kept)`);
    for (const b of unpaid) console.log(`  delete booking #${b.id} ${b.tour_slug} ${b.start_date ?? ""} ${b.name} (${b.status})`);
    for (const b of paid) console.log(`  KEEP paid booking #${b.id} ${b.tour_slug} ${b.start_date ?? ""} ${b.name}: refund or reconcile it by hand`);
    console.log(`Departure dates for missing packages: ${departures.length} (${departureIds.length} to delete, ${keptDepartureIds.size} kept for paid bookings)`);
    for (const d of departures) {
      console.log(`  ${keptDepartureIds.has(Number(d.id)) ? "KEEP" : "delete"} departure #${d.id} ${d.tour_slug} ${d.start_date}`);
    }
    console.log(`Saved-trip rows: ${saved.n}`);
    console.log(`Discount package links: ${discountLinks.n}`);

    if (!apply) {
      console.log("\nNothing changed. Run again with --apply to delete.");
      return;
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      if (unpaidIds.length) {
        await conn.query(`DELETE FROM booking_notes WHERE booking_id IN (?)`, [unpaidIds]);
        await conn.query(`UPDATE payment_transactions SET booking_id = NULL WHERE booking_id IN (?)`, [unpaidIds]);
        await conn.query(`DELETE FROM bookings WHERE id IN (?)`, [unpaidIds]);
      }
      if (departureIds.length) {
        await conn.query(`DELETE FROM discount_departures WHERE departure_id IN (?)`, [departureIds]);
        await conn.query(`UPDATE bookings SET departure_id = NULL WHERE departure_id IN (?)`, [departureIds]);
        await conn.query(`DELETE FROM tour_departures WHERE id IN (?)`, [departureIds]);
      }
      await conn.query(`DELETE s FROM saved_tours s WHERE ${orphanTour("s.tour_slug")}`);
      await conn.query(`DELETE dt FROM discount_tours dt WHERE NOT EXISTS (SELECT 1 FROM tours t WHERE t.id = dt.tour_id)`);
      await conn.commit();
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
    console.log("\nDone.");
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error("\nCleanup failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
