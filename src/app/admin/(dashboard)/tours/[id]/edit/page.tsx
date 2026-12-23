import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { AdminTourHeader } from "@/components/admin/admin-tour-header";
import { AdminTourForm } from "@/components/admin/admin-tour-form";
import { loadTourFormChoices } from "@/lib/tour-form-choices";
import { loadLibraryHotels } from "@/lib/hotel-library";
import { AdminTourDuplicateButton } from "@/components/admin/admin-tour-duplicate";
import { AdminTourStatusBadge, AdminTourStatusControls } from "@/components/admin/admin-tour-status";
import { AdminDeleteButton } from "@/components/admin/admin-delete-button";
import { deleteTourAction, discardTourDraftAction } from "@/app/admin/actions";
import { loadAdminDestinations, loadAdminExperiences, loadAdminTour } from "@/lib/content";
import { destinations as staticDestinations } from "@/data/destinations";
import { experiences as staticExperiences } from "@/data/experiences";

const draftTime = new Intl.DateTimeFormat("en-IN", {
  day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata",
});

export default async function EditTourPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [tour, experiences, destinations] = await Promise.all([
    loadAdminTour(id),
    loadAdminExperiences(),
    loadAdminDestinations(),
  ]);

  if (!tour) notFound();
  // Deleted packages are read-only: send admins to the overview, which offers Restore.
  if (tour.deletedAt) redirect(`/admin/tours/${tour._id}`);

  const draft = tour.pendingChanges;
  const formTour = draft ? { ...tour, ...draft.tour, status: tour.status } : tour;
  const returnTo = `/admin/tours/${tour._id}/edit`;
  const options = experiences.data.length
    ? experiences.data
    : staticExperiences;

  return (
    <div>
      <AdminTourHeader
        title={tour.title}
        badges={<>
          <AdminTourStatusBadge status={tour.status} />
          {draft && <span className="tour-header-draft">Unpublished draft</span>}
        </>}
        actions={<>
          {tour.status === "published" && (
            <Link href={`/tours/${tour.slug}`} target="_blank" className="btn-outline">
              <ExternalLink size={15} aria-hidden /> View page
            </Link>
          )}
          <AdminTourStatusControls id={tour._id} status={tour.status} returnTo={returnTo} only="publishing" />
        </>}
        menu={<>
          <AdminTourStatusControls id={tour._id} status={tour.status} returnTo={returnTo} only="archive" />
          <AdminTourDuplicateButton id={tour._id} title={tour.title} />
          <AdminDeleteButton
            action={deleteTourAction}
            id={tour._id}
            confirmText={`Delete "${tour.title}"? It moves to the deleted list and can be restored. Unbooked dates are removed; booked dates are kept for those travellers.`}
          />
        </>}
      />

      {draft && (
        <div className="admin-tour-draft-banner" role="status">
          <p>
            <strong>Showing unpublished draft changes</strong> saved {draftTime.format(draft.savedAt)}.
            The live package is unchanged until you save changes.
          </p>
          <form action={discardTourDraftAction}>
            <input type="hidden" name="id" value={tour._id} />
            <button type="submit" className="btn-outline">Discard draft</button>
          </form>
        </div>
      )}

      <AdminTourForm
        {...await loadTourFormChoices()}
        hotelLibrary={await loadLibraryHotels()}
        key={draft?.savedAt ?? "live"}
        tour={formTour}
        destinationOptions={(destinations.status.seeded ? destinations.data : staticDestinations)
          .map(({ slug, name, region }) => ({ slug, name, region }))}
        experienceOptions={options.map((experience) => ({
          slug: experience.slug,
          title: experience.title,
          shortTitle: experience.shortTitle,
        }))}
      />
    </div>
  );
}
