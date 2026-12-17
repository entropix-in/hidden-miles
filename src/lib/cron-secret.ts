import { createHash } from "node:crypto";

/** CRON_SECRET, or one derived from the admin session secret so the built-in scheduler works without extra setup. */
export function cronSecret() {
  const explicit = process.env.CRON_SECRET?.trim();
  if (explicit) return explicit;
  const base = process.env.ADMIN_SESSION_SECRET?.trim();
  return base ? createHash("sha256").update(`cron:${base}`).digest("hex") : "";
}
