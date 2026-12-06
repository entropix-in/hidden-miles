import { AdminPageHeader } from "@/components/admin/admin-ui";
import { AdminDiscountForm } from "@/components/admin/admin-discount-form";
import { loadAdminDepartures, loadAdminTours } from "@/lib/content";
import { discountDepartureOptions, discountPackageOptions } from "../package-options";

export default async function NewDiscountPage() {
  const [tours, departures] = await Promise.all([loadAdminTours(), loadAdminDepartures()]);
  return (
    <div>
      <AdminPageHeader title="New discount" />
      <AdminDiscountForm packages={discountPackageOptions(tours.data)}
        departures={discountDepartureOptions(tours.data, departures.data)} />
    </div>
  );
}
