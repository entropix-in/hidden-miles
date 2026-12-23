import { AdminSortHeader } from "@/components/admin/admin-table-sort";
import { tableSort } from "@/lib/table-sort";
import Image from "next/image";
import Link from "next/link";
import { BedDouble, Plus, Search, Trash2 } from "lucide-react";
import { AdminEmptyState } from "@/components/admin/admin-ui";
import { AdminRowMenu } from "@/components/admin/admin-row-menu";
import { AdminFilterToggle } from "@/components/admin/admin-filter-toggle";
import { AdminSelect } from "@/components/admin/admin-select";
import { deleteLibraryHotelAction } from "@/app/admin/hotel-actions";
import { loadLibraryHotels } from "@/lib/hotel-library";
import { imageUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

const starOptions = ["0", "1", "2", "3", "4", "5"] as const;

export default async function AdminHotelsPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [hotels, params] = await Promise.all([loadLibraryHotels(), searchParams]);
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const stars = typeof params.stars === "string" && (starOptions as readonly string[]).includes(params.stars) ? params.stars : "";
  const search = query.toLowerCase();
  const filterCount = [query, stars].filter(Boolean).length;
  const hasFilters = filterCount > 0;
  const showFilters = params.filters === "open";
  const sorting = tableSort({ path: "/admin/hotels", params, columns: {
    hotel: { label: "Hotel", value: (hotel: typeof hotels[number]) => hotel.name },
    category: { label: "Category", value: (hotel) => hotel.stars ?? 0 },
    photos: { label: "Photos", value: (hotel) => hotel.photos.length },
    used: { label: "Used in", value: (hotel) => hotel.usedBy.length },
  } });
  const visible = sorting.sort(hotels.filter((hotel) =>
    (!stars || hotel.stars === Number(stars)) &&
    (!search || `${hotel.name} ${hotel.location}`.toLowerCase().includes(search))));
  return (
    <div className="admin-departure-workspace">
      <header className="admin-workspace-header">
        <div>
          <h1 className="admin-page-title">Hotel library</h1>
        </div>
        <Link href="/admin/hotels/new" className="btn-primary"><Plus className="h-4 w-4" aria-hidden /> Add hotel</Link>
      </header>

      {hotels.length ? (
        <section className="admin-data-panel" aria-labelledby="hotel-list-title">
          <header className="admin-data-header">
            <h2 id="hotel-list-title">Hotels <span className="admin-count">{visible.length}</span></h2>
            <AdminFilterToggle key={String(showFilters)} controls="hotel-filters" initialOpen={showFilters} count={filterCount} />
          </header>
          <div id="hotel-filters" className="admin-filter-collapse" data-open={showFilters} inert={!showFilters}>
            <search className="admin-filter-panel">
              <form method="get" action="/admin/hotels" key={`${query}:${stars}`}>
                {sorting.current && <input type="hidden" name="sort" value={sorting.current} />}
                <div className="admin-list-filters admin-hotel-filters">
                  <label><span className="field-label">Search hotels</span>
                    <span className="admin-search-field"><Search size={16} aria-hidden />
                      <input className="field" type="search" name="q" defaultValue={query} placeholder="Name or location" />
                    </span>
                  </label>
                  <label><span className="field-label">Category</span>
                    <AdminSelect name="stars" defaultValue={stars}>
                      <option value="">All categories</option>
                      <option value="0">Unrated</option>
                      {[1, 2, 3, 4, 5].map((count) => <option key={count} value={String(count)}>{count}-star</option>)}
                    </AdminSelect>
                  </label>
                </div>
                <div className="admin-booking-filters-actions">
                  {hasFilters && <Link className="admin-text-action" href="/admin/hotels">Reset</Link>}
                  <button className="btn-primary" type="submit">Apply filters</button>
                </div>
              </form>
            </search>
          </div>
          {visible.length ? (
            <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="Hotel library table">
              <table className="admin-data-table">
                <thead><tr>
                  <AdminSortHeader sorting={sorting} column="hotel" />
                  <AdminSortHeader sorting={sorting} column="category" />
                  <AdminSortHeader sorting={sorting} column="photos" className="admin-cell-number" />
                  <AdminSortHeader sorting={sorting} column="used" />
                  <th scope="col" className="admin-request-details-cell"><span className="sr-only">Actions</span></th>
                </tr></thead>
                <tbody>
                  {visible.map((hotel) => (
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
                          <AdminRowMenu label={`Actions for ${hotel.name}`} items={[
                            { label: "Delete", icon: <Trash2 size={15} aria-hidden />, action: deleteLibraryHotelAction, fields: { id: String(hotel.id) },
                              confirm: { title: `Delete ${hotel.name}?`, description: `Delete "${hotel.name}" from the library?${hotel.usedBy.length ? ` ${hotel.usedBy.length} package(s) keep their own copy.` : ""}` } },
                          ]} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="admin-list-empty"><BedDouble size={24} aria-hidden />
              <strong>No hotels match these filters</strong>
              <Link href="/admin/hotels" className="btn-outline mt-2">Reset filters</Link>
            </div>
          )}
        </section>
      ) : (
        <AdminEmptyState title="No hotels in the library yet"
          description="Add one here, or open a package and choose “Save to library” on any of its hotels."
          actionHref="/admin/hotels/new" actionLabel="Add hotel" />
      )}
    </div>
  );
}
