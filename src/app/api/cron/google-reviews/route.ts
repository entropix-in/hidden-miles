import { NextResponse } from "next/server";
import { cronSecret } from "@/lib/cron-secret";
import { syncGoogleReviews } from "@/lib/google-reviews";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Pulls Google reviews into testimonials. Called daily by instrumentation.ts. */
export async function POST(request: Request) {
  const secret = cronSecret();
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  try {
    return NextResponse.json({ ok: true, ...(await syncGoogleReviews()) });
  } catch (error) {
    console.error("[hidden-miles] Google review sync failed", error instanceof Error ? error.message : error);
    return NextResponse.json({ ok: false, error: "Review sync failed." }, { status: 500 });
  }
}
