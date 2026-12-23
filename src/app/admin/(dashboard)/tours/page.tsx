import Image from "next/image";
import Link from "next/link";
import { ArchiveRestore, ArrowDown, ArrowDownUp, ArrowUp, ExternalLink, Package, Pencil, Plus, Search, Star, Copy, Trash2 } from "lucide-react";
import {
  AdminEmptyState,
  AdminNotice,
  AdminPageHeader,
  DatabaseSetupNotice,
} from "@/components/admin/admin-ui";
import { AdminRowMenu } from "@/components/admin/admin-row-menu";
import { deleteTourAction, duplicateTourAction, restoreTourAction } from "@/app/admin/actions";
import { AdminReorder } from "@/components/admin/admin-reorder";
import { loadAdminBookings, loadAdminDepartures, loadAdminTours } from "@/lib/content";
import { dateLabel } from "@/lib/departure-dates";
import { tourActivity } from "@/lib/admin-tour-activity";
import { commaJoin } from "@/lib/text";
import { formatINR, imageUrl } from "@/lib/utils";
import { AdminTourStatusBadge } from "@/components/admin/admin-tour-status";

import { AdminSelect } from "@/components/admin/admin-select";
import { AdminFilterToggle } from "@/components/admin/admin-filter-toggle";
import { AdminListPagination, adminPageNumber } from "@/components/admin/admin-list-pagination";

const pageSize = 15;
const columns = [
  ["package", "Package"], ["type", "Tour type"], ["duration", "Duration"], ["bookings", "Bookings"],
  ["departure", "Next departure"], ["price", "Price per person"], ["status", "Status"],
] as const;
type SortColumn = typeof columns[number][0];

function deleteConfirm(title: string) {
  return `Delete "${title}"? It moves to the deleted list and can be restored. Unbooked dates are removed; booked dates are kept for those travellers.`;
}

export default async function AdminToursPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [result, bookingsResult, departuresResult, params] = await Promise.all([
    loadAdminTours(), loadAdminBookings(), loadAdminDepartures(), searchParams,
  ]);
  const tours = result.data;

  const activityFor = tourActivity(tours, bookingsResult.data, departuresResult.data);

  const query = typeof params.q === "string" ? params.q.trim() : "";
  const region = params.region === "India" || params.region === "International" ? params.region : "";
  const featured = params.featured === "yes" || params.featured === "no" ? params.featured : "";
  const type = params.type === "group" || params.type === "private" ? params.type : "";
  const status = params.status === "published" || params.status === "draft" || params.status === "archived" || params.status === "deleted" ? params.status : "";
  // Set by the package counts on the destinations and experiences lists.
  const destination = typeof params.destination === "string" ? params.destination : "";
  const experience = typeof params.experience === "string" ? params.experience : "";
  const search = query.toLowerCase();
  const matched = tours.filter((tour) =>
    (status === "deleted" ? Boolean(tour.deletedAt)
      : !tour.deletedAt && (status ? tour.status === status : tour.status !== "archived")) &&
    (!region || tour.region === region) &&
    (!destination || tour.destinationSlug === destination) &&
    (!experience || tour.experiences.includes(experience)) &&
    (!type || (tour.tourType === "private" ? "private" : "group") === type) &&
    (!featured || Boolean(tour.featured) === (featured === "yes")) &&
    (!search || `${tour.title} ${tour.destinationName} ${tour.slug}`.toLowerCase().includes(search)));
  const filters = new URLSearchParams();
  if (query) filters.set("q", query);
  if (region) filters.set("region", region);
  if (type) filters.set("type", type);
  if (featured) filters.set("featured", featured);
  if (status) filters.set("status", status);
  if (destination) filters.set("destination", destination);
  if (experience) filters.set("experience", experience);
  const filterCount = [query, region, type, featured, status, destination, experience].filter(Boolean).length;
  const hasFilters = filterCount > 0;
  const showFilters = params.filters === "open";
  if (showFilters) filters.set("filters", "open");
  const archivedCount = tours.filter((tour) => tour.status === "archived" && !tour.deletedAt).length;
  // Without a chosen column the list keeps the order set with Reorder.
  const [requestedColumn, requestedOrder] = typeof params.sort === "string" ? params.sort.split("-") : [];
  const column = columns.find(([name]) => name === requestedColumn)?.[0];
  const order = requestedOrder === "desc" ? "desc" : "asc";
  if (column) filters.set("sort", `${column}-${order}`);
  const statusLabel = (tour: typeof tours[number]) => tour.deletedAt ? "deleted" : tour.status ?? "published";
  const total = (slug: string) => activityFor(slug).confirmed + activityFor(slug).pending;
  const sorted = column ? [...matched].sort((a, b) => {
    // Packages with no upcoming date stay at the bottom either way.
    const [nextA, nextB] = [activityFor(a.slug).dates[0], activityFor(b.slug).dates[0]];
    if (column === "departure" && Boolean(nextA) !== Boolean(nextB)) return nextA ? -1 : 1;
    const difference = column === "package" ? a.title.localeCompare(b.title)
      : column === "type" ? (a.tourType ?? "group").localeCompare(b.tourType ?? "group")
      : column === "duration" ? a.days - b.days || a.nights - b.nights
      : column === "bookings" ? total(a.slug) - total(b.slug)
      : column === "departure" ? (nextA ?? "").localeCompare(nextB ?? "")
      : column === "price" ? a.price - b.price
      : statusLabel(a).localeCompare(statusLabel(b));
    return difference * (order === "asc" ? 1 : -1);
  }) : matched;
  const page = adminPageNumber(params.page, Math.max(1, Math.ceil(sorted.length / pageSize)));

  function sortHref(next: SortColumn) {
    const query = new URLSearchParams(filters);
    query.set("sort", `${next}-${column === next && order === "asc" ? "desc" : "asc"}`);
    return `/admin/tours?${query}`;
  }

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
    <div className="admin-departure-workspace">
      <AdminPageHeader
        title="Tour packages"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <AdminReorder kind="tours" noun="packages"
              shownIds={matched.map((tour) => tour._id)}
              items={result.data.filter((tour) => !tour.deletedAt).map((tour) => ({
                id: tour._id, label: tour.title, image: tour.image, status: tour.status,
                detail: commaJoin([tour.destinationName, `${tour.days} days`, formatINR(tour.price)]),
              }))} />
            <Link href="/admin/tours/new" className="btn-primary shrink-0">
              <Plus className="h-4 w-4" />
              New package
            </Link>
          </div>
        }
      />

      {(result.status.error || bookingsResult.status.error || departuresResult.status.error) && (
        <AdminNotice error={result.status.error ?? bookingsResult.status.error ?? departuresResult.status.error} />
      )}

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
      <section className="admin-data-panel" aria-labelledby="tour-list-title">
        <header className="admin-data-header">
          <h2 id="tour-list-title">Packages <span className="admin-count">{matched.length}</span></h2>
          <div className="flex flex-wrap items-center gap-3">
            {!status && !!archivedCount && <Link className="admin-text-action" href="/admin/tours?status=archived">{archivedCount} archived</Link>}
            <AdminFilterToggle key={String(showFilters)} controls="tour-filters" initialOpen={showFilters} count={filterCount} />
          </div>
        </header>
        <div id="tour-filters" className="admin-filter-collapse" data-open={showFilters} inert={!showFilters}>
          <search className="admin-filter-panel">
            <form action="/admin/tours" method="get" key={filters.toString()}>
              {destination && <input type="hidden" name="destination" value={destination} />}
              {experience && <input type="hidden" name="experience" value={experience} />}
              {column && <input type="hidden" name="sort" value={`${column}-${order}`} />}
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
        <form method="get" action="/admin/tours" className="admin-departure-mobile-sort" key={column ? `${column}-${order}` : ""}>
          {[...filters].filter(([key]) => key !== "sort").map(([key, value]) =>
            <input key={key} type="hidden" name={key} value={value} />)}
          <label><span className="field-label">Sort by</span>
            <AdminSelect name="sort" defaultValue={column ? `${column}-${order}` : ""}>
              <option value="">Saved order</option>
              {columns.map(([name, label]) => [
                <option key={`${name}-asc`} value={`${name}-asc`}>{label}, ascending</option>,
                <option key={`${name}-desc`} value={`${name}-desc`}>{label}, descending</option>,
              ])}
            </AdminSelect>
          </label>
          <button className="btn-outline" type="submit">Sort</button>
        </form>

        {sorted.length ? (
          <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="Tour packages table">
            <table role="table" className="admin-data-table admin-tours-table">
              <thead role="rowgroup"><tr role="row">
                {columns.map(([name, label]) => {
                  const Icon = column !== name ? ArrowDownUp : order === "asc" ? ArrowUp : ArrowDown;
                  return <th key={name} role="columnheader" scope="col"
                    aria-sort={column === name ? order === "asc" ? "ascending" : "descending" : undefined}>
                    <Link className="admin-sort-link" href={sortHref(name)}>{label}<Icon size={14} aria-hidden /></Link>
                  </th>;
                })}
                <th role="columnheader" scope="col" className="admin-table-actions">Actions</th>
              </tr></thead>
              <tbody role="rowgroup">
                {sorted.slice((page - 1) * pageSize, page * pageSize).map((tour) => {
                  const counts = activityFor(tour.slug);
                  const { dates } = counts;
                  const bookingsHref = `/admin/bookings?tour=${encodeURIComponent(tour.slug)}`;
                  const datesHref = tour.tourType === "private" ? `${bookingsHref}&status=confirmed&sort=departure-asc`
                    : `/admin/departures?tour=${encodeURIComponent(tour.slug)}`;
                  return (
                    <tr role="row" key={tour._id} className="admin-clickable-row">
                      <td role="cell" className="admin-tour-cell">
                        <div className="flex items-center gap-3">
                          <span className="admin-departure-thumbnail h-12! w-16!">
                            {tour.image ? <Image src={imageUrl(tour.image, 160)} alt="" fill sizes="64px" className="object-cover" />
                              : <Package size={18} aria-hidden />}
                          </span>
                          <div className="min-w-0">
                            <span className="flex items-center gap-1.5">
                              <Link href={`/admin/tours/${tour._id}`} className="admin-departure-package-title admin-row-link hover:underline">{tour.title}</Link>
                              {tour.featured && <span title="Featured" className="text-(--studio-pine)"><Star size={13} fill="currentColor" aria-hidden /><span className="sr-only">Featured</span></span>}
                            </span>
                            <span className="admin-departure-meta">{commaJoin([tour.destinationName, tour.region])}</span>
                          </div>
                        </div>
                      </td>
                      <td role="cell" data-mobile-label="Tour type" className="whitespace-nowrap">{tour.tourType === "private" ? "Private" : "Group"}</td>
                      <td role="cell" data-mobile-label="Duration" className="whitespace-nowrap">{tour.nights}N / {tour.days}D</td>
                      <td role="cell" data-mobile-label="Bookings" className="whitespace-nowrap">
                        {counts.confirmed || counts.pending ? <>
                          <Link className="admin-data-link" href={`${bookingsHref}&status=confirmed`}>{counts.confirmed} confirmed</Link>
                          <p>{counts.pending ? <Link className="hover:underline" href={`${bookingsHref}&status=pending`}>{counts.pending} pending {counts.pending === 1 ? "request" : "requests"}</Link> : "No pending requests"}</p>
                        </> : <span className="text-(--studio-muted)">None yet</span>}
                      </td>
                      <td role="cell" data-mobile-label="Next departure" className="whitespace-nowrap">
                        {dates.length ? <>
                          <div>{dateLabel(dates[0])}</div>
                          {dates.length > 1 && <Link className="admin-data-link" href={datesHref}>+{dates.length - 1} more</Link>}
                        </> : <span className="text-(--studio-muted)">{tour.tourType === "private" ? "No confirmed bookings" : "No dates"}</span>}
                      </td>
                      <td role="cell" data-mobile-label="Price per person" className="whitespace-nowrap">{formatINR(tour.price)}</td>
                      <td role="cell" data-mobile-label="Status">
                        {tour.deletedAt ? <span className="admin-tour-status" data-status="archived">Deleted</span>
                          : <AdminTourStatusBadge status={tour.status} />}
                      </td>
                      <td role="cell" className="admin-tour-actions">
                        <div className="admin-table-actions">
                          <AdminRowMenu label={`Actions for ${tour.title}`} items={tour.deletedAt ? [
                            { label: "Restore", icon: <ArchiveRestore size={15} aria-hidden />, action: restoreTourAction, fields: { id: tour._id } },
                          ] : [
                            tour.status === "published" && { label: "View on website", icon: <ExternalLink size={15} aria-hidden />, href: `/tours/${tour.slug}`, external: true },
                            { label: "Edit", icon: <Pencil size={15} aria-hidden />, href: `/admin/tours/${tour._id}/edit` },
                            { label: "Duplicate", icon: <Copy size={15} aria-hidden />, action: duplicateTourAction, fields: { id: tour._id } },
                            { label: "Delete", icon: <Trash2 size={15} aria-hidden />, action: deleteTourAction, fields: { id: tour._id },
                              confirm: { title: `Delete ${tour.title}?`, description: deleteConfirm(tour.title) } },
                          ]} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="admin-list-empty"><Package size={24} aria-hidden />
            <strong>No packages match</strong>
            <Link href="/admin/tours" className="btn-outline mt-2">Clear filters</Link>
          </div>
        )}
        <AdminListPagination path="/admin/tours" filters={filters} page={page} pageSize={pageSize} total={sorted.length} />
      </section>
      )}
      {!tours.length && (
        <AdminEmptyState
          title="No packages yet"
          description="Create your first tour package, or import the starter content from the dashboard."
          actionHref="/admin/tours/new"
          actionLabel="Create package"
        />
      )}
    </div>
  );
}
