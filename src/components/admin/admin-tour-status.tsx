import { Archive, ArchiveRestore, EyeOff, Send } from "lucide-react";
import { setTourStatusAction } from "@/app/admin/actions";
import type { TourStatus } from "@/data/tours";

export const tourStatusLabels: Record<TourStatus, string> = {
  published: "Published",
  draft: "Draft",
  archived: "Archived",
};

export function AdminTourStatusBadge({ status = "published" }: { status?: TourStatus }) {
  return <span className="admin-tour-status" data-status={status}>{tourStatusLabels[status]}</span>;
}

function StatusButton({ id, status, returnTo, primary, children }: {
  id: string; status: TourStatus; returnTo: string; primary?: boolean; children: React.ReactNode;
}) {
  return (
    <form action={setTourStatusAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <input type="hidden" name="returnTo" value={returnTo} />
      <button type="submit" className={primary ? "btn-primary" : "btn-outline"}>{children}</button>
    </form>
  );
}

/** Publish / unpublish / archive buttons for the package's current state. */
export function AdminTourStatusControls({ id, status = "published", returnTo }: {
  id: string; status?: TourStatus; returnTo: string;
}) {
  const props = { id, returnTo };
  return (
    <>
      {status === "published" && <StatusButton {...props} status="draft"><EyeOff size={15} aria-hidden /> Unpublish</StatusButton>}
      {status === "archived" && <StatusButton {...props} status="draft"><ArchiveRestore size={15} aria-hidden /> Restore as draft</StatusButton>}
      {status !== "archived" && <StatusButton {...props} status="archived"><Archive size={15} aria-hidden /> Archive</StatusButton>}
      {status !== "published" && <StatusButton {...props} status="published" primary><Send size={15} aria-hidden /> Publish</StatusButton>}
    </>
  );
}
