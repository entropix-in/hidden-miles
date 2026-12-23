import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Inbox, Pause, Pencil, Play } from "lucide-react";
import { deleteDiscountAction, toggleDiscountAction } from "@/app/admin/actions";
import { AdminDeleteButton } from "@/components/admin/admin-delete-button";
import { AdminCopyButton } from "@/components/admin/admin-copy-button";
import { AdminListPagination, adminPageNumber } from "@/components/admin/admin-list-pagination";
import { AdminMobileSort, AdminSortHeader } from "@/components/admin/admin-table-sort";
import { bookingStatusLabels } from "@/lib/booking-status";
import { loadAdminBookings, loadAdminDepartures, loadAdminDiscount, loadAdminTours } from "@/lib/content";
import { calendarToday, dateLabel } from "@/lib/departure-dates";
import { tableSort } from "@/lib/table-sort";
import type { TourBooking } from "@/lib/types";
import { formatINR } from "@/lib/utils";
import { discountState, discountValidity, discountValueLabel } from "../summary";

const pageSize = 10;

export default async function AdminDiscountPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, search] = await Promise.all([params, searchParams]);
  const [discount, tours, departures, bookingsResult] = await Promise.all([
    loadAdminDiscount(id), loadAdminTours(), loadAdminDepartures(), loadAdminBookings(),
  ]);
  if (!discount) notFound();

  const url = `/admin/discounts/${discount._id}`;
  const state = discountState(discount, calendarToday());
  const packages = tours.data.filter((tour) => discount.tourIds.includes(tour._id));
  const dates = departures.data.filter((departure) => discount.departureIds.includes(departure._id));
  const titles = new Map(tours.data.map((tour) => [tour.slug, tour.title]));
  const bookings = bookingsResult.data.filter((booking) => booking.discountId === discount._id);
  const saved = bookings.filter((booking) => booking.status !== "cancelled")
    .reduce((sum, booking) => sum + booking.discountAmount, 0);

  const sorting = tableSort({ path: url, params: search, columns: {
    traveller: { label: "Traveller", value: (booking: TourBooking) => booking.name },
    package: { label: "Package", value: (booking) => booking.tourTitle || booking.tourSlug },
    date: { label: "Travel date", value: (booking) => booking.startDate ?? "" },
    amount: { label: "Amount", value: (booking) => booking.amount },
    saved: { label: "Saved", value: (booking) => booking.discountAmount },
    status: { label: "Status", value: (booking) => bookingStatusLabels[booking.status] },
  } });
  const page = adminPageNumber(search.page, Math.max(1, Math.ceil(bookings.length / pageSize)));

  const details: [string, ReactNode][] = [
    ["Code", discount.code ? <span key="code" className="inline-flex items-center gap-1 font-mono">
      {discount.code}<AdminCopyButton value={discount.code} label={`Copy code ${discount.code}`} />
    </span> : "Automatic, no code needed"],
    ["Saving", discountValueLabel(discount)],
    ["Valid", discountValidity(discount)],
    ["Minimum travellers", String(discount.minTravellers)],
    ["Used", discount.usageLimit ? `${discount.used} of ${discount.usageLimit}` : `${discount.used}, no limit`],
    ["Total saved by travellers", formatINR(saved)],
  ];

  return (
    <div className="admin-departure-workspace admin-departure-detail">
      <nav aria-label="Breadcrumb"><Link href="/admin/discounts" className="admin-data-link"><ArrowLeft size={16} aria-hidden /> Back to discounts</Link></nav>
      <header className="admin-workspace-header">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="admin-page-title">{discount.name}</h1>
          <span className={`rounded-full px-2.5 py-1 text-sm font-medium ${state.tone}`}>{state.label}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <form action={toggleDiscountAction}>
            <input type="hidden" name="id" value={discount._id} />
            <input type="hidden" name="active" value={String(!discount.active)} />
            <button type="submit" className="btn-outline">
              {discount.active ? <Pause size={15} aria-hidden /> : <Play size={15} aria-hidden />}
              {discount.active ? "Pause" : "Resume"}
            </button>
          </form>
          <Link href={`${url}/edit`} className="btn-primary"><Pencil size={15} aria-hidden /> Edit</Link>
        </div>
      </header>

      <section className="admin-data-panel admin-booking-detail-panel" aria-labelledby="discount-details">
        <h2 id="discount-details">Details</h2>
        <dl className="admin-booking-contact sm:grid-cols-2 lg:grid-cols-3">
          {details.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
      </section>

      <section className="admin-data-panel admin-booking-detail-panel" aria-labelledby="discount-applies">
        <h2 id="discount-applies">Applies to</h2>
        {discount.scope === "all" ? <p>All packages</p> : packages.length ? (
          <ul className="flex flex-wrap gap-x-4 gap-y-1">
            {packages.map((tour) => <li key={tour._id}><Link className="admin-data-link" href={`/admin/tours/${tour._id}`}>{tour.title}</Link></li>)}
          </ul>
        ) : <p className="admin-editor-help">No packages</p>}
        {discount.departureIds.length ? (
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
            {dates.map((departure) => <li key={departure._id}><Link className="admin-data-link" href={`/admin/departures/${departure._id}`}>
              {dateLabel(departure.startDate)}, {titles.get(departure.tourSlug) ?? departure.tourSlug}
            </Link></li>)}
          </ul>
        ) : <p className="admin-departure-meta mt-2">Every departure date</p>}
      </section>

      <section className="admin-data-panel" aria-labelledby="discount-bookings">
        <header className="admin-data-header">
          <h2 id="discount-bookings">Bookings using this discount <span className="admin-count">{bookings.length}</span></h2>
        </header>
        {bookings.length ? <>
          <AdminMobileSort sorting={sorting} />
          <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="Bookings using this discount">
            <table role="table" className="admin-data-table admin-catalog-table">
              <thead role="rowgroup"><tr role="row">
                {sorting.options.map(({ name }) => <AdminSortHeader key={name} sorting={sorting} column={name} />)}
              </tr></thead>
              <tbody role="rowgroup">
                {sorting.sort(bookings).slice((page - 1) * pageSize, page * pageSize).map((booking) => (
                  <tr role="row" key={booking._id} className="admin-clickable-row">
                    <td role="cell" className="admin-tour-cell">
                      <Link className="admin-departure-package-title admin-row-link hover:underline" href={`/admin/bookings/${booking._id}`}>{booking.name}</Link>
                      <p>{booking.email}</p>
                    </td>
                    <td role="cell" data-mobile-label="Package">{booking.tourTitle || booking.tourSlug}</td>
                    <td role="cell" data-mobile-label="Travel date" className="whitespace-nowrap">{booking.startDate ? dateLabel(booking.startDate) : "Flexible"}</td>
                    <td role="cell" data-mobile-label="Amount" className="whitespace-nowrap">{booking.amount ? formatINR(booking.amount) : "On request"}</td>
                    <td role="cell" data-mobile-label="Saved" className="whitespace-nowrap">{formatINR(booking.discountAmount)}</td>
                    <td role="cell" data-mobile-label="Status"><span className="admin-departure-status" data-status={booking.status}>{bookingStatusLabels[booking.status]}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </> : <div className="admin-list-empty"><Inbox size={22} aria-hidden /><span>No bookings have used this discount yet.</span></div>}
        <AdminListPagination path={url} filters={new URLSearchParams(sorting.current ? { sort: sorting.current } : {})}
          page={page} pageSize={pageSize} total={bookings.length} />
      </section>

      <footer className="flex justify-end">
        <AdminDeleteButton action={deleteDiscountAction} id={discount._id} label="Delete discount"
          confirmText={`Delete "${discount.name}"? Past bookings keep the saving they got.`} />
      </footer>
    </div>
  );
}
