import { AdminSortHeader, AdminMobileSort } from "@/components/admin/admin-table-sort";
import { tableSort } from "@/lib/table-sort";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Download, Inbox, Pause, Play } from "lucide-react";
import { setDeparturePausedAction } from "@/app/admin/actions";
import { AdminChecklistButton } from "@/components/admin/admin-checklist-button";
import { site } from "@/data/site";
import { AdminDepartureEditor } from "@/components/admin/admin-departure-editor";
import { AdminDeparturePackage, departurePackage } from "@/components/admin/admin-departure-package";
import { AdminListPagination, adminPageNumber } from "@/components/admin/admin-list-pagination";
import { AdminNotice, DatabaseSetupNotice } from "@/components/admin/admin-ui";
import { guestLabel } from "@/lib/guests";
import { loadAdminBookings, loadAdminDepartures, loadAdminTours } from "@/lib/content";
import { bookingStatusLabels } from "@/lib/booking-status";
import { calendarToday, dateLabel, shiftDay } from "@/lib/departure-dates";
import { formatINR } from "@/lib/utils";

export default async function AdminDepartureDetailPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, search, tours, departures] = await Promise.all([params, searchParams, loadAdminTours(), loadAdminDepartures()]);
  if (!tours.status.configured) return <DatabaseSetupNotice configured={false} error={tours.status.error} />;

  const departure = departures.data.find((item) => item._id === id);
  if (!departure) return (
    <div className="admin-departure-workspace">
      <Link className="admin-data-link" href="/admin/departures"><ArrowLeft size={16} aria-hidden /> Departures</Link>
      <h1 className="admin-page-title">Departure not found</h1>
      {departures.status.error && <AdminNotice error={departures.status.error} />}
    </div>
  );

  const source = tours.data.find((item) => item.slug === departure.tourSlug);
  const tour = source && departurePackage(source);
  const bookingsResult = await loadAdminBookings(departure.tourSlug);
  const bookings = bookingsResult.data.filter((item) => item.departureId === id);
  const sorting = tableSort({ path: `/admin/departures/${id}`, params: search, columns: {
    traveller: { label: "Traveller", value: (booking: typeof bookings[number]) => booking.name },
    guests: { label: "Guests", value: (booking) => booking.travellers },
    amount: { label: "Amount", value: (booking) => booking.amount },
    status: { label: "Status", value: (booking) => bookingStatusLabels[booking.status] },
  } });
  const requestsPageSize = 10;
  const requestsPage = adminPageNumber(
    search.page,
    Math.max(1, Math.ceil(bookings.length / requestsPageSize)),
  );
  const visibleBookings = sorting.sort(bookings).slice(
    (requestsPage - 1) * requestsPageSize,
    requestsPage * requestsPageSize,
  );
  const pending = bookings.filter((item) => item.status === "pending").length;
  const title = dateLabel(departure.startDate);
  const today = calendarToday();
  const isPast = departure.startDate < today;
  const url = `/admin/departures/${id}`;
  const datesUrl = `/admin/departures?tour=${encodeURIComponent(departure.tourSlug)}${isPast ? "&when=past" : ""}`;
  const confirmed = bookings.filter((item) => item.status === "confirmed");
  const checklist = {
    tourTitle: source?.title ?? departure.tourSlug,
    destination: source?.destinationName ?? "",
    dateRange: source?.nights
      ? `${dateLabel(departure.startDate)} – ${dateLabel(shiftDay(departure.startDate, source.nights))}`
      : dateLabel(departure.startDate),
    duration: source ? `${source.nights}N / ${source.days}D` : "",
    departureNote: departure.note,
    generatedOn: "",
    officePhone: site.phone,
    officeEmail: site.email,
    bookings: confirmed.map((item) => ({
      id: item._id, name: item.name, phone: item.phone, email: item.email, travellers: item.travellers, children: item.children,
      city: item.city, originCity: item.originCity, originState: item.originState,
      addons: item.addons, notes: item.notes,
    })),
  };
  const requestsUrl = `/admin/bookings?tour=${encodeURIComponent(departure.tourSlug)}&departure=${id}`;

  return (
    <div className="admin-departure-workspace admin-departure-detail">
      <nav aria-label="Breadcrumb">
        <Link href={datesUrl} className="admin-data-link"><ArrowLeft size={16} aria-hidden /> Back to departures</Link>
      </nav>
      <header className="admin-workspace-header">
        <div>
          <h1 className="admin-page-title">{title}</h1>
          <p className="admin-departure-meta mt-1">{isPast ? "Past departure" : departure.availability === "closed"
              ? `Bookings closed on ${dateLabel(departure.bookingClosesOn)}`
              : departure.bookable ? "Open for booking" : departure.availabilityLabel}
            {!isPast && departure.availability !== "closed" && departure.bookingClosesOn !== departure.startDate
              ? ` · Online booking closes ${dateLabel(departure.bookingClosesOn)}` : ""}</p>
        </div>
        <div className="flex flex-wrap gap-2">
        {!isPast && (
          <form action={setDeparturePausedAction}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="returnTo" value={url} />
            {!departure.bookingPaused && <input type="hidden" name="paused" value="on" />}
            <button type="submit" className="btn-outline">
              {departure.bookingPaused ? <><Play size={16} aria-hidden /> Resume bookings</> : <><Pause size={16} aria-hidden /> Pause bookings</>}
            </button>
          </form>
        )}
        <AdminDepartureEditor key={String(search.flash ?? "")} packages={tour ? [tour] : []}
          selected={tour} departure={departure} minDate={today} returnTo={url} triggerLabel="Edit departure"
          unavailable={departures.data.filter((item) => item.tourSlug === departure.tourSlug)} />
        </div>
      </header>

      {(departures.status.error || bookingsResult.status.error) && <AdminNotice error={departures.status.error ?? bookingsResult.status.error} />}

      <section className="admin-data-panel admin-departure-summary" aria-label="Departure summary">
        <div>
          {tour ? <AdminDeparturePackage tour={tour} details /> : <p>{departure.tourSlug}</p>}
        </div>
        <dl>
          <div><dt>Price per person</dt><dd>{formatINR(departure.price)}</dd></div>
          <div><dt>Seats booked</dt><dd>{departure.booked} / {departure.capacity}</dd></div>
          <div><dt>Seats left</dt><dd>{departure.seatsLeft}</dd></div>
        </dl>
        {departure.note && <p className="admin-departure-note"><span>Departure note</span>{departure.note}</p>}
      </section>

      <section className="admin-data-panel" aria-labelledby="departure-requests-title">
        <header className="admin-data-header admin-departure-list-header">
          <div>
            <h2 id="departure-requests-title">Booking requests <span className="admin-count">{bookings.length}</span></h2>
            {!!pending && <p className="admin-departure-meta mt-1">{pending} pending</p>}
          </div>
          {!!bookings.length && <div className="flex flex-wrap gap-2">
            {!!confirmed.length && <AdminChecklistButton data={checklist} fileName={`${departure.tourSlug}-${departure.startDate}-checklist.pdf`} />}
            <a className="btn-outline" href={`/admin/departures/${id}/export`} download><Download size={15} aria-hidden /> Export CSV</a>
            <Link className="btn-outline" href={requestsUrl}>Manage requests <ArrowRight size={15} aria-hidden /></Link>
          </div>}
        </header>
        {bookings.length > 0 && <AdminMobileSort sorting={sorting} />}
        {bookings.length ? (
          <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="Requests for this departure">
            <table role="table" className="admin-data-table admin-departure-bookings">
              <thead role="rowgroup"><tr role="row">
                <AdminSortHeader sorting={sorting} column="traveller" />
                <AdminSortHeader sorting={sorting} column="guests" />
                <AdminSortHeader sorting={sorting} column="amount" />
                <AdminSortHeader sorting={sorting} column="status" />
              </tr></thead>
              <tbody role="rowgroup">
                {visibleBookings.map((booking) => (
                  <tr key={booking._id} role="row">
                    <td role="cell" className="admin-departure-guest"><span>{booking.name}</span>
                      <p><a className="admin-data-link" href={`mailto:${booking.email}`}>{booking.email}</a></p>
                      {(booking.originCity || booking.originState) && (
                        <p>{[booking.originCity, booking.originState].filter(Boolean).join(", ")}</p>
                      )}</td>
                    <td role="cell" data-mobile-label="Guests">{guestLabel(booking.travellers, booking.children)}</td>
                    <td role="cell" data-mobile-label="Amount">{booking.amount ? formatINR(booking.amount) : "On request"}</td>
                    <td role="cell"><span className="admin-departure-status" data-status={booking.status}>{bookingStatusLabels[booking.status]}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="admin-list-empty"><Inbox size={22} aria-hidden /><span>No booking requests for this departure yet.</span></div>
        )}
        <AdminListPagination
          path={url}
          filters={new URLSearchParams(sorting.current ? { sort: sorting.current } : {})}
          page={requestsPage}
          pageSize={requestsPageSize}
          total={bookings.length}
        />
      </section>

    </div>
  );
}
