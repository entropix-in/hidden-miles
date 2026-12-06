import Link from "next/link";
import { ExternalLink, FilePlus2, Library, Pencil, Sparkles } from "lucide-react";
import { AdminEmptyState, AdminPageHeader } from "@/components/admin/admin-ui";
import { AdminDeleteButton } from "@/components/admin/admin-delete-button";
import { createDemoPageAction, createSitePagesAction, deletePageAction } from "@/app/admin/page-actions";
import { sitePageSlugs } from "@/lib/page-templates";
import { loadAdminPages } from "@/lib/pages";

export const dynamic = "force-dynamic";

export default async function AdminPagesPage() {
  const pages = await loadAdminPages();
  const missingSitePages = sitePageSlugs.filter((slug) => !pages.some((page) => page.slug === slug)).length;
  return (
    <div>
      <AdminPageHeader title="Pages" actionHref="/admin/pages/new" actionLabel="New page" />
      <p className="mb-4 flex flex-wrap items-center gap-2 text-stone-600">
        Build landing pages from blocks. Blocks you save as reusable live in the
        <Link href="/admin/blocks" className="admin-data-link inline-flex items-center gap-1"><Library size={14} aria-hidden /> block library</Link>.
      </p>
      <div className="mb-4 flex flex-wrap gap-2">
        {missingSitePages ? (
          <form action={createSitePagesAction}>
            <button type="submit" className="btn-primary"><FilePlus2 size={15} aria-hidden /> Add {missingSitePages} built-in site {missingSitePages === 1 ? "page" : "pages"} to edit</button>
          </form>
        ) : null}
        <form action={createDemoPageAction}>
          <button type="submit" className="btn-outline"><Sparkles size={15} aria-hidden /> {pages.some((page) => page.slug === "demo-page") ? "Rebuild" : "Create"} demo page with every block</button>
        </form>
      </div>
      {pages.length ? (
        <div className="admin-data-panel">
          <table className="admin-data-table w-full">
            <thead><tr><th>Page</th><th>Status</th><th>Blocks</th><th>Updated</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {pages.map((page) => (
                <tr key={page.id}>
                  <td>
                    <Link href={`/admin/pages/${page.id}`} className="font-medium">{page.title}</Link>
                    <span className="block text-stone-500">/{page.slug}</span>
                  </td>
                  <td><span className="admin-pb-badge" data-muted={!page.published || undefined}>{page.published ? "Published" : "Draft"}</span></td>
                  <td>{page.blocks.length}</td>
                  <td><time dateTime={page.updatedAt}>{new Date(page.updatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</time></td>
                  <td>
                    <div className="admin-table-actions justify-end">
                      <Link href={`/${page.slug}${page.published ? "" : `?preview=${page.id}`}`} target="_blank" className="admin-icon-button" aria-label={`Open ${page.title}`}><ExternalLink size={15} /></Link>
                      <Link href={`/admin/pages/${page.id}`} className="btn-outline"><Pencil size={14} aria-hidden /> Edit</Link>
                      <AdminDeleteButton action={deletePageAction} id={String(page.id)} confirmText={`Delete the page “${page.title}”?`} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <AdminEmptyState title="No pages yet" description="Create a landing page from ready-made blocks: headers, tours, stories, FAQs and forms."
          actionHref="/admin/pages/new" actionLabel="Create a page" />
      )}
    </div>
  );
}
