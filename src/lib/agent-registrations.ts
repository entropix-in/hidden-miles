import "server-only";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { agentRegistrations, type AgentRegistrationRow } from "@/db/schema";

export type AdminAgent = Omit<AgentRegistrationRow, "createdAt"> & { createdAt: number };

const toAdmin = (row: AgentRegistrationRow): AdminAgent => ({ ...row, createdAt: row.createdAt.getTime() });

export async function loadAgentRegistrations(): Promise<{ configured: boolean; data: AdminAgent[] }> {
  const db = getDb();
  if (!db) return { configured: false, data: [] };
  const rows = await db.select().from(agentRegistrations).orderBy(desc(agentRegistrations.createdAt));
  return { configured: true, data: rows.map(toAdmin) };
}

export async function loadAgentRegistration(id: string) {
  const db = getDb();
  const numericId = Number(id);
  if (!db || !Number.isInteger(numericId) || numericId <= 0) return undefined;
  const [row] = await db.select().from(agentRegistrations).where(eq(agentRegistrations.id, numericId)).limit(1);
  return row ? toAdmin(row) : undefined;
}
