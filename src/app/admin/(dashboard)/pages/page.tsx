import { AdminSortHeader } from "@/components/admin/admin-table-sort";
import { tableSort } from "@/lib/table-sort";
import Link from "next/link";
import { ExternalLink, FilePlus2, House, Plus, Search, Trash2 } from "lucide-react";
import { AdminEmptyState } from "@/components/admin/admin-ui";
import { AdminRowMenu } from "@/components/admin/admin-row-menu";
import { AdminFilterToggle } from "@/components/admin/admin-filter-toggle";
import { AdminSelect } from "@/components/admin/admin-select";
import { createSitePagesAction, deletePageAction, setLandingPageAction } from "@/app/admin/page-actions";
import { sitePageSlugs } from "@/lib/page-templates";
import { ensureLandingPage, loadAdminPages } from "@/lib/pages";

export const dynamic = "force-dynamic";

export default async function AdminPagesPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await ensureLandingPage();
  const [pages, params] = await Promise.all([loadAdminPages(), searchParams]);
  const missingSitePages = sitePageSlugs.filter((slug) => !pages.some((page) => page.slug === slug)).length;
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const status = params.status === "published" || params.status === "unpublished" ? params.status : "";
  const search = query.toLowerCase();
  const filterCount = [query, status].filter(Boolean).length;
  const hasFilters = filterCount > 0;
  const showFilters = params.filters === "open";
  const sorting = tableSort({ path: "/admin/pages", params, columns: {
    page: { label: "Page", value: (page: typeof pages[number]) => page.title },
    status: { label: "Status", value: (page) => page.published ? "Published" : "Unpublished" },
    blocks: { label: "Blocks", value: (page) => page.blocks.length },
    updated: { label: "Updated", value: (page) => new Date(page.updatedAt).getTime() },
  } });
  const visible = sorting.sort(pages.filter((page) =>
    (!status || (status === "published" ? page.published : !page.published)) &&
    (!search || `${page.title} ${page.slug}`.toLowerCase().includes(search))));
  return (
    <div className="admin-departure-workspace">
      <header className="admin-workspace-header">
        <div>
          <h1 className="admin-page-title">Pages</h1>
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
            <h2 id="page-list-title">Pages <span className="admin-count">{visible.length}</span></h2>
            <AdminFilterToggle key={String(showFilters)} controls="page-filters" initialOpen={showFilters} count={filterCount} />
          </header>
          <div id="page-filters" className="admin-filter-collapse" data-open={showFilters} inert={!showFilters}>
            <search className="admin-filter-panel">
              <form method="get" action="/admin/pages" key={`${query}:${status}`}>
                {sorting.current && <input type="hidden" name="sort" value={sorting.current} />}
                <div className="admin-list-filters admin-page-filters">
                  <label><span className="field-label">Search pages</span>
                    <span className="admin-search-field"><Search size={16} aria-hidden />
                      <input className="field" type="search" name="q" defaultValue={query} placeholder="Title or slug" />
                    </span>
                  </label>
                  <label><span className="field-label">Status</span>
                    <AdminSelect name="status" defaultValue={status}>
                      <option value="">All statuses</option>
                      <option value="published">Published</option>
                      <option value="unpublished">Unpublished</option>
                    </AdminSelect>
                  </label>
                </div>
                <div className="admin-booking-filters-actions">
                  {hasFilters && <Link className="admin-text-action" href="/admin/pages">Reset</Link>}
                  <button className="btn-primary" type="submit">Apply filters</button>
                </div>
              </form>
            </search>
          </div>
          {visible.length ? (
            <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="Pages table">
              <table className="admin-data-table">
                <thead><tr>
                  <AdminSortHeader sorting={sorting} column="page" />
                  <AdminSortHeader sorting={sorting} column="status" />
                  <AdminSortHeader sorting={sorting} column="blocks" className="admin-cell-number" />
                  <AdminSortHeader sorting={sorting} column="updated" />
                  <th scope="col" className="admin-request-details-cell"><span className="sr-only">Actions</span></th>
                </tr></thead>
                <tbody>
                  {visible.map((page) => (
                    <tr key={page.id} className="admin-clickable-row">
                      <td>
                        <div className="admin-request-lines">
                          <Link href={`/admin/pages/${page.id}`} className="admin-departure-package-title admin-row-link">{page.title}</Link>
                          <p>{page.isLanding ? "/" : `/${page.slug}`}</p>
                        </div>
                      </td>
                      <td data-mobile-label="Status"><span className="admin-pb-badge" data-muted={!page.published || undefined}>{page.published ? "Published" : "Unpublished"}</span>{page.isLanding ? <span className="admin-pb-badge ml-2">Landing page</span> : null}</td>
                      <td data-mobile-label="Blocks" className="admin-cell-number">{page.blocks.length}</td>
                      <td data-mobile-label="Updated" className="whitespace-nowrap">
                        <time dateTime={page.updatedAt}>{new Date(page.updatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</time>
                      </td>
                      <td className="admin-request-details-cell">
                        <div className="admin-request-row-actions">
                          <AdminRowMenu label={`Actions for ${page.title}`} items={[
                            !page.isLanding && { label: "Make landing page", icon: <House size={15} aria-hidden />, action: setLandingPageAction, fields: { id: String(page.id) } },
                            { label: "View on website", icon: <ExternalLink size={15} aria-hidden />, external: true,
                              href: page.isLanding ? "/" : `/${page.slug}${page.published ? "" : `?preview=${page.id}`}` },
                            !page.isLanding && { label: "Delete", icon: <Trash2 size={15} aria-hidden />, action: deletePageAction, fields: { id: String(page.id) },
                              confirm: { title: `Delete ${page.title}?`, description: `Delete the page “${page.title}”?` } },
                          ]} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="admin-list-empty"><Search size={24} aria-hidden />
              <strong>No pages match these filters</strong>
              <Link href="/admin/pages" className="btn-outline mt-2">Reset filters</Link>
            </div>
          )}
        </section>
      ) : (
        <AdminEmptyState title="No pages yet" description="Create a landing page from ready-made blocks: headers, tours, stories, FAQs and forms."
          actionHref="/admin/pages/new" actionLabel="Create a page" />
      )}
    </div>
  );
}
