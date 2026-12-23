import {
  AdminEmptyState,
  AdminNotice,
  AdminPageHeader,
  DatabaseSetupNotice,
} from "@/components/admin/admin-ui";
import { AdminCatalogTable } from "@/components/admin/admin-catalog-table";
import { deleteExperienceAction } from "@/app/admin/actions";
import { ExperienceIcon } from "@/components/site/experience-icon";
import { AdminReorder } from "@/components/admin/admin-reorder";
import { loadAdminExperiences, loadAdminTours } from "@/lib/content";

export default async function AdminExperiencesPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [result, tours, params] = await Promise.all([
    loadAdminExperiences(), loadAdminTours(), searchParams,
  ]);
  // Archived and deleted packages are left out, matching the package list.
  const active = tours.data.filter((tour) => !tour.deletedAt && tour.status !== "archived");

  if (!result.status.configured) {
    return (
      <div>
        <AdminPageHeader
          title="Experiences"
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
        title="Experiences"
        actionHref="/admin/experiences/new"
        actionLabel="New experience"
        actions={<AdminReorder kind="experiences" noun="experiences"
          items={result.data.map((item) => ({ id: item._id, label: item.title, image: item.image, detail: item.description }))} />}
      />

      {(result.status.error || tours.status.error) && (
        <AdminNotice error={result.status.error ?? tours.status.error} />
      )}

      {result.data.length ? (
        <AdminCatalogTable path="/admin/experiences" params={params} title="Experiences" nameLabel="Experience"
          deleteAction={deleteExperienceAction}
          rows={result.data.map((item) => {
            const packages = active.filter((tour) => tour.experiences.includes(item.slug));
            return {
              id: item._id, name: item.title, summary: item.description, image: item.image, icon: <ExperienceIcon icon={item.icon} />,
              packages: packages.length,
              editHref: `/admin/experiences/${item._id}`, viewHref: `/tours?experience=${item.slug}`,
              packagesHref: `/admin/tours?experience=${encodeURIComponent(item.slug)}`,
              confirmText: `Delete "${item.title}"? This cannot be undone.`,
            };
          })} />
      ) : (
        <AdminEmptyState
          title="No experiences yet"
          description="Add the first experience, or import the starter content from the dashboard."
          actionHref="/admin/experiences/new"
          actionLabel="Add experience"
        />
      )}
    </div>
  );
}
