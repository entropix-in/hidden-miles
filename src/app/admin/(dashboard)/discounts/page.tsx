import { Pause, Pencil, Play, Trash2 } from "lucide-react";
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
import { formatINR } from "@/lib/utils";

const dateFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const formatDate = (value: string) => dateFormat.format(new Date(`${value}T00:00:00Z`));

function discountState(discount: AdminDiscount, today: string) {
  if (!discount.active) return { label: "Paused", tone: "bg-sand-200 text-(--studio-secondary)" };
  if (discount.endsOn && discount.endsOn < today) return { label: "Expired", tone: "bg-red-50 text-red-700" };
  if (discount.usageLimit && discount.used >= discount.usageLimit) return { label: "Used up", tone: "bg-red-50 text-red-700" };
  if (discount.startsOn && discount.startsOn > today) return { label: "Scheduled", tone: "bg-gold-100 text-gold-700" };
  return { label: "Live", tone: "bg-(--studio-pine-wash) text-(--studio-pine)" };
}

function valueLabel(discount: AdminDiscount) {
  if (discount.kind === "fixed") return `${formatINR(discount.value)} off`;
  return `${discount.value}% off${discount.maxAmount ? ` · up to ${formatINR(discount.maxAmount)}` : ""}`;
}

export default async function AdminDiscountsPage() {
  const [result, tours] = await Promise.all([loadAdminDiscounts(), loadAdminTours()]);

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

  return (
    <div>
      <AdminPageHeader title="Discounts" actionHref="/admin/discounts/new" actionLabel="New discount" />

      {result.status.error ? <AdminNotice error={result.status.error} /> : null}

      {result.data.length ? (
        <div className="space-y-3">
          {result.data.map((discount) => {
            const state = discountState(discount, today);
            const titles = discount.tourIds.map((id) => tourTitle.get(id)).filter(Boolean);
            const packages = discount.scope === "all" ? "All packages"
              : titles.length <= 2 ? titles.join(", ") || "No packages"
                : `${titles.slice(0, 2).join(", ")} +${titles.length - 2} more`;
            const window = discount.startsOn || discount.endsOn
              ? `${discount.startsOn ? formatDate(discount.startsOn) : "Now"} – ${discount.endsOn ? formatDate(discount.endsOn) : "no end"}`
              : "No end date";

            return (
              <article key={discount._id} className="flex flex-col gap-3 rounded-xl border border-stone-200 bg-white p-4 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2.5 py-1 text-sm font-medium ${state.tone}`}>{state.label}</span>
                    <span className="rounded-full bg-sand-200 px-2.5 py-1 font-mono text-sm font-medium text-(--studio-secondary)">
                      {discount.code ?? "Automatic"}
                    </span>
                    <span className="text-sm font-medium text-stone-500">{valueLabel(discount)}</span>
                  </div>
                  <h2 className="mt-1 text-base font-medium text-(--studio-text)">{discount.name}</h2>
                  <p className="mt-1 text-sm font-medium text-stone-500">
                    {packages}{discount.departureIds.length ? ` · ${discount.departureIds.length} departure ${discount.departureIds.length === 1 ? "date" : "dates"}` : ""} · {window}
                    {discount.minTravellers > 1 ? ` · ${discount.minTravellers}+ travellers` : ""}
                    {" · "}Used {discount.used}{discount.usageLimit ? ` of ${discount.usageLimit}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  <AdminRowMenu label={`Actions for ${discount.name}`} items={[
                    { label: "Edit", icon: <Pencil size={15} aria-hidden />, href: `/admin/discounts/${discount._id}` },
                    { label: discount.active ? "Pause" : "Resume", icon: discount.active ? <Pause size={15} aria-hidden /> : <Play size={15} aria-hidden />, action: toggleDiscountAction,
                      fields: { id: discount._id, active: String(!discount.active) } },
                    { label: "Delete", icon: <Trash2 size={15} aria-hidden />, action: deleteDiscountAction, fields: { id: discount._id },
                      confirm: { title: `Delete ${discount.name}?`, description: `Delete "${discount.name}"? Past bookings keep the saving they got.` } },
                  ]} />
                </div>
              </article>
            );
          })}
        </div>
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
