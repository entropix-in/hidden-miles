import { notFound } from "next/navigation";
import { AdminPageHeader } from "@/components/admin/admin-ui";
import { AdminLibraryHotelForm } from "@/components/admin/admin-library-hotel-form";
import { loadLibraryHotels } from "@/lib/hotel-library";

export const dynamic = "force-dynamic";

export default async function EditLibraryHotelPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (id === "new") {
    return (
      <div className="max-w-4xl">
        <AdminPageHeader title="Add hotel" />
        <AdminLibraryHotelForm />
      </div>
    );
  }
  const hotel = (await loadLibraryHotels()).find((item) => String(item.id) === id);
  if (!hotel) notFound();
  return (
    <div className="max-w-4xl">
      <AdminPageHeader title={hotel.name} />
      <AdminLibraryHotelForm key={hotel.id} hotel={hotel} usedBy={hotel.usedBy} />
    </div>
  );
}
