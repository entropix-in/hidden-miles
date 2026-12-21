import { AdminPageHeader } from "@/components/admin/admin-ui";
import { AdminFooterEditor } from "@/components/admin/admin-footer-editor";
import { loadFooterMenu } from "@/lib/footer-menu-store";

export const metadata = { title: "Footer" };

export default async function AdminFooterPage({ searchParams }: { searchParams: Promise<{ flash?: string }> }) {
  const [menu, { flash }] = await Promise.all([loadFooterMenu(), searchParams]);
  return (
    <div>
      <AdminPageHeader title="Footer" description="The link columns in the website’s footer. Changes go live when you save." />
      <AdminFooterEditor key={flash ?? "initial"} initial={menu} />
    </div>
  );
}
