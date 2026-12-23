import {
  AdminEmptyState,
  AdminNotice,
  AdminPageHeader,
  DatabaseSetupNotice,
} from "@/components/admin/admin-ui";
import { AdminCatalogTable } from "@/components/admin/admin-catalog-table";
import { deleteDestinationAction } from "@/app/admin/actions";
import { AdminReorder } from "@/components/admin/admin-reorder";
import { loadAdminDestinations, loadAdminTours } from "@/lib/content";
import { commaJoin } from "@/lib/text";

export default async function AdminDestinationsPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [result, tours, params] = await Promise.all([
    loadAdminDestinations(), loadAdminTours(), searchParams,
  ]);
  // Archived and deleted packages are left out, matching the package list.
  const active = tours.data.filter((tour) => !tour.deletedAt && tour.status !== "archived");

  if (!result.status.configured) {
    return (
      <div>
        <AdminPageHeader
          title="Destinations"
        />
        <DatabaseSetupNotice
          configured={result.status.configured}
          error={result.status.error}
        />
      </div>
    );
  }

  return (
    <div className="admin-departure-workspace">
      <AdminPageHeader
        title="Destinations"
        actionHref="/admin/destinations/new"
        actionLabel="New destination"
        actions={<AdminReorder kind="destinations" noun="destinations"
          items={result.data.map((item) => {
            const count = active.filter((tour) => tour.destinationSlug === item.slug).length;
            return { id: item._id, label: item.name, image: item.image, detail: commaJoin([item.region, `${count} ${count === 1 ? "package" : "packages"}`]) };
          })} />}
      />

      {(result.status.error || tours.status.error) && (
        <AdminNotice error={result.status.error ?? tours.status.error} />
      )}

      {result.data.length ? (
        <AdminCatalogTable path="/admin/destinations" params={params} title="Destinations" nameLabel="Destination" showRegion
          deleteAction={deleteDestinationAction}
          rows={result.data.map((item) => {
            const packages = active.filter((tour) => tour.destinationSlug === item.slug);
            return {
              id: item._id, name: item.name, summary: item.tagline || item.description, image: item.image, region: item.region,
              packages: packages.length,
              editHref: `/admin/destinations/${item._id}`, viewHref: `/destinations/${item.slug}`,
              packagesHref: `/admin/tours?destination=${encodeURIComponent(item.slug)}`,
              confirmText: `Delete "${item.name}"? This cannot be undone.`,
            };
          })} />
      ) : (
        <AdminEmptyState
          title="No destinations yet"
          description="Add the first destination, or import the starter content from the dashboard."
          actionHref="/admin/destinations/new"
          actionLabel="Add destination"
        />
      )}
    </div>
  );
}
