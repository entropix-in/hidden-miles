import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageBlocks } from "@/components/site/page-block-view";
import { hasAdminSession } from "@/lib/admin-auth";
import { loadDestinations, loadExperiences, loadTestimonials, loadTours } from "@/lib/content";
import { loadPreviewPage, loadPublishedPage } from "@/lib/pages";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ preview?: string }>;
};

/** Admins can preview drafts with ?preview=<page id>. */
async function loadPage({ params, searchParams }: Props) {
  const [{ slug }, { preview }] = await Promise.all([params, searchParams]);
  if (preview && (await hasAdminSession())) {
    const draft = await loadPreviewPage(preview);
    if (draft) return draft;
  }
  return loadPublishedPage(slug);
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const page = await loadPage(props);
  if (!page) return {};
  return { title: page.title, description: page.description || undefined };
}

export default async function CustomPage(props: Props) {
  const page = await loadPage(props);
  if (!page) notFound();

  const [tours, destinations, experiences, testimonials] = await Promise.all([
    loadTours(), loadDestinations(), loadExperiences(), loadTestimonials(),
  ]);

  return (
    <>
      {!page.published ? (
        <p className="bg-gold-200 px-4 py-2 text-center text-sm font-semibold text-ink">
          Draft preview — this page is not published yet.
        </p>
      ) : null}
      <PageBlocks blocks={page.blocks} title={page.title}
        catalog={{ tours, destinations, experiences, testimonials }} />
    </>
  );
}
