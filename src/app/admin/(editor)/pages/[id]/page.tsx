import { notFound } from "next/navigation";
import { PageEditor } from "@/components/admin/page-builder/page-editor";
import { loadBuilderContext } from "@/components/admin/page-builder/catalog";
import { loadAdminPage } from "@/lib/pages";

export default async function EditPagePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [page, { catalog, library }] = await Promise.all([loadAdminPage(id), loadBuilderContext()]);
  if (!page) notFound();
  return <PageEditor key={page.updatedAt} page={page} catalog={catalog} library={library} />;
}
