import { notFound } from "next/navigation";
import { AdminPageHeader } from "@/components/admin/admin-ui";
import { AdminSavedBlockForm } from "@/components/admin/page-builder/admin-saved-block-form";
import { loadBuilderContext } from "@/components/admin/page-builder/catalog";
import { loadSavedBlocks } from "@/lib/pages";

export const dynamic = "force-dynamic";

export default async function EditSavedBlockPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [blocks, { catalog }] = await Promise.all([loadSavedBlocks(), loadBuilderContext()]);
  const block = blocks.find((item) => String(item.id) === id);
  if (!block) notFound();
  return (
    <div className="max-w-3xl">
      <AdminPageHeader title={block.name} />
      <AdminSavedBlockForm key={block.updatedAt} block={block} catalog={catalog} />
    </div>
  );
}
