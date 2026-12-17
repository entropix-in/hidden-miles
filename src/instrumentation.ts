/** Runs the pre-trip reminder job every hour while the server is up. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.DISABLE_REMINDER_SCHEDULER === "1") return;
  const { cronSecret } = await import("./lib/cron-secret");
  const secret = cronSecret();
  if (!secret) return;
  const port = process.env.PORT || "3000";
  const run = () => fetch(`http://127.0.0.1:${port}/api/cron/reminders`, {
    method: "POST", headers: { authorization: `Bearer ${secret}` },
  }).catch(() => undefined);
  setTimeout(run, 60_000);
  setInterval(run, 60 * 60_000);
}
