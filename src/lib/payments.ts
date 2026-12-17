import "server-only";
import { and, desc, eq, isNull } from "drizzle-orm";
import type { AppDb } from "@/db";
import { paymentEvents, paymentTransactions } from "@/db/schema";

export type RazorpayWebhookBody = {
  id?: string;
  event?: string;
  created_at?: number;
  payload?: Record<string, { entity?: Record<string, unknown> }>;
};

type TransactionRow = typeof paymentTransactions.$inferSelect;

function asString(value: unknown, max = 255) {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : undefined;
}

function asAmount(value: unknown) {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0 ? Math.round(amount) : 0;
}

function asNotes(value: unknown): Record<string, string> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, item]) => item !== null && item !== undefined)
    .map(([key, item]) => [key, String(item).slice(0, 200)]);
  return entries.length ? Object.fromEntries(entries) : undefined;
}

function entity(body: RazorpayWebhookBody, key: "payment" | "order" | "refund") {
  const value = body.payload?.[key]?.entity;
  return value && typeof value === "object" ? value : undefined;
}

async function findTransaction(db: AppDb, paymentId?: string, orderId?: string): Promise<TransactionRow | undefined> {
  if (paymentId) {
    const [row] = await db
      .select()
      .from(paymentTransactions)
      .where(eq(paymentTransactions.paymentId, paymentId))
      .limit(1);
    if (row) return row;
  }
  if (orderId) {
    if (paymentId) {
      const [row] = await db
        .select()
        .from(paymentTransactions)
        .where(and(eq(paymentTransactions.orderId, orderId), isNull(paymentTransactions.paymentId)))
        .orderBy(desc(paymentTransactions.id))
        .limit(1);
      if (row) return row;
    } else {
      const rows = await db
        .select()
        .from(paymentTransactions)
        .where(eq(paymentTransactions.orderId, orderId))
        .orderBy(desc(paymentTransactions.id))
        .limit(10);
      return rows.find((row) => ["captured", "paid", "refunded", "partially_refunded"].includes(row.status))
        ?? rows[0];
    }
  }
  return undefined;
}

export async function recordOrderCreated(db: AppDb, input: {
  orderId: string;
  amount: number;
  currency: string;
  email?: string;
  phone?: string;
  description?: string;
  notes?: Record<string, string>;
}) {
  await db.insert(paymentTransactions).values({
    provider: "razorpay",
    orderId: input.orderId,
    status: "created",
    amount: input.amount,
    currency: input.currency || "INR",
    email: input.email || null,
    phone: input.phone || null,
    description: input.description?.slice(0, 255) || null,
    notes: input.notes ?? null,
    lastEvent: "order.created",
  });
}

export async function recordBookingPayment(db: AppDb, input: {
  bookingId: number;
  orderId: string;
  paymentId: string;
  amount: number;
  currency?: string;
  method?: string | null;
  email?: string;
  phone?: string;
  description?: string;
  notes?: Record<string, string>;
}) {
  const existing = await findTransaction(db, input.paymentId, input.orderId);
  const values = {
    paymentId: input.paymentId,
    orderId: input.orderId,
    bookingId: input.bookingId,
    status: "captured",
    amount: input.amount,
    currency: input.currency || "INR",
    method: input.method?.slice(0, 40) || existing?.method || null,
    email: input.email || existing?.email || null,
    phone: input.phone || existing?.phone || null,
    description: input.description?.slice(0, 255) || existing?.description || null,
    notes: input.notes ?? existing?.notes ?? null,
    lastEvent: "booking.confirmed",
  };

  if (existing) {
    await db.update(paymentTransactions).set(values).where(eq(paymentTransactions.id, existing.id));
    return;
  }
  await db.insert(paymentTransactions).values({ provider: "razorpay", ...values });
}

/**
 * Stores every verified webhook event and keeps the transaction summary in
 * sync with payment / order / refund updates. Safe to receive duplicate events.
 */
export async function applyRazorpayWebhook(
  db: AppDb,
  input: { eventId: string; body: RazorpayWebhookBody },
) {
  const { eventId, body } = input;
  const [seen] = await db
    .select({ id: paymentEvents.id })
    .from(paymentEvents)
    .where(eq(paymentEvents.eventId, eventId))
    .limit(1);
  if (seen) return { duplicate: true };

  const eventType = asString(body.event, 80) ?? "unknown";
  const payment = entity(body, "payment");
  const order = entity(body, "order");
  const refund = entity(body, "refund");

  const paymentId = asString(payment?.id, 120)
    ?? asString(refund?.payment_id, 120)
    ?? asString(order?.payment_id, 120);
  const orderId = asString(payment?.order_id, 120)
    ?? asString(order?.id, 120)
    ?? asString(refund?.order_id, 120);

  await db.insert(paymentEvents).values({
    eventId,
    eventType,
    paymentId: paymentId ?? null,
    orderId: orderId ?? null,
    signatureVerified: true,
    payload: body,
  });

  const existing = await findTransaction(db, paymentId, orderId);
  const updates: Partial<typeof paymentTransactions.$inferInsert> = {
    lastEvent: eventType,
  };

  const amount = asAmount(payment?.amount ?? order?.amount_paid ?? order?.amount);
  const refundAmount = asAmount(refund?.amount);
  if (amount) updates.amount = amount;
  else if (!existing && refundAmount) updates.amount = refundAmount;
  const currency = asString(payment?.currency ?? order?.currency ?? refund?.currency, 8);
  if (currency) updates.currency = currency;
  const method = asString(payment?.method, 40);
  if (method) updates.method = method;
  const email = asString(payment?.email ?? order?.email, 190);
  if (email) updates.email = email;
  const phone = asString(payment?.contact ?? order?.contact, 40);
  if (phone) updates.phone = phone;
  const description = asString(payment?.description ?? order?.description ?? order?.receipt, 255);
  if (description) updates.description = description;
  const notes = asNotes(payment?.notes ?? order?.notes ?? refund?.notes);
  if (notes) updates.notes = notes;
  if (paymentId) updates.paymentId = paymentId;
  if (orderId) updates.orderId = orderId;

  let status: string | undefined;
  if (eventType.startsWith("payment.")) {
    status = asString(payment?.status, 40) ?? eventType.slice("payment.".length);
  } else if (eventType === "order.paid") {
    status = "paid";
  } else if (eventType.startsWith("order.")) {
    status = asString(order?.status, 40) ?? eventType.slice("order.".length);
  } else if (eventType.startsWith("refund.")) {
    const refundId = asString(refund?.id, 120);
    if (refundId) updates.refundId = refundId;
    if (refundAmount) {
      const previous = existing?.refundedAmount ?? 0;
      const sameRefund = Boolean(existing?.refundId && refundId && existing.refundId === refundId);
      updates.refundedAmount = sameRefund
        ? Math.max(previous, refundAmount)
        : previous + refundAmount;
    }
    const refundStatus = asString(refund?.status, 40);
    const total = updates.amount ?? existing?.amount ?? 0;
    const refunded = updates.refundedAmount ?? existing?.refundedAmount ?? 0;
    if (eventType === "refund.processed" || refundStatus === "processed") {
      status = total > 0 && refunded >= total ? "refunded" : "partially_refunded";
    } else if (eventType === "refund.failed") {
      status = existing?.status ?? "captured";
    } else {
      status = existing?.status ?? "refund_created";
    }
  }

  if (existing && status && ["captured", "paid", "partially_refunded", "refunded"].includes(existing.status)
    && ["failed", "created", "attempted"].includes(status)) {
    status = existing.status;
  }

  if (existing) {
    await db
      .update(paymentTransactions)
      .set({ ...updates, status: status ?? existing.status })
      .where(eq(paymentTransactions.id, existing.id));
  } else {
    await db.insert(paymentTransactions).values({
      provider: "razorpay",
      status: status ?? "created",
      amount: updates.amount ?? 0,
      currency: updates.currency ?? "INR",
      paymentId: paymentId ?? null,
      orderId: orderId ?? null,
      method: updates.method ?? null,
      email: updates.email ?? null,
      phone: updates.phone ?? null,
      description: updates.description ?? null,
      notes: updates.notes ?? null,
      refundedAmount: updates.refundedAmount ?? 0,
      refundId: updates.refundId ?? null,
      lastEvent: eventType,
    });
  }

  return { duplicate: false, paymentId, orderId, eventType };
}
