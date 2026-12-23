import { AdminSortHeader, AdminMobileSort } from "@/components/admin/admin-table-sort";
import { tableSort } from "@/lib/table-sort";
import Link from "next/link";
import { Handshake, Search, Trash2 } from "lucide-react";
import { deleteAgentAction, updateAgentStatusAction } from "@/app/admin/agent-actions";
import { AdminRowMenu } from "@/components/admin/admin-row-menu";
import { AdminFilterToggle } from "@/components/admin/admin-filter-toggle";
import { AdminSelect } from "@/components/admin/admin-select";
import { AdminRequestStatus } from "@/components/admin/admin-request-status";
import { DatabaseSetupNotice } from "@/components/admin/admin-ui";
import { agencyTypes, agentStatusLabels, type AgentStatus } from "@/lib/agent-registration";
import { loadAgentRegistrations } from "@/lib/agent-registrations";

export const dynamic = "force-dynamic";

const stages = [
  { status: "new", title: "To review" },
  { status: "approved", title: "Approved" },
  { status: "rejected", title: "Declined" },
] as const;
const dateFormatter = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });

export default async function AdminAgentsPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [result, params] = await Promise.all([loadAgentRegistrations(), searchParams]);
  if (!result.configured) return <DatabaseSetupNotice configured={false} />;

  const active = stages.find(({ status }) => status === params.status)?.status;
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const term = query.toLowerCase();
  const type = typeof params.type === "string" && (agencyTypes as readonly string[]).includes(params.type) ? params.type : "";
  const states = [...new Set(result.data.map((item) => item.state.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const state = typeof params.state === "string" && states.includes(params.state) ? params.state : "";
  const filterCount = [query, type, state].filter(Boolean).length;
  const hasFilters = filterCount > 0;
  const showFilters = params.filters === "open";
  const matched = result.data.filter((item) =>
    (!type || item.agencyType === type) && (!state || item.state.trim() === state) &&
    (!term || [item.agency, item.contactName, item.email, item.phone, item.city, item.state, item.gstin, item.licence]
      .some((value) => value?.toLowerCase().includes(term))));
  const counts: Record<AgentStatus, number> = { new: 0, approved: 0, rejected: 0 };
  for (const item of matched) counts[item.status]++;
  const sorting = tableSort({ path: "/admin/agents", params, columns: {
    agency: { label: "Agency", value: (item: typeof matched[number]) => item.agency },
    business: { label: "Business", value: (item) => [item.city, item.state].filter(Boolean).join(", ") },
    received: { label: "Received", value: (item) => item.createdAt },
    status: { label: "Status", value: (item) => agentStatusLabels[item.status] },
  } });
  const visible = sorting.sort(matched.filter((item) => !active || item.status === active));
  const href = (status?: AgentStatus, search = query) => {
    const values = new URLSearchParams();
    if (status) values.set("status", status);
    if (search) values.set("q", search);
    if (type) values.set("type", type);
    if (state) values.set("state", state);
    if (showFilters) values.set("filters", "open");
    if (sorting.current) values.set("sort", sorting.current);
    return values.size ? `/admin/agents?${values}` : "/admin/agents";
  };
  const returnTo = href(active);

  return (
    <div className="admin-departure-workspace">
      <header>
        <h1 className="admin-page-title">Travel agents</h1>
        <p className="admin-departure-meta mt-1">
          Registrations from <Link className="admin-data-link" href="/travel-agent-registration" target="_blank">/travel-agent-registration</Link>. Approve an agency once you have verified it.
        </p>
      </header>

      <section className="admin-data-panel" aria-labelledby="agent-inbox">
        <header className="admin-data-header admin-enquiry-header">
          <div>
            <h2 id="agent-inbox">{active ? stages.find((stage) => stage.status === active)?.title : "All registrations"} <span className="admin-count">{visible.length}</span></h2>
            {active && <Link className="admin-data-link mt-1" href={href()}>All registrations</Link>}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <AdminFilterToggle key={String(showFilters)} controls="agent-filters" initialOpen={showFilters} count={filterCount} />
            <nav aria-label="Registration status" className="admin-view-options">
              <Link href={href()} aria-current={!active ? "page" : undefined}>All <span>{matched.length}</span></Link>
              {stages.map(({ status, title }) =>
                <Link key={status} href={href(status)} aria-current={active === status ? "page" : undefined}>
                  {title} <span>{counts[status]}</span>
                </Link>)}
            </nav>
          </div>
        </header>
        <div id="agent-filters" className="admin-filter-collapse" data-open={showFilters} inert={!showFilters}>
          <search className="admin-filter-panel">
            <form method="get" action="/admin/agents" key={returnTo}>
              {active && <input type="hidden" name="status" value={active} />}
              {sorting.current && <input type="hidden" name="sort" value={sorting.current} />}
              <div className="admin-list-filters admin-enquiry-filters">
                <label><span className="field-label">Search agents</span>
                  <span className="admin-search-field"><Search size={16} aria-hidden />
                    <input className="field" type="search" name="q" defaultValue={query} placeholder="Agency, contact, city, GSTIN or licence" />
                  </span>
                </label>
                <label><span className="field-label">Business type</span>
                  <AdminSelect name="type" defaultValue={type}>
                    <option value="">All types</option>
                    {agencyTypes.map((value) => <option key={value} value={value}>{value}</option>)}
                  </AdminSelect>
                </label>
                {states.length > 0 && (
                  <label><span className="field-label">State</span>
                    <AdminSelect name="state" defaultValue={state}>
                      <option value="">All states</option>
                      {states.map((value) => <option key={value} value={value}>{value}</option>)}
                    </AdminSelect>
                  </label>
                )}
              </div>
              <div className="admin-booking-filters-actions">
                {hasFilters && <Link className="admin-text-action" href={active ? `/admin/agents?status=${active}` : "/admin/agents"}>Clear all</Link>}
                <button className="btn-primary" type="submit">Apply filters</button>
              </div>
            </form>
          </search>
        </div>

        {visible.length > 0 && <AdminMobileSort sorting={sorting} />}
        {visible.length ? (
          <div className="admin-enquiry-table-wrap" tabIndex={0} role="region" aria-labelledby="agent-inbox">
            <table className="admin-data-table admin-enquiry-table">
              <thead><tr>
                <AdminSortHeader sorting={sorting} column="agency" />
                <AdminSortHeader sorting={sorting} column="business" />
                <AdminSortHeader sorting={sorting} column="received" />
                <AdminSortHeader sorting={sorting} column="status" className="admin-enquiry-status" />
                <th scope="col" className="admin-request-details-cell"><span className="sr-only">Actions</span></th>
              </tr></thead>
              <tbody>
                {visible.map((item) => {
                  const detail = `/admin/agents/${item.id}?from=${encodeURIComponent(returnTo)}`;
                  return (
                    <tr key={item.id} className="admin-clickable-row">
                      <th scope="row" className="admin-enquiry-traveller">
                        <div className="admin-request-lines">
                          <Link className="admin-booking-detail-link admin-row-link" href={detail}>{item.agency}</Link>
                          <span className="admin-enquiry-contact">{item.contactName}</span>
                          <a href={`mailto:${item.email}`} className="admin-enquiry-contact">{item.email}</a>
                        </div>
                      </th>
                      <td className="admin-enquiry-message">
                        <div className="admin-request-lines">
                          <span className="admin-enquiry-topic">{[item.city, item.state].filter(Boolean).join(", ")}</span>
                          <p>{[item.agencyType, item.yearsInBusiness].filter(Boolean).join(" · ") || "Type not given"}</p>
                          {item.gstin && <p>GSTIN {item.gstin}</p>}
                        </div>
                      </td>
                      <td className="admin-enquiry-received">
                        <time dateTime={new Date(item.createdAt).toISOString()}>{dateFormatter.format(new Date(item.createdAt))}</time>
                      </td>
                      <td className="admin-enquiry-status">
                        <AdminRequestStatus key={item.status} id={String(item.id)} status={item.status} name={item.agency}
                          action={updateAgentStatusAction} labels={agentStatusLabels} fieldLabel="Registration status" returnTo={returnTo} />
                      </td>
                      <td className="admin-request-details-cell">
                        <div className="admin-request-row-actions">
                          <AdminRowMenu label={`Actions for ${item.agency}`} items={[
                            { label: "Delete", icon: <Trash2 size={15} aria-hidden />, action: deleteAgentAction, fields: { id: String(item.id), returnTo },
                              confirm: { title: "Delete registration?", description: `Delete the registration from ${item.agency}? This cannot be undone.` } },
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
          <div className="admin-list-empty">
            <Handshake size={24} aria-hidden />
            <strong>{hasFilters ? "No registrations match these filters" : active ? "Nothing here yet" : "No agent registrations yet"}</strong>
          </div>
        )}
      </section>
    </div>
  );
}
