import { AdminSortHeader } from "@/components/admin/admin-table-sort";
import { tableSort } from "@/lib/table-sort";
import { Trash2 } from "lucide-react";
import Link from "next/link";
import { AdminEmptyState } from "@/components/admin/admin-ui";
import { AdminRowMenu } from "@/components/admin/admin-row-menu";
import { deleteSavedBlockAction } from "@/app/admin/page-actions";
import { blockDefinitionMap } from "@/lib/page-blocks";
import { loadSavedBlocks } from "@/lib/pages";
import { BlockTypeIcon } from "@/components/admin/page-builder/block-type-icon";

export const dynamic = "force-dynamic";

export default async function AdminBlocksPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [saved, params] = await Promise.all([loadSavedBlocks(), searchParams]);
  const sorting = tableSort({ path: "/admin/blocks", params, columns: {
    name: { label: "Name", value: (block: typeof saved[number]) => block.name },
    type: { label: "Type", value: (block) => blockDefinitionMap.get(block.type)?.label ?? block.type },
    used: { label: "Used on", value: (block) => block.usedBy ?? 0 },
  } });
  const blocks = sorting.sort(saved);
  return (
    <div className="admin-departure-workspace">
      <header className="admin-workspace-header">
        <div>
          <h1 className="admin-page-title">Block library</h1>
        </div>
      </header>

      {blocks.length ? (
        <section className="admin-data-panel" aria-labelledby="block-list-title">
          <header className="admin-data-header">
            <h2 id="block-list-title">Blocks <span className="admin-count">{blocks.length}</span></h2>
          </header>
          <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="Block library table">
            <table className="admin-data-table">
              <thead><tr>
                <AdminSortHeader sorting={sorting} column="name" />
                <AdminSortHeader sorting={sorting} column="type" />
                <AdminSortHeader sorting={sorting} column="used" />
                <th scope="col" className="admin-request-details-cell"><span className="sr-only">Actions</span></th>
              </tr></thead>
              <tbody>
                {blocks.map((block) => (
                  <tr key={block.id} className="admin-clickable-row">
                    <td>
                      <Link href={`/admin/blocks/${block.id}`} className="admin-departure-package-link admin-row-link">
                        <BlockTypeIcon type={block.type} />
                        <span className="admin-departure-package-title">{block.name}</span>
                      </Link>
                    </td>
                    <td data-mobile-label="Type">{blockDefinitionMap.get(block.type)?.label ?? block.type}</td>
                    <td data-mobile-label="Used on">{block.usedBy} {block.usedBy === 1 ? "page" : "pages"}</td>
                    <td className="admin-request-details-cell">
                      <div className="admin-request-row-actions">
                        <AdminRowMenu label={`Actions for ${block.name}`} items={[
                            { label: "Delete", icon: <Trash2 size={15} aria-hidden />, action: deleteSavedBlockAction, fields: { id: String(block.id) },
                              confirm: { title: `Delete ${block.name}?`, description: `Delete “${block.name}”? ${block.usedBy ? `It disappears from ${block.usedBy} page(s).` : ""}` } },
                          ]} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <AdminEmptyState title="No reusable blocks yet"
          description="Open a page, expand any block and choose “Save as reusable block”."
          actionHref="/admin/pages" actionLabel="Go to pages" />
      )}
    </div>
  );
}
