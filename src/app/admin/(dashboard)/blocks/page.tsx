import Link from "next/link";
import { Pencil } from "lucide-react";
import { AdminEmptyState, AdminPageHeader } from "@/components/admin/admin-ui";
import { AdminDeleteButton } from "@/components/admin/admin-delete-button";
import { deleteSavedBlockAction } from "@/app/admin/page-actions";
import { blockDefinitionMap } from "@/lib/page-blocks";
import { loadSavedBlocks } from "@/lib/pages";

export const dynamic = "force-dynamic";

export default async function AdminBlocksPage() {
  const blocks = await loadSavedBlocks();
  return (
    <div>
      <AdminPageHeader title="Block library" />
      <p className="mb-4 text-stone-600">
        Reusable blocks stay in sync: edit one here and every page that uses it updates.
        Save a block from any page’s editor to add it here.
      </p>
      {blocks.length ? (
        <div className="admin-data-panel">
          <table className="admin-data-table w-full">
            <thead><tr><th>Name</th><th>Type</th><th>Used on</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {blocks.map((block) => (
                <tr key={block.id}>
                  <td><Link href={`/admin/blocks/${block.id}`} className="font-medium">{block.name}</Link></td>
                  <td>{blockDefinitionMap.get(block.type)?.label ?? block.type}</td>
                  <td>{block.usedBy} {block.usedBy === 1 ? "page" : "pages"}</td>
                  <td>
                    <div className="admin-table-actions justify-end">
                      <Link href={`/admin/blocks/${block.id}`} className="btn-outline"><Pencil size={14} aria-hidden /> Edit</Link>
                      <AdminDeleteButton action={deleteSavedBlockAction} id={String(block.id)}
                        confirmText={`Delete “${block.name}”? ${block.usedBy ? `It disappears from ${block.usedBy} page(s).` : ""}`} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <AdminEmptyState title="No reusable blocks yet"
          description="Open a page, expand any block and choose “Save as reusable block”."
          actionHref="/admin/pages" actionLabel="Go to pages" />
      )}
    </div>
  );
}
