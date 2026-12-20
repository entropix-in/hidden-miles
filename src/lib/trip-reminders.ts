import "server-only";
import { and, between, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { bookings } from "@/db/schema";
import { sendTripReminderEmail } from "@/lib/booking-mail";
import { loadSiteOptions } from "@/lib/site-options";

/** Today's date in India (YYYY-MM-DD), plus `days`. */
function indiaDate(days = 0) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Emails every traveller whose trip starts within the reminder window and hasn't been reminded yet. */
export async function sendDueTripReminders() {
  const db = getDb();
  if (!db) return { sent: 0, failed: 0 };
  const { reminderDays } = await loadSiteOptions();
  const today = indiaDate();
  const rows = await db.select().from(bookings).where(and(
    eq(bookings.status, "confirmed"),
    isNull(bookings.reminderSentAt),
    between(bookings.startDate, indiaDate(1), indiaDate(reminderDays)),
  ));
  let sent = 0;
  let failed = 0;
  for (const row of rows) {
    if (!row.startDate) continue;
    const daysBefore = Math.round((Date.parse(`${row.startDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
    // Claim the row first so concurrent runs never email the same traveller twice.
    const [claim] = await db.update(bookings).set({ reminderSentAt: new Date() })
      .where(and(isNull(bookings.reminderSentAt), eq(bookings.id, row.id), eq(bookings.status, "confirmed")));
    if (!claim.affectedRows) continue;
    const ok = await sendTripReminderEmail({
      ...row, id: Number(row.id), travellers: Number(row.travellers), amount: Number(row.amount), paidAmount: Number(row.paidAmount),
    }, daysBefore);
    if (ok) sent += 1;
    else {
      failed += 1;
      await db.update(bookings).set({ reminderSentAt: null }).where(eq(bookings.id, row.id));
    }
  }
  return { sent, failed };
}
