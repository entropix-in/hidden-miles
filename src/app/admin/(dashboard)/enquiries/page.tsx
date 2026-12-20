import Link from "next/link";
import { Inbox, Search } from "lucide-react";
import { AdminNotice, DatabaseSetupNotice } from "@/components/admin/admin-ui";
import { AdminListPagination, adminPageNumber } from "@/components/admin/admin-list-pagination";
import { AdminBookingSortButton as AdminSortButton } from "@/components/admin/admin-booking-sort-button";
import { AdminFilterToggle } from "@/components/admin/admin-filter-toggle";
import { AdminSelect } from "@/components/admin/admin-select";
import { AdminRequestStatus } from "@/components/admin/admin-request-status";
import { deleteEnquiryAction, updateEnquiryStatusAction } from "@/app/admin/actions";
import { AdminDeleteButton } from "@/components/admin/admin-delete-button";
import { splitEnquiryMessage } from "@/lib/enquiry-message";
import { loadAdminEnquiries } from "@/lib/content";
import { enquiryStatusLabels as statusLabels } from "@/lib/enquiry-status";
import type { AdminEnquiry, EnquiryStatus } from "@/lib/types";

const stages = [
  { status: "new", title: "New" },
  { status: "contacted", title: "Contacted" },
  { status: "closed", title: "Closed" },
] as const;
const dateFormatter = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });
const pageSize = 15;
const periods = [["7", "Last 7 days"], ["30", "Last 30 days"], ["90", "Last 90 days"], ["365", "Last 12 months"]] as const;
const columns = [
  ["traveller", "Traveller"], ["topic", "Enquiry"], ["received", "Received"], ["status", "Status"],
] as const;

function enquiryTopic(item: AdminEnquiry) {
  return item.tour || item.destination || (item.type === "newsletter" ? "Newsletter signup" : "General enquiry");
}

export default async function AdminEnquiriesPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [result, params] = await Promise.all([loadAdminEnquiries(), searchParams]);
  const active = stages.find(({ status }) => status === params.status)?.status;
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const term = query.toLowerCase();
  const kind = params.type === "enquiry" || params.type === "newsletter" ? params.type : "";
  const interests = [...new Set(result.data.map((item) => splitEnquiryMessage(item.message).interest).filter((value): value is string => Boolean(value)))]
    .sort((a, b) => a.localeCompare(b));
  const interest = typeof params.interest === "string" && interests.includes(params.interest) ? params.interest : "";
  const period = periods.find(([value]) => value === params.received)?.[0] ?? "";
  const since = period ? new Date().getTime() - Number(period) * 86_400_000 : 0;
  const filterCount = [query, kind, interest, period].filter(Boolean).length;
  const hasFilters = filterCount > 0;
  const matched = result.data.filter((item) =>
    (!kind || (kind === "newsletter" ? item.type === "newsletter" : item.type !== "newsletter")) &&
    (!interest || splitEnquiryMessage(item.message).interest === interest) &&
    (!since || item.createdAt >= since) &&
    (!term || [item.name, item.email, item.phone, item.destination, item.tour, item.message, item.source]
      .some((value) => value?.toLowerCase().includes(term))));
  const counts = { new: 0, contacted: 0, closed: 0 };
  for (const item of matched) counts[item.status ?? "new"]++;
  const [key, requestedOrder] = typeof params.sort === "string" ? params.sort.split("-") : [];
  const sortColumn = columns.find(([column]) => column === key)?.[0] ?? "received";
  const order = requestedOrder === "asc" || requestedOrder === "desc" ? requestedOrder : "desc";
  const sort = `${sortColumn}-${order}`;
  const direction = order === "asc" ? 1 : -1;
  const visible = matched.filter((item) => !active || (item.status ?? "new") === active).sort((a, b) => {
    const difference = sortColumn === "traveller" ? (a.name || a.email).localeCompare(b.name || b.email)
      : sortColumn === "topic" ? enquiryTopic(a).localeCompare(enquiryTopic(b))
      : sortColumn === "status" ? statusLabels[a.status ?? "new"].localeCompare(statusLabels[b.status ?? "new"])
      : a.createdAt - b.createdAt;
    return difference * direction || b.createdAt - a.createdAt || Number(b._id) - Number(a._id);
  });
  const page = adminPageNumber(params.page, Math.max(1, Math.ceil(visible.length / pageSize)));
  const filters = new URLSearchParams();
  if (active) filters.set("status", active);
  if (query) filters.set("q", query);
  if (kind) filters.set("type", kind);
  if (interest) filters.set("interest", interest);
  if (period) filters.set("received", period);
  if (sort !== "received-desc") filters.set("sort", sort);
  const showFilters = params.filters === "open";
  if (showFilters) filters.set("filters", "open");

  function href(status?: EnquiryStatus, targetPage = 1, sorting = sort, search = query) {
    const values = new URLSearchParams();
    if (status) values.set("status", status);
    if (search) values.set("q", search);
    if (kind) values.set("type", kind);
    if (interest) values.set("interest", interest);
    if (period) values.set("received", period);
    if (sorting !== "received-desc") values.set("sort", sorting);
    if (targetPage > 1) values.set("page", String(targetPage));
    if (showFilters) values.set("filters", "open");
    return values.size ? `/admin/enquiries?${values}` : "/admin/enquiries";
  }

  return (
    <div className="admin-departure-workspace">
      <header>
        <div>
          <h1 className="admin-page-title">Enquiries</h1>
          <p className="admin-editor-help mt-1">Review traveller questions and enquiries, then follow up or close them.</p>
        </div>
      </header>
      {!result.status.configured ? <DatabaseSetupNotice configured={false} error={result.status.error} /> : (
        <>
          {result.status.error && <AdminNotice error={result.status.error} />}
          <section className="admin-data-panel" aria-labelledby="enquiry-inbox">
            <header className="admin-data-header admin-enquiry-header">
              <div>
                <h2 id="enquiry-inbox">{active ? `${statusLabels[active]} enquiries` : "Inbox"} <span className="admin-count">{visible.length}</span></h2>
                {active && <Link className="admin-data-link mt-1" href={href()}>All enquiries</Link>}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <AdminFilterToggle key={String(showFilters)} controls="enquiry-filters" initialOpen={showFilters} count={filterCount} />
                <nav aria-label="Enquiry status" className="admin-view-options">
                  <Link href={href()} aria-current={!active ? "page" : undefined}>All <span>{matched.length}</span></Link>
                  {stages.map(({ status, title }) =>
                    <Link key={status} href={href(status)} aria-current={active === status ? "page" : undefined}>
                      {title} <span>{counts[status]}</span>
                    </Link>)}
                </nav>
              </div>
            </header>
            <div id="enquiry-filters" className="admin-filter-collapse" data-open={showFilters} inert={!showFilters}>
              <search className="admin-filter-panel">
                <form method="get" action="/admin/enquiries" key={filters.toString()}>
                  {active && <input type="hidden" name="status" value={active} />}
                  {filters.has("sort") && <input type="hidden" name="sort" value={sort} />}
                  <div className="admin-list-filters admin-enquiry-filters">
                    <label><span className="field-label">Search enquiries</span>
                      <span className="admin-search-field"><Search size={16} aria-hidden />
                        <input className="field" type="search" name="q" defaultValue={query} placeholder="Name, email, phone, package or message" />
                      </span>
                    </label>
                    <label><span className="field-label">Type</span>
                      <AdminSelect name="type" defaultValue={kind}>
                        <option value="">All types</option>
                        <option value="enquiry">Enquiries</option>
                        <option value="newsletter">Newsletter signups</option>
                      </AdminSelect>
                    </label>
                    {interests.length > 0 && (
                      <label><span className="field-label">Interested in</span>
                        <AdminSelect name="interest" defaultValue={interest}>
                          <option value="">Anything</option>
                          {interests.map((value) => <option key={value} value={value}>{value}</option>)}
                        </AdminSelect>
                      </label>
                    )}
                    <label><span className="field-label">Received</span>
                      <AdminSelect name="received" defaultValue={period}>
                        <option value="">Any time</option>
                        {periods.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      </AdminSelect>
                    </label>
                  </div>
                  <div className="admin-booking-filters-actions">
                    {hasFilters && <Link className="admin-text-action" href={active ? `/admin/enquiries?status=${active}` : "/admin/enquiries"}>Clear all</Link>}
                    <button className="btn-primary" type="submit">Apply filters</button>
                  </div>
                </form>
              </search>
            </div>
            {visible.length > 0 && (
              <form method="get" action="/admin/enquiries" className="admin-departure-mobile-sort" key={sort}>
                {[...filters].filter(([name]) => name !== "sort").map(([name, value]) =>
                  <input type="hidden" key={name} name={name} value={value} />)}
                <label><span className="field-label">Sort by</span>
                  <AdminSelect name="sort" defaultValue={sort}>
                    {columns.flatMap(([name, label]) => [
                      <option key={name + "-asc"} value={name + "-asc"}>{label} · {name === "received" ? "Oldest first" : "A to Z"}</option>,
                      <option key={name + "-desc"} value={name + "-desc"}>{label} · {name === "received" ? "Newest first" : "Z to A"}</option>,
                    ])}
                  </AdminSelect>
                </label>
                <button type="submit" className="btn-outline">Sort</button>
              </form>
            )}
            {visible.length ? (
              <div className="admin-enquiry-table-wrap" tabIndex={0} role="region" aria-labelledby="enquiry-inbox">
                <table className="admin-data-table admin-enquiry-table" role="table">
                  <thead role="rowgroup"><tr role="row">
                    {columns.map(([name, label]) => (
                      <th key={name} scope="col" role="columnheader" className={name === "status" ? "admin-enquiry-status" : undefined}
                        aria-sort={sortColumn === name ? order === "asc" ? "ascending" : "descending" : undefined}>
                        <AdminSortButton label={label} direction={sortColumn === name ? order : undefined}
                          href={href(active, 1, `${name}-${sortColumn === name && order === "asc" ? "desc" : "asc"}`)} />
                      </th>
                    ))}
                    <th scope="col" role="columnheader" className="admin-request-details-cell"><span className="sr-only">Actions</span></th>
                  </tr></thead>
                  <tbody role="rowgroup">
                    {visible.slice((page - 1) * pageSize, page * pageSize).map((item) => {
                      const status = item.status ?? "new";
                      const topic = enquiryTopic(item);
                      const trip = [item.tour && item.destination, item.travellers, item.travelMonth].filter(Boolean).join(" · ");
                      const returnTo = href(active, page);
                      const detailHref = `/admin/enquiries/${item._id}?from=${encodeURIComponent(returnTo)}`;
                      const { interest } = splitEnquiryMessage(item.message);
                      return (
                        <tr key={item._id} role="row" className="admin-clickable-row">
                          <th scope="row" role="rowheader" className="admin-enquiry-traveller">
                            <div className="admin-request-lines">
                              <Link className="admin-booking-detail-link admin-row-link" href={detailHref}>{item.name || item.email}</Link>
                              {item.email && <a href={`mailto:${item.email}`} className="admin-enquiry-contact">{item.email}</a>}
                              {item.phone && <a href={`tel:${item.phone.replace(/\s/g, "")}`} className="admin-enquiry-contact">{item.phone}</a>}
                            </div>
                          </th>
                          <td role="cell" className="admin-enquiry-message">
                            <div className="admin-request-lines">
                              <span className="admin-enquiry-topic">{topic}</span>
                              {trip && <p>{trip}</p>}
                              {interest && <p>Interested in: {interest}</p>}
                            </div>
                          </td>
                          <td role="cell" data-label="Received" className="admin-enquiry-received">
                            <time dateTime={new Date(item.createdAt).toISOString()}>{dateFormatter.format(new Date(item.createdAt))}</time>
                            {item.source && <p>{item.source}</p>}
                          </td>
                          <td role="cell" className="admin-enquiry-status">
                            <AdminRequestStatus key={status} id={item._id} status={status} name={item.name || item.email}
                              action={updateEnquiryStatusAction} labels={statusLabels} fieldLabel="Enquiry status" returnTo={returnTo} />
                          </td>
                          <td role="cell" className="admin-request-details-cell">
                            <div className="admin-request-row-actions">
                              <AdminDeleteButton action={deleteEnquiryAction} id={item._id} fields={{ returnTo }} compact
                                label={`Delete enquiry from ${item.name || item.email}`}
                                confirmText={`Delete the enquiry from ${item.name || item.email}? This cannot be undone.`} />
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="admin-list-empty">
                <Inbox size={24} aria-hidden />
                <strong>{hasFilters ? "No enquiries match these filters" : active ? `No ${statusLabels[active].toLowerCase()} enquiries` : "No enquiries yet"}</strong>
              </div>
            )}
            <AdminListPagination path="/admin/enquiries" filters={filters} page={page} total={visible.length} pageSize={pageSize} />
          </section>
        </>
      )}
    </div>
  );
}
