import { PageEditor } from "@/components/admin/page-builder/page-editor";
import { loadBuilderContext } from "@/components/admin/page-builder/catalog";

export default async function NewPagePage() {
  const { catalog, library } = await loadBuilderContext();
  return <PageEditor catalog={catalog} library={library} />;
}
