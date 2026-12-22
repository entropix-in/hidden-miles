import Image from "next/image";
import Link from "next/link";
import { ArchiveRestore, ExternalLink, Pencil, Plus, Search } from "lucide-react";
import {
  AdminEmptyState,
  AdminNotice,
  AdminPageHeader,
  DatabaseSetupNotice,
} from "@/components/admin/admin-ui";
import { AdminDeleteButton } from "@/components/admin/admin-delete-button";
import { deleteTourAction, restoreTourAction } from "@/app/admin/actions";
import { AdminReorder } from "@/components/admin/admin-reorder";
import { loadAdminTours } from "@/lib/content";
import { commaJoin } from "@/lib/text";
import { formatINR, imageUrl } from "@/lib/utils";
import { AdminTourDuplicateButton } from "@/components/admin/admin-tour-duplicate";
import { AdminTourStatusBadge } from "@/components/admin/admin-tour-status";

import { AdminSelect } from "@/components/admin/admin-select";
import { AdminFilterToggle } from "@/components/admin/admin-filter-toggle";
import { AdminListPagination, adminPageNumber } from "@/components/admin/admin-list-pagination";

const pageSize = 10;

function deleteConfirm(title: string) {
  return `Delete "${title}"? It moves to the deleted list and can be restored. Unbooked dates are removed; booked dates are kept for those travellers.`;
}

export default async function AdminToursPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [result, params] = await Promise.all([loadAdminTours(), searchParams]);
  const tours = result.data;

  const query = typeof params.q === "string" ? params.q.trim() : "";
  const region = params.region === "India" || params.region === "International" ? params.region : "";
  const featured = params.featured === "yes" || params.featured === "no" ? params.featured : "";
  const type = params.type === "group" || params.type === "private" ? params.type : "";
  const status = params.status === "published" || params.status === "draft" || params.status === "archived" || params.status === "deleted" ? params.status : "";
  const search = query.toLowerCase();
  const matched = tours.filter((tour) =>
    (status === "deleted" ? Boolean(tour.deletedAt)
      : !tour.deletedAt && (status ? tour.status === status : tour.status !== "archived")) &&
    (!region || tour.region === region) &&
    (!type || (tour.tourType === "private" ? "private" : "group") === type) &&
    (!featured || Boolean(tour.featured) === (featured === "yes")) &&
    (!search || `${tour.title} ${tour.destinationName} ${tour.slug}`.toLowerCase().includes(search)));
  const filters = new URLSearchParams();
  if (query) filters.set("q", query);
  if (region) filters.set("region", region);
  if (type) filters.set("type", type);
  if (featured) filters.set("featured", featured);
  if (status) filters.set("status", status);
  const filterCount = [query, region, type, featured, status].filter(Boolean).length;
  const hasFilters = filterCount > 0;
  const showFilters = params.filters === "open";
  if (showFilters) filters.set("filters", "open");
  const archivedCount = tours.filter((tour) => tour.status === "archived" && !tour.deletedAt).length;
  const page = adminPageNumber(params.page, Math.max(1, Math.ceil(matched.length / pageSize)));

  if (!result.status.configured) {
    return (
      <div>
        <AdminPageHeader
          title="Tour packages"
        />
        <DatabaseSetupNotice
          configured={result.status.configured}
          error={result.status.error}
        />
      </div>
    );
  }

  return (
    <div>
      <AdminPageHeader
        title="Tour packages"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {!!tours.length && (
              <AdminFilterToggle key={String(showFilters)} controls="tour-filters" initialOpen={showFilters} count={filterCount} />
            )}
            <AdminReorder kind="tours" noun="packages"
              initial={{ q: query, region, type, featured, status: status === "deleted" ? "" : status }}
              filters={[
                { key: "region", label: "Region", all: "All regions", options: [["India", "India"], ["International", "International"]] },
                { key: "type", label: "Tour type", all: "All types", options: [["group", "Group tours"], ["private", "Private tours"]] },
                { key: "status", label: "Status", all: "All statuses", options: [["published", "Published"], ["draft", "Drafts"], ["archived", "Archived"]] },
                { key: "featured", label: "Featured", all: "All packages", options: [["yes", "Featured"], ["no", "Not featured"]] },
              ]}
              items={result.data.filter((tour) => !tour.deletedAt).map((tour) => ({
                id: tour._id, label: tour.title, image: tour.image, status: tour.status,
                facets: { region: tour.region, type: tour.tourType === "private" ? "private" : "group", status: tour.status ?? "published", featured: tour.featured ? "yes" : "no" },
                detail: commaJoin([tour.destinationName, `${tour.days} days`, formatINR(tour.price)]),
              }))} />
            <Link href="/admin/tours/new" className="btn-primary shrink-0">
              <Plus className="h-4 w-4" />
              New package
            </Link>
          </div>
        }
      />

      {result.status.error ? (
        <AdminNotice error={result.status.error} />
      ) : null}

      {!result.status.seeded ? (
        <div className="mb-4 rounded-2xl border border-(--studio-rule) bg-(--studio-pine-wash) px-4 py-3 text-sm font-medium text-(--studio-pine)">
          Starter content has not been imported yet.{" "}
          <Link href="/admin" className="underline">
            Import it from the dashboard
          </Link>{" "}
          or create your first package below.
        </div>
      ) : null}

      {!!tours.length && (
        <div id="tour-filters" className="admin-filter-collapse admin-filter-collapse-standalone mb-4" data-open={showFilters} inert={!showFilters}>
          <search className="admin-filter-panel">
            <form action="/admin/tours" method="get" key={filters.toString()}>
              <div className="admin-list-filters admin-tour-filters">
                <label className="admin-tour-filters-search"><span className="field-label">Search packages</span>
                  <span className="admin-search-field"><Search size={16} aria-hidden />
                    <input className="field" type="search" name="q" defaultValue={query} placeholder="Name or destination" />
                  </span>
                </label>
                <label><span className="field-label">Region</span>
                  <AdminSelect name="region" defaultValue={region}><option value="">All regions</option>
                    <option value="India">India</option><option value="International">International</option>
                  </AdminSelect>
                </label>
                <label><span className="field-label">Tour type</span>
                  <AdminSelect name="type" defaultValue={type}><option value="">All types</option>
                    <option value="group">Group tours</option><option value="private">Private tours</option>
                  </AdminSelect>
                </label>
                <label><span className="field-label">Status</span>
                  <AdminSelect name="status" defaultValue={status}><option value="">Active packages</option>
                    <option value="published">Published</option><option value="draft">Drafts</option>
                    <option value="archived">Archived</option>
                    <option value="deleted">Deleted</option>
                  </AdminSelect>
                </label>
                <label><span className="field-label">Featured</span>
                  <AdminSelect name="featured" defaultValue={featured}><option value="">All packages</option>
                    <option value="yes">Featured</option><option value="no">Not featured</option>
                  </AdminSelect>
                </label>
              </div>
              <div className="admin-booking-filters-actions">
                {hasFilters && <Link className="admin-text-action" href="/admin/tours">Reset</Link>}
                <button className="btn-primary" type="submit">Apply filters</button>
              </div>
            </form>
          </search>
        </div>
      )}
      {!!tours.length && <p className="admin-editor-help mb-3">{matched.length} {matched.length === 1 ? "package" : "packages"}
        {!status && !!archivedCount && <> · <Link className="underline" href="/admin/tours?status=archived">{archivedCount} archived</Link></>}</p>}

      {matched.length ? (
        <div className="space-y-3">
          {matched.slice((page - 1) * pageSize, page * pageSize).map((tour) => (
            <article
              key={tour._id}
              className="admin-clickable-row flex flex-col gap-3 rounded-xl border border-stone-200 bg-white p-3 sm:flex-row sm:items-center"
            >
              <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden rounded-[8px] sm:aspect-[4/3] sm:h-[72px] sm:w-24">
                {tour.image ? (
                  <Image
                    src={imageUrl(tour.image, 300)}
                    alt={tour.title}
                    fill
                    sizes="120px"
                    className="object-cover"
                  />
                ) : (
                  <div className="grid h-full w-full place-items-center bg-sand-200 text-sm font-medium text-stone-500">
                    No image
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  {tour.deletedAt ? <span className="admin-tour-status" data-status="archived">Deleted</span>
                    : tour.status !== "published" && <AdminTourStatusBadge status={tour.status} />}
                  <span className="rounded-full bg-sand-200 px-2.5 py-1 text-sm font-medium text-(--studio-secondary)">
                    {tour.region}
                  </span>
                  {tour.featured ? (
                    <span className="rounded-full bg-(--studio-pine-wash) px-2.5 py-1 text-sm font-medium text-(--studio-pine)">
                      Featured
                    </span>
                  ) : null}
                  <span className="text-sm font-medium text-stone-500">
                    {tour.nights}N / {tour.days}D
                  </span>
                </div>
                <h2 className="mt-1 text-base font-medium text-(--studio-text)">
                  <Link href={`/admin/tours/${tour._id}`} className="admin-row-link hover:underline">{tour.title}</Link>
                </h2>
                <p className="mt-1 text-sm font-medium text-stone-500">
                  {tour.destinationName} · {formatINR(tour.price)} per person
                </p>
              </div>

              {tour.deletedAt ? (
                <form action={restoreTourAction} className="flex flex-wrap items-center gap-2 sm:justify-end">
                  <input type="hidden" name="id" value={tour._id} />
                  <button type="submit" className="btn-outline"><ArchiveRestore className="h-3.5 w-3.5" aria-hidden /> Restore</button>
                </form>
              ) : <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                {tour.status === "published" && <Link
                  href={`/tours/${tour.slug}`}
                  target="_blank"
                  className="btn-outline admin-icon-button"
                  aria-label={`View ${tour.title} on the website`}
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>}
                <Link
                  href={`/admin/tours/${tour._id}/edit`}
                  className="btn-outline"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </Link>
                <AdminTourDuplicateButton id={tour._id} title={tour.title} compact />
                <AdminDeleteButton
                  action={deleteTourAction}
                  id={tour._id}
                  label={`Delete ${tour.title}`} compact
                  confirmText={deleteConfirm(tour.title)}
                />
              </div>}
            </article>
          ))}
        </div>
      ) : tours.length ? (
        <AdminEmptyState title="No packages match" description="Try another search or clear the filters."
          actionHref="/admin/tours" actionLabel="Clear filters" />
      ) : (
        <AdminEmptyState
          title="No packages yet"
          description="Create your first tour package, or import the starter content from the dashboard."
          actionHref="/admin/tours/new"
          actionLabel="Create package"
        />
      )}
      <AdminListPagination path="/admin/tours" filters={filters} page={page} pageSize={pageSize} total={matched.length} />
    </div>
  );
}
