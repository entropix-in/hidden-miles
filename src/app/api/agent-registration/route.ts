import { NextResponse } from "next/server";
import { dbErrorMessage, getDb } from "@/db";
import { agentRegistrations } from "@/db/schema";
import { cleanAgentRegistration } from "@/lib/agent-registration";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let payload: Record<string, unknown>;
  try {
    payload = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request body." }, { status: 400 });
  }

  // Honeypot: bots fill every field, people never see this one.
  if (typeof payload.company === "string" && payload.company.trim()) return NextResponse.json({ ok: true });

  const result = cleanAgentRegistration(payload);
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error, field: result.field }, { status: 400 });

  const db = getDb();
  if (!db) {
    console.info("[hidden-miles] agent registration received (database not configured)", result.value);
    return NextResponse.json({ ok: true });
  }

  try {
    await db.insert(agentRegistrations).values({ ...result.value, message: result.value.message || null, status: "new" });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[hidden-miles] failed to save agent registration", error instanceof Error ? error.message : error);
    return NextResponse.json({ ok: false, error: dbErrorMessage(error) }, { status: 500 });
  }
}
