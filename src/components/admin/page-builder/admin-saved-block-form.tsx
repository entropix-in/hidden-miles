"use client";

import { useState } from "react";
import Link from "next/link";
import { saveSavedBlockAction } from "@/app/admin/page-actions";
import { AdminAuthoringForm } from "@/components/admin/admin-authoring-form";
import { blockDefinitionMap } from "@/lib/page-blocks";
import { FieldsEditor, type BuilderCatalog } from "./block-fields";

export function AdminSavedBlockForm({ block, catalog }: {
  block: { id: number; name: string; type: string; data: Record<string, unknown>; usedBy?: number };
  catalog: BuilderCatalog;
}) {
  const [data, setData] = useState(block.data);
  const definition = blockDefinitionMap.get(block.type);
  return (
    <AdminAuthoringForm requiresCover={false} action={saveSavedBlockAction} submitLabel="Save everywhere"
      cancel={<Link href="/admin/blocks" className="btn-outline">Back to library</Link>}>
      <input type="hidden" name="id" value={block.id} />
      <input type="hidden" name="data" value={JSON.stringify(data)} />
      <section className="admin-form-panel space-y-4">
        <div data-field="name" data-required>
          <label htmlFor="name" className="field-label">Name</label>
          <input id="name" name="name" required maxLength={120} className="field" defaultValue={block.name} />
        </div>
        <p className="admin-field-hint">
          {definition?.label} · used on {block.usedBy ?? 0} {block.usedBy === 1 ? "page" : "pages"}. Changes apply to every page that uses this block.
        </p>
      </section>
      <section className="admin-form-panel">
        {definition ? <FieldsEditor fields={definition.fields} value={data} onChange={setData} catalog={catalog} idPrefix="saved" />
          : <p>This block type no longer exists.</p>}
      </section>
    </AdminAuthoringForm>
  );
}
