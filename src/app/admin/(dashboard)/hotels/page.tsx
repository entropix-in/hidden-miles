import Image from "next/image";
import Link from "next/link";
import { BedDouble, Pencil, Star } from "lucide-react";
import { AdminEmptyState, AdminPageHeader } from "@/components/admin/admin-ui";
import { AdminDeleteButton } from "@/components/admin/admin-delete-button";
import { deleteLibraryHotelAction } from "@/app/admin/hotel-actions";
import { loadLibraryHotels } from "@/lib/hotel-library";

export const dynamic = "force-dynamic";

export default async function AdminHotelsPage() {
  const hotels = await loadLibraryHotels();
  return (
    <div>
      <AdminPageHeader title="Hotel library" actionHref="/admin/hotels/new" actionLabel="Add hotel" />
      <p className="mb-4 text-stone-600">
        Hotels you reuse across packages. Edit one here and every package that uses it updates.
        You can also save a hotel to the library from any package&apos;s editor.
      </p>
      {hotels.length ? (
        <div className="admin-data-panel">
          <table className="admin-data-table w-full">
            <thead><tr><th>Hotel</th><th>Location</th><th>Used in</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {hotels.map((hotel) => (
                <tr key={hotel.id}>
                  <td>
                    <Link href={`/admin/hotels/${hotel.id}`} className="flex items-center gap-3 font-medium">
                      {hotel.photos[0] ? (
                        <Image src={hotel.photos[0]} alt="" width={56} height={40} unoptimized className="h-10 w-14 shrink-0 rounded-md object-cover" />
                      ) : (
                        <span className="grid h-10 w-14 shrink-0 place-items-center rounded-md bg-stone-100 text-stone-500"><BedDouble size={16} aria-hidden /></span>
                      )}
                      <span>
                        {hotel.name}
                        {hotel.stars > 0 && (
                          <span className="mt-0.5 flex items-center gap-0.5 text-amber-600" aria-label={`${hotel.stars}-star`}>
                            {Array.from({ length: hotel.stars }, (_, index) => <Star key={index} size={11} className="fill-current" aria-hidden />)}
                          </span>
                        )}
                      </span>
                    </Link>
                  </td>
                  <td>{hotel.location || "—"}</td>
                  <td title={hotel.usedBy.join(", ")}>{hotel.usedBy.length} {hotel.usedBy.length === 1 ? "package" : "packages"}</td>
                  <td>
                    <div className="admin-table-actions justify-end">
                      <Link href={`/admin/hotels/${hotel.id}`} className="btn-outline"><Pencil size={14} aria-hidden /> Edit</Link>
                      <AdminDeleteButton action={deleteLibraryHotelAction} id={String(hotel.id)}
                        confirmText={`Delete “${hotel.name}” from the library?${hotel.usedBy.length ? ` ${hotel.usedBy.length} package(s) keep their own copy.` : ""}`} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <AdminEmptyState title="No hotels in the library yet"
          description="Add one here, or open a package and choose “Save to library” on any of its hotels."
          actionHref="/admin/hotels/new" actionLabel="Add hotel" />
      )}
    </div>
  );
}
