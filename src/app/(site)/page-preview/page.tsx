import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PreviewReceiver } from "@/components/site/page-preview-receiver";
import { hasAdminSession } from "@/lib/admin-auth";
import { loadDestinations, loadExperiences, loadTestimonials, loadTours } from "@/lib/content";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Preview", robots: { index: false, follow: false } };

/** Rendered inside the page editor's iframe; content arrives over postMessage. */
export default async function PagePreview() {
  if (!(await hasAdminSession())) notFound();
  const [tours, destinations, experiences, testimonials] = await Promise.all([
    loadTours(), loadDestinations(), loadExperiences(), loadTestimonials(),
  ]);
  return <PreviewReceiver catalog={{ tours, destinations, experiences, testimonials }} />;
}
