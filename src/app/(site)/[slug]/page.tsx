import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PageBlocks } from "@/components/site/page-block-view";
import { hasAdminSession } from "@/lib/admin-auth";
import { loadDestinations, loadExperiences, loadTestimonials, loadTours } from "@/lib/content";
import { loadPreviewPage, loadPublishedPage, pageSlugTaken } from "@/lib/pages";
import { sitePageSlugs, sitePageTemplates } from "@/lib/page-templates";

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
  const page = await loadPublishedPage(slug);
  if (page) return page;
  // Built-in pages render their starting template until an admin adds them to Pages.
  if ((sitePageSlugs as readonly string[]).includes(slug) && !(await pageSlugTaken(slug).catch(() => false))) {
    const [destinations, experiences] = await Promise.all([loadDestinations(), loadExperiences()]);
    const template = sitePageTemplates({ destinations, experiences }).find((item) => item.slug === slug);
    return template ? { ...template, published: 1 } : undefined;
  }
  return undefined;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const page = await loadPage(props);
  if (!page) return {};
  return { title: page.title, description: page.description || undefined };
}

export default async function CustomPage(props: Props) {
  const page = await loadPage(props);
  if (!page) notFound();
  // The landing page has one address: the root.
  if ("isLanding" in page && page.isLanding && !(await props.searchParams).preview) redirect("/");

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
