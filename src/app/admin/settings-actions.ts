"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { parseFaqs } from "@/lib/faqs";
import { saveSiteOptions } from "@/lib/site-options";
import { termsHaveText } from "@/lib/itinerary-terms";

const flash = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
const text = (data: FormData, key: string, max: number) => String(data.get(key) ?? "").trim().slice(0, max);

export async function saveSettingsAction(formData: FormData) {
  await requireAdmin();
  const adminEmail = text(formData, "adminEmail", 190);
  const reminderDays = Number(text(formData, "reminderDays", 3));
  const whatsappNumber = text(formData, "whatsappNumber", 20).replace(/\D/g, "");
  const gstPercentText = text(formData, "gstPercent", 6);
  const gstPercent = Number(gstPercentText);
  const back = "/admin/settings";
  let error = "";
  if (adminEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) error = "Enter a valid admin email address.";
  else if (!Number.isInteger(reminderDays) || reminderDays < 1 || reminderDays > 14) error = "Reminder days must be between 1 and 14.";
  else if (whatsappNumber && whatsappNumber.length < 10) error = "Enter the WhatsApp number with its country code, e.g. 919820412345.";
  else if (!/^\d+(\.\d{1,2})?$/.test(gstPercentText) || gstPercent < 0 || gstPercent > 100) error = "GST percentage must be a number between 0 and 100.";
  const terms = text(formData, "itineraryTerms", 200000);
  if (!error && !termsHaveText(terms)) error = "Add the itinerary terms and conditions.";
  if (!error) {
    try {
      await saveSiteOptions({
        adminEmail,
        reminderDays: String(reminderDays),
        expertPhone: text(formData, "expertPhone", 40),
        whatsappNumber,
        gstPercent: String(gstPercent),
        itineraryTerms: terms,
        defaultFaqs: JSON.stringify(parseFaqs(text(formData, "defaultFaqs", 60000))),
      });
    } catch (cause) {
      error = cause instanceof Error ? cause.message : "Could not save settings.";
    }
  }
  if (error) redirect(`${back}?error=${encodeURIComponent(error)}&flash=${flash()}`);
  revalidatePath("/", "layout");
  redirect(`${back}?notice=${encodeURIComponent("Settings saved.")}&flash=${flash()}`);
}
