import { AdminPageHeader } from "@/components/admin/admin-ui";
import { AdminNavEditor } from "@/components/admin/admin-nav-editor";
import { loadDestinations } from "@/lib/content";
import { loadNavMenu } from "@/lib/nav-menu-store";

export const metadata = { title: "Navigation" };

export default async function AdminNavigationPage({ searchParams }: { searchParams: Promise<{ flash?: string }> }) {
  const [menu, destinations, { flash }] = await Promise.all([loadNavMenu(), loadDestinations(), searchParams]);
  return (
    <div>
      <AdminPageHeader title="Navigation" description="The menus in the website’s top bar. Changes go live when you save." />
      <AdminNavEditor key={flash ?? "initial"} initial={menu} siteUrl="/"
        destinations={destinations.map(({ slug, name, region }) => ({ slug, name, region }))} />
    </div>
  );
}
