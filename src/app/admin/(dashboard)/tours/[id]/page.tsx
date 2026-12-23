import { AdminSortHeader, AdminMobileSort } from "@/components/admin/admin-table-sort";
import { tableSort } from "@/lib/table-sort";
import Image from "next/image";
import Link from "next/link";
import { ArchiveRestore, ArrowLeft, ArrowRight, ExternalLink, Inbox, Package, Pencil } from "lucide-react";
import { AdminTourSchedule } from "@/components/admin/admin-tour-schedule";
import { AdminTripCalendar } from "@/components/admin/admin-trip-calendar";
import { AdminDepartureEditor } from "@/components/admin/admin-departure-editor";
import { departurePackage } from "@/components/admin/admin-departure-package";
import { AdminListPagination, adminPageNumber } from "@/components/admin/admin-list-pagination";
import { AdminNotice, DatabaseSetupNotice } from "@/components/admin/admin-ui";
import { guestLabel } from "@/lib/guests";
import { loadAdminBookings, loadAdminDepartures, loadAdminTour } from "@/lib/content";
import { bookingStatusLabels } from "@/lib/booking-status";
import { calendarToday, dateLabel } from "@/lib/departure-dates";
import { formatINR, imageUrl } from "@/lib/utils";
import { AdminTourDuplicateButton } from "@/components/admin/admin-tour-duplicate";
import { AdminTourStatusBadge, AdminTourStatusControls } from "@/components/admin/admin-tour-status";
import { restoreTourAction } from "@/app/admin/actions";
import { isPrivateTour, leadDays, resolveTiers, tierLabels, tierKeys, isTierKey } from "@/lib/tour-tiers";

const requestsPageSize = 10;

export default async function AdminTourDetailPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, search] = await Promise.all([params, searchParams]);
  const tour = await loadAdminTour(id);

  if (!tour) return (
    <div className="admin-departure-workspace">
      <Link className="admin-data-link" href="/admin/tours"><ArrowLeft size={16} aria-hidden /> Tour packages</Link>
      <h1 className="admin-page-title">Package not found</h1>
    </div>
  );

  const [departuresResult, bookingsResult] = await Promise.all([loadAdminDepartures(), loadAdminBookings(tour.slug)]);
  if (!departuresResult.status.configured) return <DatabaseSetupNotice configured={false} error={departuresResult.status.error} />;

  const today = calendarToday();
  const departures = departuresResult.data.filter((item) => item.tourSlug === tour.slug)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  const upcoming = departures.filter((item) => item.startDate >= today);
  const next = upcoming.find((item) => item.seatsLeft > 0);
  const seatsOpen = upcoming.reduce((sum, item) => sum + item.seatsLeft, 0);
  const departureDate = new Map(departures.map((item) => [item._id, item.startDate]));

  const bookings = [...bookingsResult.data].sort((a, b) => b.createdAt - a.createdAt);
  const pending = bookings.filter((item) => item.status === "pending").length;
  const confirmed = bookings.filter((item) => item.status === "confirmed");
  const revenue = confirmed.reduce((sum, item) => sum + item.amount, 0);
  const page = adminPageNumber(search.page, Math.max(1, Math.ceil(bookings.length / requestsPageSize)));
  const travelDate = (booking: typeof bookings[number]) =>
    booking.startDate ?? (booking.departureId && departureDate.get(booking.departureId)) ?? "";
  const sorting = tableSort({ path: `/admin/tours/${id}`, params: search, columns: {
    traveller: { label: "Traveller", value: (booking: typeof bookings[number]) => booking.name },
    date: { label: isPrivateTour(tour) ? "Travel date" : "Departure", value: travelDate },
    category: { label: "Category", value: (booking) => tierLabels[isTierKey(booking.tier) ? booking.tier : "standard"] },
    guests: { label: "Guests", value: (booking) => booking.travellers },
    amount: { label: "Amount", value: (booking) => booking.amount },
    status: { label: "Status", value: (booking) => bookingStatusLabels[booking.status] },
  } });
  const visible = sorting.sort(bookings).slice((page - 1) * requestsPageSize, page * requestsPageSize);

  const url = `/admin/tours/${id}`;
  const pkg = departurePackage(tour);
  const requestsUrl = `/admin/bookings?tour=${encodeURIComponent(tour.slug)}`;
  const status = departuresResult.status.error ?? bookingsResult.status.error;

  // Private tours run on any day in Standard / Deluxe / Premium, so they show categories and trips, not departures.
  const isPrivate = isPrivateTour(tour);
  const tiers = resolveTiers(tour);
  const fromPrice = Math.min(...tiers.map((tier) => tier.price));
  const trips = bookings.filter((item) => item.startDate && item.startDate >= today && item.status !== "cancelled")
    .sort((a, b) => a.startDate!.localeCompare(b.startDate!));
  const notice = leadDays(tour);
  const deleted = Boolean(tour.deletedAt);

  return (
    <div className="admin-departure-workspace admin-departure-detail">
      <nav aria-label="Breadcrumb">
        <Link href="/admin/tours" className="admin-data-link"><ArrowLeft size={16} aria-hidden /> Back to packages</Link>
      </nav>
      <header className="admin-workspace-header">
        <div>
          <h1 className="admin-page-title">{tour.title}</h1>
          <p className="admin-departure-meta mt-1">
            {tour.destinationName} · {tour.nights} nights / {tour.days} days
          </p>
        </div>
        {deleted ? (
          <form action={restoreTourAction} className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="id" value={tour._id} />
            <button type="submit" className="btn-outline"><ArchiveRestore className="h-3.5 w-3.5" aria-hidden /> Restore package</button>
          </form>
        ) : <div className="flex flex-wrap items-center gap-2">
          {tour.status === "published" && <Link href={`/tours/${tour.slug}`} target="_blank" className="btn-outline admin-icon-button"
            aria-label={`View ${tour.title} on the website`}><ExternalLink className="h-3.5 w-3.5" /></Link>}
          <Link href={`${url}/edit`} className="btn-outline"><Pencil className="h-3.5 w-3.5" /> Edit package</Link>
          <AdminTourDuplicateButton id={tour._id} title={tour.title} />
          <AdminTourStatusControls id={tour._id} status={tour.status} returnTo={url} />
        </div>}
      </header>

      {status && <AdminNotice error={status} />}
      {deleted && <div className="admin-tour-draft-banner" role="status"><p>
        <strong>This package was deleted.</strong> It is kept read-only because travellers have booked it. Restore it to make changes.
      </p></div>}

      <section className="admin-data-panel admin-tour-hero" aria-label="Package overview">
        <span className="admin-tour-hero-image">
          {tour.image ? <Image src={imageUrl(tour.image, 640)} alt="" fill sizes="(min-width: 768px) 280px, 100vw" className="object-cover" />
            : <Package size={24} aria-hidden />}
        </span>
        <div className="admin-tour-hero-body">
          <div className="flex flex-wrap items-center gap-2">
            {deleted ? <span className="admin-tour-status" data-status="archived">Deleted</span> : <AdminTourStatusBadge status={tour.status} />}
            <span className="admin-tour-chip" data-tone={isPrivate ? "pine" : undefined}>{isPrivate ? "Private tour" : "Group tour"}</span>
            <span className="admin-tour-chip">{tour.region}</span>
            {tour.featured && <span className="admin-tour-chip" data-tone="pine">Featured</span>}
            <span className="admin-tour-chip">{tour.nights}N / {tour.days}D</span>
          </div>
          {tour.summary && <p className="admin-tour-summary">{tour.summary}</p>}
          <p className="admin-tour-price">{isPrivate && tiers.length > 1 ? "From " : null}<strong>{formatINR(isPrivate ? fromPrice : tour.price)}</strong> per person</p>
        </div>
      </section>

      <dl className="admin-tour-stats">
        {isPrivate ? <>
          <div><dt>Next trip</dt><dd>{trips[0] ? dateLabel(trips[0].startDate!) : "—"}</dd>
            <p>{trips[0] ? `${trips[0].name}, ${guestLabel(trips[0].travellers, trips[0].children, "guest")}` : "Nothing booked"}</p></div>
          <div><dt>Upcoming trips</dt><dd>{trips.length}</dd>
            <p>{notice ? `Book ${notice} ${notice === 1 ? "day" : "days"} ahead` : "Bookable any day"}</p></div>
        </> : <>
        <div><dt>Next departure</dt><dd>{next ? dateLabel(next.startDate) : "—"}</dd>
          <p>{next ? `${next.seatsLeft} seats left` : "Nothing scheduled"}</p></div>
        <div><dt>Open seats</dt><dd>{seatsOpen}</dd>
          <p>across {upcoming.length} upcoming {upcoming.length === 1 ? "date" : "dates"}</p></div>
        </>}
        <div><dt>Requests</dt><dd>{bookings.length}</dd>
          <p data-tone={pending ? "gold" : undefined}>{pending ? `${pending} awaiting reply` : "All handled"}</p></div>
        <div><dt>Confirmed value</dt><dd>{formatINR(revenue)}</dd>
          <p>{confirmed.length} confirmed {confirmed.length === 1 ? "booking" : "bookings"}</p></div>
      </dl>

{isPrivate ? (
      <section className="admin-data-panel" aria-labelledby="tour-categories-title">
        <header className="admin-data-header admin-departure-list-header">
          <h2 id="tour-categories-title">Categories <span className="admin-count">{tiers.length}</span></h2>
          {!deleted && <Link className="btn-outline" href={`${url}/edit`}><Pencil className="h-3.5 w-3.5" aria-hidden /> Edit prices</Link>}
        </header>
        <ul className="admin-tour-tiers">
          {tierKeys.map((key) => {
            const tier = tiers.find((item) => item.key === key);
            const requests = bookings.filter((item) => (isTierKey(item.tier) ? item.tier : "standard") === key).length;
            return (
              <li key={key} data-off={tier ? undefined : true}>
                <span className="admin-tour-tier-name">
                  <span aria-hidden className={tier ? "bg-emerald-500" : "bg-red-500"} />{tierLabels[key]}
                  {tier ? null : <span className="sr-only">(off)</span>}
                </span>
                {tier ? <>
                  <strong>{formatINR(tier.price)}</strong>
                  <p>Child {formatINR(tier.childPrice ?? tier.price)} · {requests} {requests === 1 ? "request" : "requests"}</p>
                </> : <p>Not offered</p>}
              </li>
            );
          })}
        </ul>
      </section>
      ) : null}
      {isPrivate ? (
      <section className="admin-data-panel" aria-labelledby="tour-trips-title">
        <header className="admin-data-header admin-departure-list-header">
          <h2 id="tour-trips-title">Trip calendar <span className="admin-count">{trips.length}</span></h2>
        </header>
        <AdminTripCalendar today={today} trips={bookings.filter((item) => item.startDate && item.status !== "cancelled")
          .sort((a, b) => a.startDate!.localeCompare(b.startDate!))
          .map((item) => ({ id: item._id, date: item.startDate!, name: item.name, travellers: item.travellers, children: item.children, amount: item.amount,
            tier: tierLabels[isTierKey(item.tier) ? item.tier : "standard"], status: item.status, statusLabel: bookingStatusLabels[item.status] }))} />
      </section>
      ) : (
      <section className="admin-data-panel" aria-labelledby="tour-dates-title">
        <header className="admin-data-header admin-departure-list-header">
          <div>
            <h2 id="tour-dates-title">Departure dates <span className="admin-count">{departures.length}</span></h2>
            <p className="admin-departure-meta mt-1">{upcoming.length} upcoming · click a highlighted day to open it</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link className="btn-outline" href={`/admin/departures?tour=${encodeURIComponent(tour.slug)}`}>All dates <ArrowRight size={15} aria-hidden /></Link>
            {!deleted && <AdminDepartureEditor key={String(search.flash ?? "")} packages={[pkg]} selected={pkg} minDate={today}
              returnTo={url} unavailable={departures.map(({ tourSlug, startDate }) => ({ tourSlug, startDate }))} />}
          </div>
        </header>
        <AdminTourSchedule today={today} pastHref={`/admin/departures?tour=${encodeURIComponent(tour.slug)}&when=past`}
          departures={departures.map((item) => ({ id: item._id, date: item.startDate, price: item.price, booked: item.booked,
            capacity: item.capacity, seatsLeft: item.seatsLeft,
            requests: bookings.filter((booking) => booking.departureId === item._id).length }))} />
      </section>
      )}

      <section className="admin-data-panel" aria-labelledby="tour-requests-title">
        <header className="admin-data-header admin-departure-list-header">
          <div>
            <h2 id="tour-requests-title">Booking requests <span className="admin-count">{bookings.length}</span></h2>
            {!!pending && <p className="admin-departure-meta mt-1">{pending} pending</p>}
          </div>
          {!!bookings.length && <Link className="btn-outline" href={requestsUrl}>Manage requests <ArrowRight size={15} aria-hidden /></Link>}
        </header>
        {bookings.length > 0 && <AdminMobileSort sorting={{ ...sorting, options: sorting.options.filter((option) => isPrivate || option.name !== "category") }} />}
        {bookings.length ? (
          <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="Requests for this package">
            <table role="table" className="admin-data-table admin-departure-bookings">
              <thead role="rowgroup"><tr role="row">
                <AdminSortHeader sorting={sorting} column="traveller" />
                <AdminSortHeader sorting={sorting} column="date" />
                {isPrivate && <AdminSortHeader sorting={sorting} column="category" />}
                <AdminSortHeader sorting={sorting} column="guests" />
                <AdminSortHeader sorting={sorting} column="amount" />
                <AdminSortHeader sorting={sorting} column="status" />
              </tr></thead>
              <tbody role="rowgroup">
                {visible.map((booking) => {
                  const date = booking.startDate ?? (booking.departureId && departureDate.get(booking.departureId));
                  return (
                    <tr key={booking._id} role="row">
                      <td role="cell" className="admin-departure-guest">
                        <Link className="admin-tour-guest-name" href={`/admin/bookings/${booking._id}`}>{booking.name}</Link>
                        <p className="admin-departure-meta">{booking.email}</p></td>
                      <td role="cell" data-mobile-label="Departure">{date ? (booking.departureId
                        ? <Link className="admin-tour-cell-link" href={`/admin/departures/${booking.departureId}`}>{dateLabel(date)}</Link>
                        : dateLabel(date)) : "Flexible"}</td>
                      {isPrivate && <td role="cell" data-mobile-label="Category">{tierLabels[isTierKey(booking.tier) ? booking.tier : "standard"]}</td>}
                      <td role="cell" data-mobile-label="Guests">{guestLabel(booking.travellers, booking.children)}</td>
                      <td role="cell" data-mobile-label="Amount">{booking.amount ? formatINR(booking.amount) : "On request"}</td>
                      <td role="cell"><span className="admin-departure-status" data-status={booking.status}>{bookingStatusLabels[booking.status]}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="admin-list-empty"><Inbox size={22} aria-hidden /><span>No booking requests for this package yet.</span></div>
        )}
        <AdminListPagination path={url} filters={new URLSearchParams(sorting.current ? { sort: sorting.current } : {})} page={page} pageSize={requestsPageSize} total={bookings.length} />
      </section>
    </div>
  );
}
