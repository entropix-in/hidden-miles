import { hasAdminSession } from "@/lib/admin-auth";
import { bookingStatusLabels } from "@/lib/booking-status";
import { loadAdminBookings, loadAdminDepartures } from "@/lib/content";

/** Spreadsheet-safe CSV cell: quoted, and formula-looking values neutralised. */
function cell(value: unknown) {
  let text = value === undefined || value === null ? "" : String(value);
  if (/^[=@\t\r]/.test(text) || /^[+-](?![\d\s()-]+$)/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

/** Lead traveller and order details for every booking on one departure, as CSV. */
export async function GET(_request: Request, ctx: RouteContext<"/admin/departures/[id]/export">) {
  if (!(await hasAdminSession())) return new Response("Sign in to export bookings.", { status: 401 });

  const { id } = await ctx.params;
  const departures = await loadAdminDepartures();
  const departure = departures.data.find((item) => item._id === id);
  if (!departure) return new Response("Departure not found.", { status: 404 });

  const bookings = (await loadAdminBookings(departure.tourSlug)).data
    .filter((item) => item.departureId === id && item.status !== "cancelled");

  const header = ["Booking ID", "Status", "Lead traveller", "WhatsApp no.", "Email", "Travellers", "Adults", "Children", "Departure city",
    "Origin city", "Origin state", "Add-ons", "Discount", "Discount amount", "Amount", "Paid now", "Payment ID",
    "Payment method", "Notes", "Booked on"];
  const rows = bookings.map((booking) => [
    booking._id,
    bookingStatusLabels[booking.status],
    booking.name,
    booking.phone,
    booking.email,
    booking.travellers,
    booking.children === undefined ? "" : booking.travellers - booking.children,
    booking.children ?? "",
    booking.city ?? "",
    booking.originCity ?? "",
    booking.originState ?? "",
    (booking.addons ?? []).map((addon) => `${addon.title} × ${addon.quantity}`).join("; "),
    booking.discountCode ? `${booking.discountName ?? ""} (${booking.discountCode})` : booking.discountName ?? "",
    booking.discountAmount || "",
    booking.amount,
    booking.paidAmount || "",
    booking.paymentId ?? "",
    booking.paymentMethod ?? "",
    booking.notes ?? "",
    new Date(booking.createdAt).toISOString().slice(0, 10),
  ]);
  const total = bookings.reduce((sum, booking) => sum + booking.travellers, 0);
  const csv = [header, ...rows, [], ["Total travellers", total]]
    .map((row) => row.map(cell).join(",")).join("\r\n");

  const filename = `${departure.tourSlug}-${departure.startDate}-travellers.csv`;
  return new Response(`﻿${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
