import type { Metadata } from "next";
import { PageBlocks } from "@/components/site/page-block-view";
import { loadDestinations, loadExperiences, loadTestimonials, loadTours } from "@/lib/content";
import { loadLandingPage } from "@/lib/pages";
import { homeTemplate } from "@/lib/page-templates";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const page = await loadLandingPage();
  return page?.description ? { description: page.description } : {};
}

/** The landing page built in Admin → Pages. */
export default async function HomePage() {
  const [page, tours, destinations, experiences, testimonials] = await Promise.all([
    loadLandingPage(), loadTours(), loadDestinations(), loadExperiences(), loadTestimonials(),
  ]);
  const blocks = page?.blocks ?? homeTemplate({ destinations, experiences }).blocks;
  return (
    <PageBlocks blocks={blocks} title=""
      catalog={{ tours, destinations, experiences, testimonials }} />
  );
}
