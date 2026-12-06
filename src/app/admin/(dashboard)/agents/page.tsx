import Link from "next/link";
import { BadgeCheck, Handshake, Inbox, Search, XCircle } from "lucide-react";
import { deleteAgentAction, updateAgentStatusAction } from "@/app/admin/agent-actions";
import { AdminDeleteButton } from "@/components/admin/admin-delete-button";
import { AdminRequestStatus } from "@/components/admin/admin-request-status";
import { DatabaseSetupNotice } from "@/components/admin/admin-ui";
import { agentStatusLabels, type AgentStatus } from "@/lib/agent-registration";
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
  const matched = result.data.filter((item) => !term || [item.agency, item.contactName, item.email, item.phone, item.city, item.gstin]
    .some((value) => value?.toLowerCase().includes(term)));
  const counts: Record<AgentStatus, number> = { new: 0, approved: 0, rejected: 0 };
  for (const item of matched) counts[item.status]++;
  const visible = matched.filter((item) => !active || item.status === active);
  const href = (status?: AgentStatus, search = query) => {
    const values = new URLSearchParams();
    if (status) values.set("status", status);
    if (search) values.set("q", search);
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
          <search>
            <form method="get" action="/admin/agents" className="admin-enquiry-search">
              {active && <input type="hidden" name="status" value={active} />}
              <label className="admin-search-field">
                <span className="sr-only">Search agents</span><Search size={16} aria-hidden />
                <input type="search" className="field" name="q" defaultValue={query} placeholder="Agency, city, GSTIN…" />
              </label>
              <button className="btn-outline" type="submit">Search</button>
              {query && <Link className="admin-data-link" href={href(active, "")}>Clear</Link>}
            </form>
          </search>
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
            <strong>{query ? "No registrations match your search" : active ? "Nothing here yet" : "No agent registrations yet"}</strong>
          </div>
        )}
      </section>
    </div>
  );
}
