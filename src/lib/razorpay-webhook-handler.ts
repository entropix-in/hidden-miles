import "server-only";
import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { applyRazorpayWebhook, type RazorpayWebhookBody } from "@/lib/payments";
import { notifyBookingPaymentWebhook } from "@/lib/booking-payment-notifications";
import { razorpayWebhookConfigured, verifyRazorpayWebhookSignature } from "@/lib/razorpay";

export async function handleRazorpayWebhook(request: Request) {
  if (!razorpayWebhookConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Razorpay webhook secret is not configured." },
      { status: 503 },
    );
  }

  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature")?.trim() ?? "";
  if (!signature || !verifyRazorpayWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ ok: false, error: "Invalid webhook signature." }, { status: 400 });
  }

  let body: RazorpayWebhookBody;
  try {
    body = JSON.parse(rawBody) as RazorpayWebhookBody;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid webhook body." }, { status: 400 });
  }

  const eventId = request.headers.get("x-razorpay-event-id")?.trim()
    || body.id?.trim()
    || `evt_${createHash("sha256").update(rawBody).digest("hex").slice(0, 40)}`;

  const db = getDb();
  if (!db) {
    console.error("[hidden-miles] Razorpay webhook received without a database");
    return NextResponse.json({ ok: false, error: "Database not configured." }, { status: 500 });
  }

  try {
    const result = await applyRazorpayWebhook(db, { eventId, body });
    if (!result.duplicate) {
      const eventType = typeof body.event === "string" && body.event.trim()
        ? body.event.trim().slice(0, 80)
        : "unknown";
      // Customer emails are best-effort and must never fail the webhook.
      await notifyBookingPaymentWebhook(db, { eventId, eventType, body }).catch((error) => {
        console.error(
          "[hidden-miles] booking payment notification failed",
          error instanceof Error ? error.message : error,
        );
      });
    }
    return NextResponse.json({ ok: true, duplicate: result.duplicate });
  } catch (error) {
    console.error(
      "[hidden-miles] failed to process Razorpay webhook",
      error instanceof Error ? error.message : error,
    );
    return NextResponse.json({ ok: false, error: "Could not record webhook event." }, { status: 500 });
  }
}
