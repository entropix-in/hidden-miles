import Link from "next/link";
import { Pause, Pencil, Play, Trash2 } from "lucide-react";
import { AdminCopyButton } from "@/components/admin/admin-copy-button";
import { AdminListPagination, adminPageNumber } from "@/components/admin/admin-list-pagination";
import { AdminMobileSort, AdminSortHeader } from "@/components/admin/admin-table-sort";
import { tableSort } from "@/lib/table-sort";
import { discountState, discountValidity, discountValueLabel } from "./summary";
import {
  AdminEmptyState,
  AdminNotice,
  AdminPageHeader,
  DatabaseSetupNotice,
} from "@/components/admin/admin-ui";
import { AdminRowMenu } from "@/components/admin/admin-row-menu";
import { deleteDiscountAction, toggleDiscountAction } from "@/app/admin/actions";
import { loadAdminDiscounts, loadAdminTours } from "@/lib/content";
import type { AdminDiscount } from "@/lib/types";

const pageSize = 15;

export default async function AdminDiscountsPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [result, tours, params] = await Promise.all([loadAdminDiscounts(), loadAdminTours(), searchParams]);

  if (!result.status.configured) {
    return (
      <div>
        <AdminPageHeader title="Discounts" />
        <DatabaseSetupNotice configured={result.status.configured} error={result.status.error} />
      </div>
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const tourTitle = new Map(tours.data.map((tour) => [tour._id, tour.title]));

  const sorting = tableSort({ path: "/admin/discounts", params, columns: {
    discount: { label: "Discount", value: (discount: AdminDiscount) => discount.name },
    value: { label: "Saving", value: (discount) => discount.value },
    packages: { label: "Applies to", value: (discount) => discount.scope === "all" ? Number.MAX_SAFE_INTEGER : discount.tourIds.length },
    validity: { label: "Validity", value: (discount) => discount.endsOn ?? "9999-12-31" },
    used: { label: "Used", value: (discount) => discount.used },
    status: { label: "Status", value: (discount) => discountState(discount, today).label },
  } });
  const sorted = sorting.sort(result.data);
  const page = adminPageNumber(params.page, Math.max(1, Math.ceil(sorted.length / pageSize)));

  return (
    <div className="admin-departure-workspace">
      <AdminPageHeader title="Discounts" actionHref="/admin/discounts/new" actionLabel="New discount" />

      {result.status.error ? <AdminNotice error={result.status.error} /> : null}

      {result.data.length ? (
        <section className="admin-data-panel" aria-labelledby="discount-list-title">
          <header className="admin-data-header">
            <h2 id="discount-list-title">Discounts <span className="admin-count">{sorted.length}</span></h2>
          </header>
          <AdminMobileSort sorting={sorting} />
          <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="Discounts table">
            <table role="table" className="admin-data-table admin-catalog-table">
              <thead role="rowgroup"><tr role="row">
                <AdminSortHeader sorting={sorting} column="discount" />
                <AdminSortHeader sorting={sorting} column="value" />
                <AdminSortHeader sorting={sorting} column="packages" />
                <AdminSortHeader sorting={sorting} column="validity" />
                <AdminSortHeader sorting={sorting} column="used" />
                <AdminSortHeader sorting={sorting} column="status" />
                <th role="columnheader" scope="col" className="admin-table-actions">Actions</th>
              </tr></thead>
              <tbody role="rowgroup">
                {sorted.slice((page - 1) * pageSize, page * pageSize).map((discount) => {
                  const state = discountState(discount, today);
                  const titles = discount.tourIds.map((id) => tourTitle.get(id)).filter(Boolean);
                  const packages = discount.scope === "all" ? "All packages"
                    : titles.length <= 2 ? titles.join(", ") || "No packages"
                      : `${titles.slice(0, 2).join(", ")} +${titles.length - 2} more`;
                  const dates = discount.departureIds.length;

                  return (
                    <tr role="row" key={discount._id} className="admin-clickable-row">
                      <td role="cell" className="admin-tour-cell">
                        <Link href={`/admin/discounts/${discount._id}`} className="admin-departure-package-title admin-row-link hover:underline">{discount.name}</Link>
                        <p className="flex items-center gap-1 font-mono">
                          {discount.code ?? "Automatic"}
                          {discount.code && <AdminCopyButton value={discount.code} label={`Copy code ${discount.code}`} />}
                        </p>
                      </td>
                      <td role="cell" data-mobile-label="Saving">
                        {discountValueLabel(discount)}
                        {discount.minTravellers > 1 && <p>{discount.minTravellers}+ travellers</p>}
                      </td>
                      <td role="cell" data-mobile-label="Applies to">
                        <span className="block max-w-xs">{packages}</span>
                        {!!dates && <p>{dates} departure {dates === 1 ? "date" : "dates"}</p>}
                      </td>
                      <td role="cell" data-mobile-label="Validity" className="whitespace-nowrap">{discountValidity(discount)}</td>
                      <td role="cell" data-mobile-label="Used" className="whitespace-nowrap">{discount.used}{discount.usageLimit ? ` of ${discount.usageLimit}` : ""}</td>
                      <td role="cell" data-mobile-label="Status">
                        <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-sm font-medium ${state.tone}`}>{state.label}</span>
                      </td>
                      <td role="cell" className="admin-tour-actions">
                        <div className="admin-table-actions">
                          <AdminRowMenu label={`Actions for ${discount.name}`} items={[
                            { label: "Edit", icon: <Pencil size={15} aria-hidden />, href: `/admin/discounts/${discount._id}/edit` },
                            { label: discount.active ? "Pause" : "Resume", icon: discount.active ? <Pause size={15} aria-hidden /> : <Play size={15} aria-hidden />,
                              action: toggleDiscountAction, fields: { id: discount._id, active: String(!discount.active) } },
                            { label: "Delete", icon: <Trash2 size={15} aria-hidden />, action: deleteDiscountAction, fields: { id: discount._id },
                              confirm: { title: `Delete ${discount.name}?`, description: `Delete "${discount.name}"? Past bookings keep the saving they got.` } },
                          ]} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <AdminListPagination path="/admin/discounts" filters={new URLSearchParams(sorting.current ? { sort: sorting.current } : {})}
            page={page} pageSize={pageSize} total={sorted.length} />
        </section>
      ) : (
        <AdminEmptyState
          title="No discounts yet"
          description="Create a promo code or an automatic offer for one, some or all packages."
          actionHref="/admin/discounts/new"
          actionLabel="Create discount"
        />
      )}
    </div>
  );
}
