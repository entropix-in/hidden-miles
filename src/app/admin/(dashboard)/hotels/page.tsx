import Image from "next/image";
import Link from "next/link";
import { BedDouble, Plus } from "lucide-react";
import { AdminEmptyState } from "@/components/admin/admin-ui";
import { AdminDeleteButton } from "@/components/admin/admin-delete-button";
import { deleteLibraryHotelAction } from "@/app/admin/hotel-actions";
import { loadLibraryHotels } from "@/lib/hotel-library";
import { imageUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminHotelsPage() {
  const hotels = await loadLibraryHotels();
  return (
    <div className="admin-departure-workspace">
      <header className="admin-workspace-header">
        <div>
          <h1 className="admin-page-title">Hotel library</h1>
          <p className="admin-editor-help mt-1">
            Hotels you reuse across packages. Edit one here and every package that uses it updates.
          </p>
        </div>
        <Link href="/admin/hotels/new" className="btn-primary"><Plus className="h-4 w-4" aria-hidden /> Add hotel</Link>
      </header>

      {hotels.length ? (
        <section className="admin-data-panel" aria-labelledby="hotel-list-title">
          <header className="admin-data-header">
            <h2 id="hotel-list-title">Hotels <span className="admin-count">{hotels.length}</span></h2>
          </header>
          <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="Hotel library table">
            <table className="admin-data-table">
              <thead><tr>
                <th scope="col">Hotel</th>
                <th scope="col">Category</th>
                <th scope="col" className="admin-cell-number">Photos</th>
                <th scope="col">Used in</th>
                <th scope="col" className="admin-request-details-cell"><span className="sr-only">Actions</span></th>
              </tr></thead>
              <tbody>
                {hotels.map((hotel) => (
                  <tr key={hotel.id} className="admin-clickable-row">
                    <td>
                      <Link className="admin-departure-package-link admin-row-link" href={`/admin/hotels/${hotel.id}`}>
                        <span className="admin-departure-thumbnail">
                          {hotel.photos[0] ? <Image src={imageUrl(hotel.photos[0], 160)} alt="" fill sizes="64px" className="object-cover" />
                            : <BedDouble size={18} aria-hidden />}
                        </span>
                        <span className="min-w-0">
                          <span className="admin-departure-package-title">{hotel.name}</span>
                          <span className="admin-departure-meta">{hotel.location || "No location"}</span>
                        </span>
                      </Link>
                    </td>
                    <td data-mobile-label="Category" className="whitespace-nowrap">{hotel.stars ? `${hotel.stars}-star` : "Unrated"}</td>
                    <td data-mobile-label="Photos" className="admin-cell-number">{hotel.photos.length}</td>
                    <td data-mobile-label="Used in" title={hotel.usedBy.join(", ")}>
                      {hotel.usedBy.length ? `${hotel.usedBy.length} ${hotel.usedBy.length === 1 ? "package" : "packages"}` : "Not used yet"}
                    </td>
                    <td className="admin-request-details-cell">
                      <div className="admin-request-row-actions">
                        <AdminDeleteButton action={deleteLibraryHotelAction} id={String(hotel.id)} compact label={`Delete ${hotel.name}`}
                          confirmText={`Delete "${hotel.name}" from the library?${hotel.usedBy.length ? ` ${hotel.usedBy.length} package(s) keep their own copy.` : ""}`} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <AdminEmptyState title="No hotels in the library yet"
          description="Add one here, or open a package and choose “Save to library” on any of its hotels."
          actionHref="/admin/hotels/new" actionLabel="Add hotel" />
      )}
    </div>
  );
}
