import "server-only";
import { cache } from "react";
import { inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { siteOptions } from "@/db/schema";
import { site } from "@/data/site";

export const defaultItineraryTerms = `Booking & payment
A booking is held once the selected deposit (25%, 50% or full payment) is received. The balance must be paid 30 days before the travel date, failing which the booking may be cancelled under the cancellation policy below.

Cancellation
Cancellations must be sent in writing. 45 days or more before travel: 10% of the tour cost is retained. 44–30 days: 25%. 29–15 days: 50%. 14 days or less, or no-show: no refund.

Prices
Prices are per person in Indian Rupees and include GST unless stated otherwise. Hotel, transport and fuel costs can change; any increase before final payment will be passed on.

Itinerary changes
The itinerary is a guide. Weather, road conditions, local restrictions or events beyond our control may change the order of sightseeing or the hotels used. Hotels of a similar standard will be provided where a listed hotel is unavailable.

Travel documents
Every traveller must carry valid government photo ID, and a passport and visa where required. Hidden Miles is not responsible for travel denied because of missing documents.

Liability
Hidden Miles acts as an agent for hotels, transport companies and other suppliers and is not liable for injury, loss, damage or delay caused by them. Travel insurance is strongly recommended.`;

export type SiteOptions = {
  /** Terms & conditions printed on every itinerary PDF. Blank lines separate sections; a section's first line is its title. */
  itineraryTerms: string;
  /** New-booking alerts go here. */
  adminEmail: string;
  /** Pre-trip reminder goes this many days before travel. */
  reminderDays: number;
  /** Talk-to-expert phone, e.g. "+91 98204 12345". */
  expertPhone: string;
  /** WhatsApp number with country code, digits only. */
  whatsappNumber: string;
};

const keys = ["itineraryTerms", "adminEmail", "reminderDays", "expertPhone", "whatsappNumber"] as const;

export const defaultSiteOptions: SiteOptions = {
  itineraryTerms: defaultItineraryTerms,
  adminEmail: process.env.ADMIN_NOTIFY_EMAIL?.trim() || site.email,
  reminderDays: 2,
  expertPhone: site.phone,
  whatsappNumber: site.whatsappNumber,
};

export const loadSiteOptions = cache(async (): Promise<SiteOptions> => {
  const db = getDb();
  if (!db) return defaultSiteOptions;
  try {
    const rows = await db.select().from(siteOptions).where(inArray(siteOptions.optionKey, [...keys]));
    const values = new Map(rows.map((row) => [row.optionKey, row.value]));
    const text = (key: (typeof keys)[number], fallback: string) => values.get(key)?.trim() || fallback;
    const reminder = Number(values.get("reminderDays"));
    return {
      itineraryTerms: text("itineraryTerms", defaultSiteOptions.itineraryTerms),
      adminEmail: text("adminEmail", defaultSiteOptions.adminEmail),
      reminderDays: Number.isInteger(reminder) && reminder >= 1 && reminder <= 14 ? reminder : defaultSiteOptions.reminderDays,
      expertPhone: text("expertPhone", defaultSiteOptions.expertPhone),
      whatsappNumber: text("whatsappNumber", defaultSiteOptions.whatsappNumber).replace(/\D/g, "") || defaultSiteOptions.whatsappNumber,
    };
  } catch {
    return defaultSiteOptions;
  }
});

export async function saveSiteOptions(values: Partial<Record<(typeof keys)[number], string>>) {
  const db = getDb();
  if (!db) throw new Error("The database is not configured.");
  for (const [optionKey, value] of Object.entries(values)) {
    if (value === undefined) continue;
    await db.insert(siteOptions).values({ optionKey, value }).onDuplicateKeyUpdate({ set: { value } });
  }
}

