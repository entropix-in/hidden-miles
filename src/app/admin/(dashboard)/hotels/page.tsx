import Image from "next/image";
import Link from "next/link";
import { BedDouble, Pencil } from "lucide-react";
import { imageUrl } from "@/lib/utils";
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
        <div className="space-y-3">
          {hotels.map((hotel) => (
            <article key={hotel.id}
              className="admin-clickable-row flex flex-col gap-3 rounded-xl border border-stone-200 bg-white p-3 sm:flex-row sm:items-center">
              <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden rounded-[8px] sm:aspect-[4/3] sm:h-[72px] sm:w-24">
                {hotel.photos[0] ? (
                  <Image src={imageUrl(hotel.photos[0], 300)} alt={hotel.name} fill sizes="120px" className="object-cover" />
                ) : (
                  <div className="grid h-full w-full place-items-center bg-sand-200 text-stone-500"><BedDouble size={18} aria-hidden /></div>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-sand-200 px-2.5 py-1 text-sm font-medium text-(--studio-secondary)">
                    {hotel.stars ? `${hotel.stars}-star` : "Unrated"}
                  </span>
                  <span className="text-sm font-medium text-stone-500">
                    {hotel.photos.length} {hotel.photos.length === 1 ? "photo" : "photos"}
                  </span>
                </div>
                <h2 className="mt-1 text-base font-medium text-(--studio-text)">
                  <Link href={`/admin/hotels/${hotel.id}`} className="admin-row-link hover:underline">{hotel.name}</Link>
                </h2>
                <p className="mt-1 text-sm font-medium text-stone-500" title={hotel.usedBy.join(", ")}>
                  {[hotel.location, hotel.usedBy.length ? `Used in ${hotel.usedBy.length} ${hotel.usedBy.length === 1 ? "package" : "packages"}` : "Not used yet"]
                    .filter(Boolean).join(" · ")}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                <Link href={`/admin/hotels/${hotel.id}`} className="btn-outline">
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </Link>
                <AdminDeleteButton action={deleteLibraryHotelAction} id={String(hotel.id)} label={`Delete ${hotel.name}`} compact
                  confirmText={`Delete "${hotel.name}" from the library?${hotel.usedBy.length ? ` ${hotel.usedBy.length} package(s) keep their own copy.` : ""}`} />
              </div>
            </article>
          ))}
        </div>
      ) : (
        <AdminEmptyState title="No hotels in the library yet"
          description="Add one here, or open a package and choose “Save to library” on any of its hotels."
          actionHref="/admin/hotels/new" actionLabel="Add hotel" />
      )}
    </div>
  );
}
