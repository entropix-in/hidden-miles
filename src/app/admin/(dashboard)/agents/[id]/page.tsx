import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { deleteAgentAction, updateAgentStatusAction } from "@/app/admin/agent-actions";
import { AdminAgentEditor } from "@/components/admin/admin-agent-editor";
import { AdminDeleteButton } from "@/components/admin/admin-delete-button";
import { AdminRequestStatus } from "@/components/admin/admin-request-status";
import { agentStatusLabels } from "@/lib/agent-registration";
import { loadAgentRegistration } from "@/lib/agent-registrations";

export const dynamic = "force-dynamic";

const received = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

export default async function AdminAgentPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const agent = await loadAgentRegistration(id);
  const back = typeof query.from === "string" && query.from.startsWith("/admin/agents") ? query.from : "/admin/agents";

  if (!agent) {
    return (
      <div className="admin-departure-workspace">
        <nav aria-label="Breadcrumb"><Link href={back} className="admin-data-link"><ArrowLeft size={16} aria-hidden /> Back to travel agents</Link></nav>
        <h1 className="admin-page-title">Registration not found</h1>
      </div>
    );
  }

  const website = agent.website && (/^https?:\/\//.test(agent.website) ? agent.website : `https://${agent.website}`);
  const business = [
    ["Business type", agent.agencyType], ["Years in business", agent.yearsInBusiness], ["GSTIN", agent.gstin],
    ["IATA / TAAI / licence", agent.licence], ["City", agent.city], ["State", agent.state],
  ].filter(([, value]) => Boolean(value));
  const self = `/admin/agents/${agent.id}?from=${encodeURIComponent(back)}`;

  return (
    <div className="admin-departure-workspace admin-departure-detail">
      <nav aria-label="Breadcrumb"><Link href={back} className="admin-data-link"><ArrowLeft size={16} aria-hidden /> Back to travel agents</Link></nav>
      <header className="admin-workspace-header">
        <div>
          <h1 className="admin-page-title">{agent.agency}</h1>
          <p className="admin-departure-meta mt-1">Agent registration #{agent.id} · {received.format(new Date(agent.createdAt))}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AdminAgentEditor key={String(query.flash ?? "")} agent={agent} returnTo={self} />
          <AdminRequestStatus key={agent.status} id={String(agent.id)} name={agent.agency} status={agent.status}
            labels={agentStatusLabels} action={updateAgentStatusAction} fieldLabel="Registration status" returnTo={self} />
        </div>
      </header>
      <div className="admin-booking-detail-panels">
        <section className="admin-data-panel admin-booking-detail-panel" aria-labelledby="agent-contact">
          <h2 id="agent-contact">Contact</h2>
          <dl className="admin-booking-contact">
            <div><dt>Name</dt><dd>{agent.contactName}</dd></div>
            <div><dt>Email</dt><dd><a className="admin-data-link" href={`mailto:${agent.email}`}>{agent.email}</a></dd></div>
            <div><dt>Phone</dt><dd><a className="admin-data-link" href={`tel:${agent.phone.replace(/\s/g, "")}`}>{agent.phone}</a></dd></div>
            {website ? <div><dt>Website</dt><dd><a className="admin-data-link" href={website} target="_blank" rel="noopener noreferrer">{agent.website}</a></dd></div> : null}
          </dl>
        </section>
        <section className="admin-data-panel admin-booking-detail-panel" aria-labelledby="agent-message">
          <h2 id="agent-message">What they sell</h2>
          {agent.message ? <p className="whitespace-pre-wrap wrap-anywhere">{agent.message}</p> : <p className="admin-editor-help">Not provided.</p>}
        </section>
      </div>
      {business.length > 0 && (
        <section className="admin-data-panel admin-booking-detail-panel" aria-labelledby="agent-business">
          <h2 id="agent-business">Business details</h2>
          <dl className="admin-booking-contact sm:grid-cols-2 lg:grid-cols-3">
            {business.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
          </dl>
        </section>
      )}
      <footer className="flex justify-end">
        <AdminDeleteButton action={deleteAgentAction} id={String(agent.id)} fields={{ returnTo: back }}
          label="Delete registration" confirmText={`Delete the registration from ${agent.agency}? This cannot be undone.`} />
      </footer>
    </div>
  );
}
