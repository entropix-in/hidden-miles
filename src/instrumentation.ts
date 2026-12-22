/** Runs the pre-trip reminders hourly and the Google review sync daily while the server is up. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.DISABLE_REMINDER_SCHEDULER === "1") return;
  const { cronSecret } = await import("./lib/cron-secret");
  const secret = cronSecret();
  if (!secret) return;
  const port = process.env.PORT || "3000";
  const run = (job: string) => fetch(`http://127.0.0.1:${port}/api/cron/${job}`, {
    method: "POST", headers: { authorization: `Bearer ${secret}` },
  }).catch(() => undefined);
  setTimeout(() => run("reminders"), 60_000);
  setInterval(() => run("reminders"), 60 * 60_000);
  setTimeout(() => run("google-reviews"), 90_000);
  setInterval(() => run("google-reviews"), 24 * 60 * 60_000);
}
