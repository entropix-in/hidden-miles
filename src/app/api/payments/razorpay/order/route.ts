import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { prepareBooking, cleanField, type BookingPayload } from "@/lib/booking-checkout";
import { createRazorpayOrder, razorpayConfigured, razorpayKeyId, signOrderAmount } from "@/lib/razorpay";
import { recordOrderCreated } from "@/lib/payments";
import { getSessionUser } from "@/lib/user-auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let payload: BookingPayload;
  try {
    payload = (await request.json()) as BookingPayload;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request body." }, { status: 400 });
  }

  // Honeypot: silently accept bot submissions without creating an order.
  if (cleanField(payload.company, 100)) {
    return NextResponse.json({ ok: true, orderId: "honeypot", amount: 0, keyId: "" });
  }

  if (!razorpayConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Online payments are not configured yet. Please call us to complete your booking." },
      { status: 503 },
    );
  }

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ ok: false, requiresAuth: true, error: "Please sign in to book your tour." }, { status: 401 });
  }

  const db = getDb();
  if (!db) {
    return NextResponse.json({ ok: false, error: "Online booking is not available right now. Please call us to reserve your seats." }, { status: 503 });
  }

  const prepared = await prepareBooking(db, payload, user);
  if (!prepared.ok) return NextResponse.json({ ok: false, error: prepared.error }, { status: prepared.status });

  const amount = Math.round(prepared.booking.payNow * 100);
  if (amount < 100) {
    return NextResponse.json({ ok: false, error: "The payable amount is too low for online payment. Please call us." }, { status: 400 });
  }

  try {
    const paymentNotes = {
      tour: prepared.booking.tourSlug.slice(0, 190),
      plan: prepared.booking.plan,
      travellers: String(prepared.booking.travellers),
    };
    const order = await createRazorpayOrder({
      amount,
      receipt: `HM-${Date.now().toString(36)}`,
      notes: paymentNotes,
    });
    try {
      await recordOrderCreated(db, {
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        email: prepared.booking.email,
        phone: prepared.booking.phone,
        description: `${prepared.booking.tourTitle} · ${prepared.booking.plan === "full" ? "Full payment" : prepared.booking.plan === "emi" ? "EMI" : "25% deposit"}`,
        notes: paymentNotes,
      });
    } catch (error) {
      console.error(
        "[hidden-miles] failed to log Razorpay order",
        error instanceof Error ? error.message : error,
      );
    }
    return NextResponse.json({
      ok: true,
      keyId: razorpayKeyId(),
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      orderToken: signOrderAmount(order.id, order.amount),
      payNow: prepared.booking.payNow,
      plan: prepared.booking.plan,
    });
  } catch (error) {
    console.error("[hidden-miles] failed to create Razorpay order", error instanceof Error ? error.message : error);
    return NextResponse.json(
      { ok: false, error: "We could not start the payment. Please try again or call us." },
      { status: 502 },
    );
  }
}
