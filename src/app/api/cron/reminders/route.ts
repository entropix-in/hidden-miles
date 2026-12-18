import { NextResponse } from "next/server";
import { cronSecret } from "@/lib/cron-secret";
import { sendDueTripReminders } from "@/lib/trip-reminders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Sends due pre-trip reminders. Called hourly by instrumentation.ts, or by an external cron with the secret. */
export async function POST(request: Request) {
  const secret = cronSecret();
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  try {
    return NextResponse.json({ ok: true, ...(await sendDueTripReminders()) });
  } catch (error) {
    console.error("[hidden-miles] trip reminders failed", error instanceof Error ? error.message : error);
    return NextResponse.json({ ok: false, error: "Reminder run failed." }, { status: 500 });
  }
}
