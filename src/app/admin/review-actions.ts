"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { setTestimonialHidden, syncGoogleReviews } from "@/lib/google-reviews";

function done(notice: string): never {
  revalidatePath("/", "layout");
  redirect(`/admin/testimonials?notice=${encodeURIComponent(notice)}&flash=${Date.now().toString(36)}`);
}

export async function syncGoogleReviewsAction() {
  await requireAdmin();
  let notice: string;
  try {
    const result = await syncGoogleReviews();
    notice = result.configured ? `Imported ${result.imported} Google reviews.` : "Google reviews are not connected yet.";
  } catch (error) {
    notice = error instanceof Error ? error.message : "Review sync failed.";
  }
  done(notice);
}

export async function setTestimonialHiddenAction(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id) || id <= 0) done("Testimonial not found.");
  const hidden = formData.get("hidden") === "1";
  await setTestimonialHidden(id, hidden);
  done(hidden ? "Hidden from the website." : "Shown on the website.");
}
