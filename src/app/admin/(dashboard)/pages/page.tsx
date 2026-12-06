import Link from "next/link";
import { ExternalLink, FilePlus2, Library, Plus } from "lucide-react";
import { AdminEmptyState } from "@/components/admin/admin-ui";
import { AdminDeleteButton } from "@/components/admin/admin-delete-button";
import { createSitePagesAction, deletePageAction } from "@/app/admin/page-actions";
import { sitePageSlugs } from "@/lib/page-templates";
import { loadAdminPages } from "@/lib/pages";

export const dynamic = "force-dynamic";

export default async function AdminPagesPage() {
  const pages = await loadAdminPages();
  const missingSitePages = sitePageSlugs.filter((slug) => !pages.some((page) => page.slug === slug)).length;
  return (
    <div className="admin-departure-workspace">
      <header className="admin-workspace-header">
        <div>
          <h1 className="admin-page-title">Pages</h1>
          <p className="admin-editor-help mt-1">
            Build landing pages from blocks. Blocks you save as reusable live in the{" "}
            <Link href="/admin/blocks" className="admin-data-link inline-flex items-center gap-1"><Library size={13} aria-hidden /> block library</Link>.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {missingSitePages ? (
            <form action={createSitePagesAction}>
              <button type="submit" className="btn-outline"><FilePlus2 size={15} aria-hidden /> Add {missingSitePages} built-in site {missingSitePages === 1 ? "page" : "pages"}</button>
            </form>
          ) : null}
          <Link href="/admin/pages/new" className="btn-primary"><Plus className="h-4 w-4" aria-hidden /> New page</Link>
        </div>
      </header>

      {pages.length ? (
        <section className="admin-data-panel" aria-labelledby="page-list-title">
          <header className="admin-data-header">
            <h2 id="page-list-title">Pages <span className="admin-count">{pages.length}</span></h2>
          </header>
          <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="Pages table">
            <table className="admin-data-table">
              <thead><tr>
                <th scope="col">Page</th>
                <th scope="col">Status</th>
                <th scope="col" className="admin-cell-number">Blocks</th>
                <th scope="col">Updated</th>
                <th scope="col" className="admin-request-details-cell"><span className="sr-only">Actions</span></th>
              </tr></thead>
              <tbody>
                {pages.map((page) => (
                  <tr key={page.id} className="admin-clickable-row">
                    <td>
                      <div className="admin-request-lines">
                        <Link href={`/admin/pages/${page.id}`} className="admin-departure-package-title admin-row-link">{page.title}</Link>
                        <p>/{page.slug}</p>
                      </div>
                    </td>
                    <td data-mobile-label="Status"><span className="admin-pb-badge" data-muted={!page.published || undefined}>{page.published ? "Published" : "Draft"}</span></td>
                    <td data-mobile-label="Blocks" className="admin-cell-number">{page.blocks.length}</td>
                    <td data-mobile-label="Updated" className="whitespace-nowrap">
                      <time dateTime={page.updatedAt}>{new Date(page.updatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</time>
                    </td>
                    <td className="admin-request-details-cell">
                      <div className="admin-request-row-actions">
                        <Link href={`/${page.slug}${page.published ? "" : `?preview=${page.id}`}`} target="_blank"
                          className="btn-outline admin-icon-button" aria-label={`Open ${page.title} on the website`}><ExternalLink className="h-3.5 w-3.5" /></Link>
                        <AdminDeleteButton action={deletePageAction} id={String(page.id)} compact label={`Delete ${page.title}`}
                          confirmText={`Delete the page “${page.title}”?`} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <AdminEmptyState title="No pages yet" description="Create a landing page from ready-made blocks: headers, tours, stories, FAQs and forms."
          actionHref="/admin/pages/new" actionLabel="Create a page" />
      )}
    </div>
  );
}
