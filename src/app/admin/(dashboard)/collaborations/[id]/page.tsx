import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { deleteCollaborationAction, updateCollaborationStatusAction } from "@/app/admin/actions";
import { AdminDeleteButton } from "@/components/admin/admin-delete-button";
import { AdminRequestStatus } from "@/components/admin/admin-request-status";
import { AdminNotice, DatabaseSetupNotice } from "@/components/admin/admin-ui";
import { splitEnquiryMessage } from "@/lib/enquiry-message";
import { loadAdminCollaboration } from "@/lib/content";
import { enquiryStatusLabels } from "@/lib/enquiry-status";

export const dynamic = "force-dynamic";

const received = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

export default async function AdminCollaborationDetailPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const result = await loadAdminCollaboration(id);
  const collaboration = result.data[0];
  const back = typeof query.from === "string" && query.from.startsWith("/admin/collaborations")
    ? query.from : "/admin/collaborations";

  if (!result.status.configured) return <DatabaseSetupNotice configured={false} error={result.status.error} />;

  const { interest, message } = splitEnquiryMessage(collaboration?.message);
  const status = collaboration?.status ?? "new";
  const name = collaboration?.name || collaboration?.email || "Collaboration request";

  return (
    <div className="admin-departure-workspace admin-departure-detail">
      <nav aria-label="Breadcrumb">
        <Link href={back} className="admin-data-link"><ArrowLeft size={16} aria-hidden /> Back to collaborations</Link>
      </nav>
      {result.status.error && <AdminNotice error={result.status.error} />}
      {collaboration ? (
        <>
          <header className="admin-workspace-header">
            <div>
              <h1 className="admin-page-title">{name}</h1>
              <p className="admin-departure-meta mt-1">
                Collaboration request #{collaboration._id} · {received.format(new Date(collaboration.createdAt))}
              </p>
            </div>
            <AdminRequestStatus key={status} id={collaboration._id} name={name} status={status} labels={enquiryStatusLabels}
              action={updateCollaborationStatusAction} fieldLabel="Collaboration status"
              returnTo={`/admin/collaborations/${collaboration._id}?from=${encodeURIComponent(back)}`} />
          </header>

          <div className="admin-booking-detail-panels">
            <section className="admin-data-panel admin-booking-detail-panel" aria-labelledby="collaboration-message">
              <h2 id="collaboration-message">Request</h2>
              {message ? <p className="whitespace-pre-wrap wrap-anywhere">{message}</p>
                : <p className="admin-editor-help">No message included.</p>}
            </section>
            <section className="admin-data-panel admin-booking-detail-panel" aria-labelledby="collaboration-contact">
              <h2 id="collaboration-contact">Contact</h2>
              <dl className="admin-booking-contact">
                <div><dt>Phone</dt><dd>{collaboration.phone
                  ? <a className="admin-data-link" href={`tel:${collaboration.phone.replace(/\s/g, "")}`}>{collaboration.phone}</a> : "Not provided"}</dd></div>
                <div><dt>Email</dt><dd>{collaboration.email
                  ? <a className="admin-data-link" href={`mailto:${collaboration.email}`}>{collaboration.email}</a> : "Not provided"}</dd></div>
              </dl>
            </section>
          </div>

          <section className="admin-data-panel admin-booking-detail-panel" aria-labelledby="collaboration-details">
            <h2 id="collaboration-details">Details</h2>
            <dl className="admin-booking-contact sm:grid-cols-2 lg:grid-cols-3">
              {interest && <div><dt>Collaboration type</dt><dd>{interest}</dd></div>}
              {collaboration.source && <div><dt>Source</dt><dd>{collaboration.source}</dd></div>}
            </dl>
          </section>

          <footer className="flex justify-end">
            <AdminDeleteButton action={deleteCollaborationAction} id={collaboration._id} fields={{ returnTo: back }}
              label="Delete request" confirmText={`Delete the collaboration request from ${name}? This cannot be undone.`} />
          </footer>
        </>
      ) : <h1 className="admin-page-title">Collaboration request not found</h1>}
    </div>
  );
}
