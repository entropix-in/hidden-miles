import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowDownUp, ArrowUp, ExternalLink, Package, Pencil, Trash2 } from "lucide-react";
import { AdminRowMenu } from "@/components/admin/admin-row-menu";
import { AdminListPagination, adminPageNumber } from "@/components/admin/admin-list-pagination";
import { AdminSelect } from "@/components/admin/admin-select";
import { imageUrl } from "@/lib/utils";

const pageSize = 15;

export type CatalogRow = {
  id: string;
  name: string;
  summary: string;
  image: string;
  icon?: React.ReactNode;
  region?: string;
  packages: number;
  editHref: string;
  viewHref: string;
  packagesHref: string;
  confirmText: string;
};

/** The destinations and experiences lists: one row each, with how many packages each has. */
export function AdminCatalogTable({ path, params, title, nameLabel, rows, showRegion = false, deleteAction }: {
  path: string;
  params: Record<string, string | string[] | undefined>;
  title: string;
  nameLabel: string;
  rows: CatalogRow[];
  showRegion?: boolean;
  deleteAction: (formData: FormData) => Promise<void>;
}) {
  const columns = [
    ["name", nameLabel], ...(showRegion ? [["region", "Region"]] : []), ["packages", "Packages"],
  ];
  const region = showRegion && (params.region === "India" || params.region === "International") ? params.region : "";
  // Without a chosen column the list keeps the order set with Reorder.
  const [requestedColumn, requestedOrder] = typeof params.sort === "string" ? params.sort.split("-") : [];
  const column = columns.find(([name]) => name === requestedColumn)?.[0];
  const order = requestedOrder === "desc" ? "desc" : "asc";
  const filters = new URLSearchParams();
  if (region) filters.set("region", region);
  if (column) filters.set("sort", `${column}-${order}`);

  const matched = rows.filter((row) => !region || row.region === region);
  const sorted = column ? [...matched].sort((a, b) => {
    const difference = column === "name" ? a.name.localeCompare(b.name)
      : column === "region" ? (a.region ?? "").localeCompare(b.region ?? "")
      : a.packages - b.packages;
    return difference * (order === "asc" ? 1 : -1);
  }) : matched;
  const page = adminPageNumber(params.page, Math.max(1, Math.ceil(sorted.length / pageSize)));

  function href(changes: Record<string, string>) {
    const query = new URLSearchParams(filters);
    for (const [key, value] of Object.entries(changes)) {
      if (value) query.set(key, value);
      else query.delete(key);
    }
    return query.size ? `${path}?${query}` : path;
  }

  return (
    <section className="admin-data-panel" aria-labelledby="catalog-list-title">
      <header className="admin-data-header">
        <h2 id="catalog-list-title">{title} <span className="admin-count">{matched.length}</span></h2>
        {showRegion && <nav aria-label="Region" className="admin-view-options">
          {["", "India", "International"].map((value) =>
            <Link key={value} href={href({ region: value })} aria-current={region === value ? "page" : undefined}>{value || "All"}</Link>)}
        </nav>}
      </header>

      <form method="get" action={path} className="admin-departure-mobile-sort" key={filters.toString()}>
        {region && <input type="hidden" name="region" value={region} />}
        <label><span className="field-label">Sort by</span>
          <AdminSelect name="sort" defaultValue={column ? `${column}-${order}` : ""}>
            <option value="">Saved order</option>
            {columns.map(([name, label]) => [
              <option key={`${name}-asc`} value={`${name}-asc`}>{label}, ascending</option>,
              <option key={`${name}-desc`} value={`${name}-desc`}>{label}, descending</option>,
            ])}
          </AdminSelect>
        </label>
        <button className="btn-outline" type="submit">Sort</button>
      </form>

      {sorted.length ? (
        <div className="admin-table-scroll" tabIndex={0} role="region" aria-label={`${title} table`}>
          <table role="table" className="admin-data-table admin-catalog-table">
            <thead role="rowgroup"><tr role="row">
              {columns.map(([name, label]) => {
                const Icon = column !== name ? ArrowDownUp : order === "asc" ? ArrowUp : ArrowDown;
                return <th key={name} role="columnheader" scope="col"
                  aria-sort={column === name ? order === "asc" ? "ascending" : "descending" : undefined}>
                  <Link className="admin-sort-link" href={href({ sort: `${name}-${column === name && order === "asc" ? "desc" : "asc"}` })}>
                    {label}<Icon size={14} aria-hidden />
                  </Link>
                </th>;
              })}
              <th role="columnheader" scope="col" className="admin-table-actions">Actions</th>
            </tr></thead>
            <tbody role="rowgroup">
              {sorted.slice((page - 1) * pageSize, page * pageSize).map((row) => {
                return (
                  <tr role="row" key={row.id} className="admin-clickable-row">
                    <td role="cell" className="admin-tour-cell">
                      <div className="flex items-center gap-3">
                        <span className="admin-departure-thumbnail h-12! w-16!">
                          {row.image ? <Image src={imageUrl(row.image, 160)} alt="" fill sizes="64px" className="object-cover" />
                            : <Package size={18} aria-hidden />}
                        </span>
                        <div className="min-w-0">
                          <span className="flex items-center gap-1.5">
                            {row.icon && <span className="text-(--studio-pine)">{row.icon}</span>}
                            <Link href={row.editHref} className="admin-departure-package-title admin-row-link hover:underline">{row.name}</Link>
                          </span>
                          <span className="admin-departure-meta max-w-sm truncate">{row.summary}</span>
                        </div>
                      </div>
                    </td>
                    {showRegion && <td role="cell" data-mobile-label="Region" className="whitespace-nowrap">{row.region}</td>}
                    <td role="cell" data-mobile-label="Packages" className="whitespace-nowrap">
                      {row.packages ? <Link className="admin-data-link" href={row.packagesHref}>{row.packages} {row.packages === 1 ? "package" : "packages"}</Link>
                        : <span className="text-(--studio-muted)">None yet</span>}
                    </td>
                    <td role="cell" className="admin-tour-actions">
                      <div className="admin-table-actions">
                        <AdminRowMenu label={`Actions for ${row.name}`} items={[
                          { label: "View on website", icon: <ExternalLink size={15} aria-hidden />, href: row.viewHref, external: true },
                          { label: "Edit", icon: <Pencil size={15} aria-hidden />, href: row.editHref },
                          { label: "Delete", icon: <Trash2 size={15} aria-hidden />, action: deleteAction, fields: { id: row.id },
                            confirm: { title: `Delete ${row.name}?`, description: row.confirmText } },
                        ]} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="admin-list-empty"><Package size={24} aria-hidden />
          <strong>Nothing matches</strong>
          <Link href={path} className="btn-outline mt-2">Clear filters</Link>
        </div>
      )}
      <AdminListPagination path={path} filters={filters} page={page} pageSize={pageSize} total={sorted.length} />
    </section>
  );
}
