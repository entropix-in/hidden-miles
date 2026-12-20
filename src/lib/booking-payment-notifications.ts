import "server-only";
import { and, desc, eq, ne } from "drizzle-orm";
import type { AppDb } from "@/db";
import { bookings, paymentEvents, paymentTransactions } from "@/db/schema";
import {
  hasOutstandingBalance,
  sendBookingAwaitingPaymentEmail,
  sendBookingPaymentReceivedEmail,
  sendOrderAwaitingPaymentEmail,
  type MailBooking,
} from "@/lib/booking-mail";

type WebhookBody = {
  id?: string;
  event?: string;
  payload?: Record<string, { entity?: Record<string, unknown> }>;
};

type BookingRow = typeof bookings.$inferSelect;

function asString(value: unknown, max = 255) {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : undefined;
}

function entity(body: WebhookBody, key: "payment" | "order") {
  const value = body.payload?.[key]?.entity;
  return value && typeof value === "object" ? value : undefined;
}

function asNotes(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .filter(([, item]) => item !== null && item !== undefined)
      .map(([key, item]) => [key, String(item).slice(0, 200)]),
  );
}

function asRupees(paise: unknown) {
  const amount = Number(paise);
  return Number.isFinite(amount) && amount > 0 ? Math.round(amount / 100) : 0;
}

function toMailBooking(row: BookingRow): MailBooking {
  return {
    id: Number(row.id),
    tourSlug: row.tourSlug,
    tourTitle: row.tourTitle,
    startDate: row.startDate ?? null,
    name: row.name,
    email: row.email,
    phone: row.phone,
    travellers: Number(row.travellers),
    amount: Number(row.amount),
    paidAmount: Number(row.paidAmount),
    paymentPlan: row.paymentPlan ?? null,
    tier: row.tier ?? null,
    city: row.city ?? null,
    status: row.status,
  };
}

async function findBooking(
  db: AppDb,
  lookup: { bookingId?: string; orderId?: string; paymentId?: string },
): Promise<BookingRow | undefined> {
  const bookingId = Number(lookup.bookingId);
  if (Number.isSafeInteger(bookingId) && bookingId > 0) {
    const [row] = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1);
    if (row) return row;
  }
  if (lookup.orderId) {
    const [row] = await db
      .select()
      .from(bookings)
      .where(eq(bookings.paymentOrderId, lookup.orderId))
      .limit(1);
    if (row) return row;
  }
  if (lookup.paymentId) {
    const [row] = await db
      .select()
      .from(bookings)
      .where(eq(bookings.paymentId, lookup.paymentId))
      .limit(1);
    if (row) return row;
  }
  return undefined;
}

/**
 * Booking lifecycle emails for verified Razorpay webhooks.
 * The checkout API already sends the receipt for the first payment; this handles
 * later payments (e.g. a balance) and payments that failed.
 */
export async function notifyBookingPaymentWebhook(
  db: AppDb,
  input: { eventId: string; eventType: string; body: WebhookBody },
) {
  const payment = entity(input.body, "payment");
  const order = entity(input.body, "order");
  const paymentId = asString(payment?.id, 120) ?? asString(order?.payment_id, 120);
  const orderId = asString(payment?.order_id, 120) ?? asString(order?.id, 120);
  const notes = { ...asNotes(order?.notes), ...asNotes(payment?.notes) };
  const bookingId = notes.bookingId ?? notes.booking_id;

  if (input.eventType === "payment.captured" || input.eventType === "order.paid") {
    if (!paymentId) return;
    const booking = await findBooking(db, { bookingId, orderId, paymentId });
    if (!booking || booking.status === "cancelled") return;
    // The first payment is recorded (and emailed) by /api/bookings. Skip it and
    // any duplicate successful event for the same payment so nobody is emailed twice.
    if (booking.paymentId === paymentId) return;
    const amount = asRupees(payment?.amount ?? order?.amount_paid ?? order?.amount);
    if (!amount) return;
    const [used] = await db
      .select({ id: bookings.id })
      .from(bookings)
      .where(eq(bookings.paymentId, paymentId))
      .limit(1);
    if (used) return;

    const method = asString(payment?.method, 40) ?? null;
    const paidAmount = Number(booking.paidAmount) + amount;
    await db
      .update(bookings)
      .set({
        paidAmount,
        paymentId,
        paymentMethod: method ?? booking.paymentMethod,
        paymentOrderId: booking.paymentOrderId ?? orderId ?? null,
      })
      .where(eq(bookings.id, booking.id));
    const updated = { ...booking, paidAmount, paymentId, paymentMethod: method ?? booking.paymentMethod };
    await sendBookingPaymentReceivedEmail(toMailBooking(updated), { amount, paymentId, method }).catch((error) => {
      console.error(
        "[hidden-miles] failed to email payment receipt for booking",
        booking.id,
        error instanceof Error ? error.message : error,
      );
      return false;
    });
    return;
  }

  if (input.eventType !== "payment.failed") return;

  // One "payment awaited" email per order, even if the customer retries and fails again.
  if (orderId) {
    const [earlier] = await db
      .select({ id: paymentEvents.id })
      .from(paymentEvents)
      .where(and(
        eq(paymentEvents.orderId, orderId),
        eq(paymentEvents.eventType, "payment.failed"),
        ne(paymentEvents.eventId, input.eventId),
      ))
      .limit(1);
    if (earlier) return;
  }

  const booking = await findBooking(db, { bookingId, orderId, paymentId });
  if (booking) {
    if (booking.status !== "cancelled" && hasOutstandingBalance(toMailBooking(booking))) {
      await sendBookingAwaitingPaymentEmail(toMailBooking(booking), {
        attemptedAmount: asRupees(payment?.amount ?? order?.amount),
        paymentId,
      }).catch((error) => {
        console.error(
          "[hidden-miles] failed to email payment pending notice for booking",
          booking.id,
          error instanceof Error ? error.message : error,
        );
        return false;
      });
    }
    return;
  }

  // Checkout failed before a booking row existed: use the order summary saved at checkout.
  const transaction = orderId
    ? (await db
      .select()
      .from(paymentTransactions)
      .where(eq(paymentTransactions.orderId, orderId))
      .orderBy(desc(paymentTransactions.id))
      .limit(1))[0]
    : paymentId
      ? (await db
        .select()
        .from(paymentTransactions)
        .where(eq(paymentTransactions.paymentId, paymentId))
        .orderBy(desc(paymentTransactions.id))
        .limit(1))[0]
      : undefined;
  if (!transaction?.email) return;
  if (["captured", "paid", "refunded", "partially_refunded"].includes(transaction.status)) return;
  const txNotes = transaction.notes ?? {};
  const tourSlug = asString(txNotes.tour, 190) ?? "";
  const amount = asRupees(transaction.amount);
  if (!tourSlug || !amount) return;
  const tourTitle = transaction.description?.split(" · ")[0]?.trim() || tourSlug;
  const travellers = Math.max(1, Number(txNotes.travellers) || 1);
  const plan = asString(txNotes.plan, 20) ?? "full";
  await sendOrderAwaitingPaymentEmail({
    email: transaction.email,
    tourTitle,
    tourSlug,
    plan,
    travellers,
    amount,
    orderId: orderId ?? transaction.orderId ?? null,
  }).catch((error) => {
    console.error(
      "[hidden-miles] failed to email payment pending notice for order",
      orderId ?? transaction.orderId ?? "",
      error instanceof Error ? error.message : error,
    );
    return false;
  });
}
