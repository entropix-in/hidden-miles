import { Copy } from "lucide-react";
import { duplicateTourAction } from "@/app/admin/actions";

/** Copies the package as a new draft and opens it in the editor. */
export function AdminTourDuplicateButton({ id, title, compact = false }: { id: string; title: string; compact?: boolean }) {
  return (
    <form action={duplicateTourAction}>
      <input type="hidden" name="id" value={id} />
      <button type="submit" className={compact ? "btn-outline admin-icon-button" : "btn-outline"}
        aria-label={compact ? `Duplicate ${title}` : undefined} title={compact ? "Duplicate" : undefined}>
        <Copy className="h-3.5 w-3.5" aria-hidden />{!compact && " Duplicate"}
      </button>
    </form>
  );
}
