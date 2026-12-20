import Link from "next/link";
import { BadgeCheck, Handshake, Inbox, Search, XCircle } from "lucide-react";
import { deleteAgentAction, updateAgentStatusAction } from "@/app/admin/agent-actions";
import { AdminDeleteButton } from "@/components/admin/admin-delete-button";
import { AdminRequestStatus } from "@/components/admin/admin-request-status";
import { DatabaseSetupNotice } from "@/components/admin/admin-ui";
import { agencyTypes, agentStatusLabels, type AgentStatus } from "@/lib/agent-registration";
import { loadAgentRegistrations } from "@/lib/agent-registrations";

export const dynamic = "force-dynamic";

const stages = [
  { status: "new", title: "To review", icon: Inbox },
  { status: "approved", title: "Approved", icon: BadgeCheck },
  { status: "rejected", title: "Declined", icon: XCircle },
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
  const hasFilters = Boolean(query || type || state);
  const matched = result.data.filter((item) =>
    (!type || item.agencyType === type) && (!state || item.state.trim() === state) &&
    (!term || [item.agency, item.contactName, item.email, item.phone, item.city, item.state, item.gstin, item.licence]
      .some((value) => value?.toLowerCase().includes(term))));
  const counts: Record<AgentStatus, number> = { new: 0, approved: 0, rejected: 0 };
  for (const item of matched) counts[item.status]++;
  const visible = matched.filter((item) => !active || item.status === active);
  const href = (status?: AgentStatus, search = query) => {
    const values = new URLSearchParams();
    if (status) values.set("status", status);
    if (search) values.set("q", search);
    if (type) values.set("type", type);
    if (state) values.set("state", state);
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

      <search className="admin-filter-panel">
        <form method="get" action="/admin/agents" key={returnTo}>
          {active && <input type="hidden" name="status" value={active} />}
          <div className="admin-list-filters admin-enquiry-filters">
            <label><span className="field-label">Search agents</span>
              <span className="admin-search-field"><Search size={16} aria-hidden />
                <input className="field" type="search" name="q" defaultValue={query} placeholder="Agency, contact, city, GSTIN or licence" />
              </span>
            </label>
            <label><span className="field-label">Business type</span>
              <select className="field" name="type" defaultValue={type}>
                <option value="">All types</option>
                {agencyTypes.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
            {states.length > 0 && (
              <label><span className="field-label">State</span>
                <select className="field" name="state" defaultValue={state}>
                  <option value="">All states</option>
                  {states.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <button className="btn-outline" type="submit">Apply filters</button>
              {(hasFilters || active) && <Link className="admin-text-action" href="/admin/agents">Clear</Link>}
            </div>
          </div>
        </form>
      </search>

      <nav className="admin-enquiry-metrics" aria-label="Filter registrations by status">
        {stages.map(({ status, title, icon: Icon }) => (
          <Link key={status} href={href(active === status ? undefined : status)} aria-current={active === status ? "page" : undefined}
            className="admin-enquiry-metric" data-stage={status}>
            <span className="admin-enquiry-metric-label"><span className="admin-enquiry-metric-icon"><Icon size={16} aria-hidden /></span>{title}</span>
            <span className="admin-enquiry-metric-count">{counts[status]}</span>
            <span className="admin-enquiry-metric-track" aria-hidden><span style={{ width: `${matched.length ? counts[status] / matched.length * 100 : 0}%` }} /></span>
          </Link>
        ))}
      </nav>

      <section className="admin-data-panel" aria-labelledby="agent-inbox">
        <header className="admin-data-header admin-enquiry-header">
          <div>
            <h2 id="agent-inbox">{active ? stages.find((stage) => stage.status === active)?.title : "All registrations"} <span className="admin-count">{visible.length}</span></h2>
            {active && <Link className="admin-data-link mt-1" href={href()}>All registrations</Link>}
          </div>
        </header>

        {visible.length ? (
          <div className="admin-enquiry-table-wrap" tabIndex={0} role="region" aria-labelledby="agent-inbox">
            <table className="admin-data-table admin-enquiry-table">
              <thead><tr>
                <th scope="col">Agency</th><th scope="col">Business</th><th scope="col">Received</th>
                <th scope="col" className="admin-enquiry-status">Status</th>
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
                          <AdminDeleteButton action={deleteAgentAction} id={String(item.id)} fields={{ returnTo }} compact
                            label={`Delete registration from ${item.agency}`}
                            confirmText={`Delete the registration from ${item.agency}? This cannot be undone.`} />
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
