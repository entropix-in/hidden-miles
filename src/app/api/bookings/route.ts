import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { dbErrorMessage, getDb } from "@/db";
import { bookings } from "@/db/schema";
import { cleanField, planLabel, prepareBooking, type BookingPayload } from "@/lib/booking-checkout";
import { getSessionUser } from "@/lib/user-auth";
import {
  fetchRazorpayPayment,
  razorpayConfigured,
  verifyOrderAmountToken,
  verifyRazorpaySignature,
} from "@/lib/razorpay";
import { recordBookingPayment } from "@/lib/payments";
import { sendAdminNewBookingEmail, sendBookingReceivedEmail } from "@/lib/booking-mail";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let payload: BookingPayload;
  try {
    payload = (await request.json()) as BookingPayload;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request body." }, { status: 400 });
  }

  // Honeypot: silently accept bot submissions without writing anything.
  if (cleanField(payload.company, 100)) return NextResponse.json({ ok: true });

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, requiresAuth: true, error: "Please sign in to book your tour." },
      { status: 401 },
    );
  }

  if (!razorpayConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Online payments are not configured yet. Please call us to complete your booking." },
      { status: 503 },
    );
  }

  const db = getDb();
  if (!db) {
    return NextResponse.json(
      { ok: false, error: "Online booking is not available right now. Please call us to reserve your seats." },
      { status: 503 },
    );
  }

  const orderId = cleanField(payload.razorpayOrderId, 120);
  const paymentId = cleanField(payload.razorpayPaymentId, 120);
  const signature = cleanField(payload.razorpaySignature, 200);
  const orderToken = cleanField(payload.razorpayOrderToken, 200);
  if (!orderId || !paymentId || !signature || !orderToken) {
    return NextResponse.json(
      { ok: false, error: "Payment details are missing. Please complete payment with Razorpay." },
      { status: 400 },
    );
  }

  const prepared = await prepareBooking(db, payload, user);
  if (!prepared.ok) {
    return NextResponse.json({ ok: false, error: prepared.error }, { status: prepared.status });
  }
  const booking = prepared.booking;
  const expectedPaise = Math.round(booking.payNow * 100);

  if (!verifyOrderAmountToken(orderId, expectedPaise, orderToken)) {
    return NextResponse.json(
      { ok: false, error: "Payment amount does not match this booking. Please try again." },
      { status: 400 },
    );
  }

  if (!verifyRazorpaySignature({ orderId, paymentId, signature })) {
    return NextResponse.json(
      { ok: false, error: "Payment verification failed. Please try again or contact us." },
      { status: 400 },
    );
  }

  // Best-effort: fetch the payment to record the actual method. A valid
  // signature already proves Razorpay created this payment for our order.
  let paymentMethod: string | null = null;
  try {
    const payment = await fetchRazorpayPayment(paymentId);
    if (payment.order_id !== orderId) {
      return NextResponse.json(
        { ok: false, error: "Payment verification failed. Please contact us." },
        { status: 400 },
      );
    }
    if (Number(payment.amount) !== expectedPaise) {
      return NextResponse.json(
        { ok: false, error: "Payment amount does not match this booking. Please contact us." },
        { status: 400 },
      );
    }
    if (payment.status !== "captured" && payment.status !== "authorized") {
      return NextResponse.json(
        { ok: false, error: "Payment is not complete yet. Please try again or contact us." },
        { status: 400 },
      );
    }
    paymentMethod = payment.method ? String(payment.method).slice(0, 40) : null;
  } catch (error) {
    console.error(
      "[hidden-miles] could not fetch Razorpay payment details",
      error instanceof Error ? error.message : error,
    );
  }

  try {
    const [used] = await db
      .select({ id: bookings.id })
      .from(bookings)
      .where(eq(bookings.paymentId, paymentId))
      .limit(1);
    if (used) {
      return NextResponse.json(
        { ok: false, error: `This payment has already been used for booking #${Number(used.id)}.` },
        { status: 409 },
      );
    }

    const [inserted] = await db.insert(bookings).values({
      departureId: booking.departureId,
      userId: user.id,
      tourSlug: booking.tourSlug,
      tourTitle: booking.tourTitle,
      startDate: booking.startDate,
      name: booking.name,
      email: booking.email,
      phone: booking.phone,
      travellers: booking.travellers,
      children: booking.children,
      amount: booking.total,
      city: booking.cityName,
      originCity: booking.originCity,
      originState: booking.originState,
      addons: booking.addons.length ? booking.addons : null,
      discountId: booking.discountId,
      discountName: booking.discountName,
      discountCode: booking.discountCode,
      discountAmount: booking.discountAmount,
      paymentOrderId: orderId,
      paymentId,
      paymentMethod,
      paymentPlan: booking.plan,
      paidAmount: booking.payNow,
      tier: booking.tier,
      notes: booking.notes || null,
      // Private tours wait for the team to reserve hotels; group seats are confirmed at once.
      status: booking.tier ? "pending" : "confirmed",
    });

    const bookingId = Number(inserted.insertId);
    try {
      await recordBookingPayment(db, {
        bookingId,
        orderId,
        paymentId,
        amount: expectedPaise,
        currency: "INR",
        method: paymentMethod,
        email: booking.email,
        phone: booking.phone,
        description: `${booking.tourTitle} · ${planLabel(booking.plan)}`,
        notes: {
          tour: booking.tourSlug.slice(0, 190),
          plan: booking.plan,
          travellers: String(booking.travellers),
        },
      });
    } catch (error) {
      console.error(
        "[hidden-miles] failed to log payment transaction",
        error instanceof Error ? error.message : error,
      );
    }

    const mailBooking = {
      id: bookingId, tourSlug: booking.tourSlug, tourTitle: booking.tourTitle, startDate: booking.startDate,
      name: booking.name, email: booking.email, phone: booking.phone, travellers: booking.travellers, children: booking.children,
      amount: booking.total, paidAmount: booking.payNow, paymentPlan: booking.plan, tier: booking.tier,
      city: booking.cityName, status: booking.tier ? "pending" as const : "confirmed" as const,
    };
    // Email never blocks or fails the booking.
    await Promise.allSettled([sendBookingReceivedEmail(mailBooking), sendAdminNewBookingEmail(mailBooking)]);

    return NextResponse.json({
      ok: true,
      status: mailBooking.status,
      amount: booking.total,
      paidAmount: booking.payNow,
      bookingId,
    });
  } catch (error) {
    console.error(
      "[hidden-miles] failed to save booking to MySQL",
      error instanceof Error ? error.message : error,
    );
    return NextResponse.json({ ok: false, error: dbErrorMessage(error) }, { status: 500 });
  }
}
