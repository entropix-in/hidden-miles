import "server-only";
import { cache } from "react";
import { inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { siteOptions } from "@/db/schema";
import { site } from "@/data/site";
import { defaultItineraryTerms } from "@/lib/site-options-defaults";
import { DEFAULT_FAQS, parseFaqs, type Faq } from "@/lib/faqs";
import { DEFAULT_GST_PERCENT } from "@/lib/pricing";

export { defaultItineraryTerms };

export type SiteOptions = {
  /** Terms & conditions printed on every itinerary PDF: a rich-text document (JSON), or legacy plain text. See itinerary-terms.ts. */
  itineraryTerms: string;
  /** New-booking alerts go here. */
  adminEmail: string;
  /** Pre-trip reminder goes this many days before travel. */
  reminderDays: number;
  /** Talk-to-expert phone, e.g. "+91 98204 12345". */
  expertPhone: string;
  /** WhatsApp number with country code, digits only. */
  whatsappNumber: string;
  /** GST percentage added to every booking subtotal, e.g. 18 for 18%. */
  gstPercent: number;
  /** Standard "Good to know" questions for packages without their own. */
  defaultFaqs: Faq[];
};

const keys = ["itineraryTerms", "adminEmail", "reminderDays", "expertPhone", "whatsappNumber", "gstPercent", "defaultFaqs"] as const;

export const defaultSiteOptions: SiteOptions = {
  itineraryTerms: defaultItineraryTerms,
  adminEmail: process.env.ADMIN_NOTIFY_EMAIL?.trim() || site.email,
  reminderDays: 2,
  expertPhone: site.phone,
  whatsappNumber: site.whatsappNumber,
  gstPercent: DEFAULT_GST_PERCENT,
  defaultFaqs: DEFAULT_FAQS,
};

export const loadSiteOptions = cache(async (): Promise<SiteOptions> => {
  const db = getDb();
  if (!db) return defaultSiteOptions;
  try {
    const rows = await db.select().from(siteOptions).where(inArray(siteOptions.optionKey, [...keys]));
    const values = new Map(rows.map((row) => [row.optionKey, row.value]));
    const text = (key: (typeof keys)[number], fallback: string) => values.get(key)?.trim() || fallback;
    const reminder = Number(values.get("reminderDays"));
    const gstValue = values.get("gstPercent")?.trim();
    const gstPercent = gstValue ? Number(gstValue) : NaN;
    return {
      itineraryTerms: text("itineraryTerms", defaultSiteOptions.itineraryTerms),
      adminEmail: text("adminEmail", defaultSiteOptions.adminEmail),
      reminderDays: Number.isInteger(reminder) && reminder >= 1 && reminder <= 14 ? reminder : defaultSiteOptions.reminderDays,
      expertPhone: text("expertPhone", defaultSiteOptions.expertPhone),
      whatsappNumber: text("whatsappNumber", defaultSiteOptions.whatsappNumber).replace(/\D/g, "") || defaultSiteOptions.whatsappNumber,
      gstPercent: Number.isFinite(gstPercent) && gstPercent >= 0 && gstPercent <= 100 ? gstPercent : defaultSiteOptions.gstPercent,
      // A saved empty list is a choice, so only a missing value falls back.
      defaultFaqs: values.has("defaultFaqs") ? parseFaqs(values.get("defaultFaqs")!) : defaultSiteOptions.defaultFaqs,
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

