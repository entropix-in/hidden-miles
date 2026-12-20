"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { dbErrorMessage, getDb } from "@/db";
import { agentRegistrations } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { agentStatuses, cleanAgentRegistration, type AgentStatus } from "@/lib/agent-registration";
import type { ActionResult } from "@/lib/field-error";

function back(formData: FormData) {
  const requested = String(formData.get("returnTo") ?? "");
  return /^\/admin\/agents(?:\/\d+)?(?:\?|$)/.test(requested) ? requested : "/admin/agents";
}

function go(path: string, key: "notice" | "error", message: string): never {
  redirect(`${path}${path.includes("?") ? "&" : "?"}${key}=${encodeURIComponent(message)}&flash=${Date.now().toString(36)}`);
}

function idOf(formData: FormData) {
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id) || id <= 0) throw new Error("Invalid registration.");
  return id;
}

export async function updateAgentStatusAction(formData: FormData) {
  await requireAdmin();
  const path = back(formData);
  const status = String(formData.get("status")) as AgentStatus;
  try {
    const db = getDb();
    if (!db) throw new Error("MySQL is not configured.");
    if (!agentStatuses.includes(status)) throw new Error("Invalid status.");
    await db.update(agentRegistrations).set({ status }).where(eq(agentRegistrations.id, idOf(formData)));
  } catch (error) {
    go(path, "error", dbErrorMessage(error));
  }
  revalidatePath("/admin/agents");
  go(path, "notice", status === "approved" ? "Agent approved." : status === "rejected" ? "Registration declined." : "Marked as new.");
}

export async function deleteAgentAction(formData: FormData) {
  await requireAdmin();
  const path = back(formData).replace(/^\/admin\/agents\/\d+.*/, "/admin/agents");
  try {
    const db = getDb();
    if (!db) throw new Error("MySQL is not configured.");
    await db.delete(agentRegistrations).where(eq(agentRegistrations.id, idOf(formData)));
  } catch (error) {
    go(path, "error", dbErrorMessage(error));
  }
  revalidatePath("/admin/agents");
  go(path, "notice", "Registration deleted.");
}


/** Admin edits to a registration, checked like the public form. */
export async function saveAgentAction(formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  try {
    const db = getDb();
    if (!db) throw new Error("MySQL is not configured.");
    const id = idOf(formData);
    const cleaned = cleanAgentRegistration(Object.fromEntries(formData));
    if (!cleaned.ok) return { error: cleaned.error, field: cleaned.field };
    const [existing] = await db.select({ id: agentRegistrations.id }).from(agentRegistrations)
      .where(eq(agentRegistrations.id, id)).limit(1);
    if (!existing) throw new Error("Registration not found.");
    await db.update(agentRegistrations).set({ ...cleaned.value, message: cleaned.value.message || null })
      .where(eq(agentRegistrations.id, id));
  } catch (error) {
    return { error: dbErrorMessage(error) };
  }
  revalidatePath("/admin/agents");
  return { error: "" };
}
