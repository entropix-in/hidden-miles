import { AdminSortHeader } from "@/components/admin/admin-table-sort";
import { tableSort } from "@/lib/table-sort";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  ArrowDownRight,
  ArrowRight,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Database,
  Inbox,
  IndianRupee,
  Mail,
  MapPin,
  MessageSquareQuote,
  Package,
  Plus,
  Sparkles,
  Ticket,
  TrendingUp,
  Users,
  type LucideIcon,
} from "lucide-react";
import {
  AdminNotice,
  AdminSparkline,
  DatabaseSetupNotice,
} from "@/components/admin/admin-ui";
import { seedContentAction } from "@/app/admin/actions";
import { guestLabel } from "@/lib/guests";
import {
  loadAdminBookings,
  loadAdminDepartures,
  loadAdminDestinations,
  loadAdminEnquiries,
  loadAdminExperiences,
  loadAdminTestimonials,
  loadAdminTours,
} from "@/lib/content";
import { commaJoin } from "@/lib/text";
import { cn, formatINR } from "@/lib/utils";
import type { BookingStatus, EnquiryStatus } from "@/lib/types";

const todayLabel = new Intl.DateTimeFormat("en-IN", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
}).format(new Date());

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const chartLabelFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

const monthFormatter = new Intl.DateTimeFormat("en-IN", {
  month: "short",
  timeZone: "UTC",
});

function shortDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${value}T00:00:00Z`),
  );
}

function formatDate(value?: string) {
  if (!value) return "Date not set";
  return dateFormatter.format(new Date(`${value}T00:00:00Z`));
}

function timeAgo(timestamp: number) {
  const minutes = Math.floor((Date.now() - timestamp) / 60000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;

  return dateFormatter.format(new Date(timestamp));
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

const bookingStatusStyles: Record<BookingStatus, string> = {
  pending: "bg-gold-100 text-gold-800 ring-gold-200",
  confirmed: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  cancelled: "bg-red-50 text-red-700 ring-red-200",
};

const enquiryStatusStyles: Record<EnquiryStatus, string> = {
  new: "bg-(--studio-pine-wash) text-(--studio-pine) ring-(--studio-rule)",
  contacted: "bg-gold-100 text-gold-800 ring-gold-200",
  closed: "bg-stone-100 text-stone-600 ring-stone-200",
};

function StatusPill({
  label,
  className,
}: {
  label: string;
  className: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-sm font-medium ring-1 ring-inset",
        className,
      )}
    >
      {label}
    </span>
  );
}

function Panel({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-xl border border-stone-200 bg-white",
        className,
      )}
    >
      {children}
    </section>
  );
}

function StatCard({
  label,
  value,
  detail,
  icon: Icon,
  href,
  footer,
}: {
  label: string;
  value: ReactNode;
  detail: ReactNode;
  icon: LucideIcon;
  href: string;
  footer?: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="admin-overview-stat"
    >
      <div className="flex items-center gap-2">
        <Icon size={16} className="admin-overview-stat-icon" aria-hidden />
        <p>{label}</p>
      </div>
      <p className="admin-overview-value">
        {value}
      </p>
      <p className="admin-overview-meta">
        {detail}
      </p>
      {footer}
    </Link>
  );
}

export default async function AdminDashboardPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const [
    tours,
    destinations,
    experiences,
    testimonials,
    enquiries,
    departures,
    bookings,
  ] = await Promise.all([
    loadAdminTours(),
    loadAdminDestinations(),
    loadAdminExperiences(),
    loadAdminTestimonials(),
    loadAdminEnquiries(),
    loadAdminDepartures(),
    loadAdminBookings(),
  ]);

  const status = tours.status;

  const confirmedBookings = bookings.data.filter(
    (booking) => booking.status === "confirmed",
  );
  const pendingBookings = bookings.data.filter(
    (booking) => booking.status === "pending",
  );
  const confirmedRevenue = confirmedBookings.reduce(
    (total, booking) => total + (booking.amount ?? 0),
    0,
  );
  const pendingValue = pendingBookings.reduce(
    (total, booking) => total + (booking.amount ?? 0),
    0,
  );
  const averageBooking =
    confirmedBookings.length > 0
      ? Math.round(confirmedRevenue / confirmedBookings.length)
      : 0;

  const newEnquiries = enquiries.data.filter(
    (enquiry) => (enquiry.status ?? "new") === "new",
  ).length;
  const contactedEnquiries = enquiries.data.filter(
    (enquiry) => enquiry.status === "contacted",
  ).length;

  const today = new Date().toISOString().slice(0, 10);
  const allUpcomingDepartures = departures.data.filter(
    (departure) => departure.startDate >= today,
  );
  const upcomingDepartures = allUpcomingDepartures.slice(0, 5);
  const upcomingCapacity = allUpcomingDepartures.reduce(
    (total, departure) => total + departure.capacity,
    0,
  );
  const upcomingBooked = allUpcomingDepartures.reduce(
    (total, departure) => total + departure.booked,
    0,
  );
  const occupancy =
    upcomingCapacity > 0
      ? Math.round((upcomingBooked / upcomingCapacity) * 100)
      : 0;
  const nextDeparture = upcomingDepartures[0];

  const revenueByTour = new Map<string, number>();
  for (const booking of confirmedBookings) {
    const key = booking.tourTitle || booking.tourSlug;
    revenueByTour.set(key, (revenueByTour.get(key) ?? 0) + (booking.amount ?? 0));
  }
  const topTour = [...revenueByTour.entries()].sort((a, b) => b[1] - a[1])[0];

  const liveTours = tours.data.filter((tour) => !tour.deletedAt);
  const toursWithoutDepartures = liveTours.filter(
    (tour) => !departures.data.some((d) => d.tourSlug === tour.slug),
  );

  const weekMs = 7 * 24 * 60 * 60 * 1000;
  const now = new Date().getTime();

  // Weekly series for the stat card sparklines, oldest week first.
  const trendWeeks = 12;
  const weekIndex = (timestamp: number) => trendWeeks - 1 - Math.floor((now - timestamp) / weekMs);
  const weeklySeries = <T,>(items: T[], at: (item: T) => number, value: (item: T) => number) => {
    const series = new Array<number>(trendWeeks).fill(0);
    for (const item of items) {
      const index = weekIndex(at(item));
      if (index >= 0 && index < trendWeeks) series[index] += value(item);
    }
    return series;
  };
  const revenueTrend = weeklySeries(confirmedBookings, (b) => b.createdAt, (b) => b.amount ?? 0);
  const pendingTrend = weeklySeries(pendingBookings, (b) => b.createdAt, () => 1);
  const enquiryTrend = weeklySeries(enquiries.data, (e) => e.createdAt, () => 1);
  const trendLabels = ["12 weeks ago", "This week"];
  const bookingsThisWeek = bookings.data.filter(
    (booking) => now - booking.createdAt < weekMs,
  ).length;
  const bookingsLastWeek = bookings.data.filter(
    (booking) =>
      now - booking.createdAt >= weekMs &&
      now - booking.createdAt < weekMs * 2,
  ).length;
  const weekChange =
    bookingsLastWeek > 0
      ? Math.round(
          ((bookingsThisWeek - bookingsLastWeek) / bookingsLastWeek) * 100,
        )
      : null;

  const activity = Array.from({ length: 14 }, (_, index) => {
    const timestamp = now - (13 - index) * 24 * 60 * 60 * 1000;
    const key = new Date(timestamp).toISOString().slice(0, 10);
    const date = new Date(`${key}T00:00:00Z`);

    return {
      key,
      label: chartLabelFormatter.format(date),
      day: date.getUTCDate(),
      bookings: bookings.data.filter(
        (booking) => new Date(booking.createdAt).toISOString().slice(0, 10) === key,
      ).length,
      enquiries: enquiries.data.filter(
        (enquiry) => new Date(enquiry.createdAt).toISOString().slice(0, 10) === key,
      ).length,
    };
  });
  const maxActivity = Math.max(
    1,
    ...activity.map((day) => Math.max(day.bookings, day.enquiries)),
  );
  const activityTotals = activity.reduce(
    (totals, day) => ({
      bookings: totals.bookings + day.bookings,
      enquiries: totals.enquiries + day.enquiries,
    }),
    { bookings: 0, enquiries: 0 },
  );

  const attentionItems = [
    {
      count: pendingBookings.length,
      label: "Pending bookings",
      description: pendingValue
        ? `${formatINR(pendingValue)} in the pipeline`
        : "Confirm or release these seats",
      href: "/admin/bookings?status=pending",
      icon: Clock3,
      tone: "bg-gold-100 text-gold-700",
    },
    {
      count: newEnquiries,
      label: "New enquiries",
      description: `${enquiries.data.length} enquiries in total`,
      href: "/admin/enquiries",
      icon: Mail,
      tone: "bg-(--studio-pine-wash) text-(--studio-pine)",
    },
    {
      count: toursWithoutDepartures.length,
      label:
        toursWithoutDepartures.length === 1
          ? "Package without dates"
          : "Packages without dates",
      description: "Travellers cannot book them yet",
      href: "/admin/departures",
      icon: CalendarDays,
      tone: "bg-(--studio-pine-wash) text-(--studio-secondary)",
    },
  ].filter((item) => item.count > 0);

  const attentionCount = attentionItems.reduce(
    (total, item) => total + item.count,
    0,
  );

  const catalog = [
    {
      label: "Packages",
      value: liveTours.length,
      href: "/admin/tours",
      icon: Package,
    },
    {
      label: "Departures",
      value: departures.data.length,
      href: "/admin/departures",
      icon: CalendarCheck,
    },
    {
      label: "Bookings",
      value: bookings.data.length,
      href: "/admin/bookings",
      icon: Ticket,
    },
    {
      label: "Destinations",
      value: destinations.data.length,
      href: "/admin/destinations",
      icon: MapPin,
    },
    {
      label: "Experiences",
      value: experiences.data.length,
      href: "/admin/experiences",
      icon: Sparkles,
    },
    {
      label: "Testimonials",
      value: testimonials.data.length,
      href: "/admin/testimonials",
      icon: MessageSquareQuote,
    },
  ];

  const sorting = tableSort({ path: "/admin", params, columns: {
    traveller: { label: "Traveller", value: (booking: typeof bookings.data[number]) => booking.name },
    package: { label: "Package", value: (booking) => booking.tourTitle || booking.tourSlug },
    date: { label: "Travel date", value: (booking) => booking.startDate ?? "" },
    amount: { label: "Amount", value: (booking) => booking.amount },
    status: { label: "Status", value: (booking) => booking.status },
  } });

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="admin-page-title">Dashboard</h1>
          <p className="mt-1 flex items-center gap-2 text-sm text-stone-500">
            <CalendarDays size={15} aria-hidden />{todayLabel}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/admin/tours/new" className="btn-primary">
            <Plus className="h-4 w-4" />
            New package
          </Link>
        </div>
      </header>

      {!status.configured ? (
        <DatabaseSetupNotice configured={status.configured} error={status.error} />
      ) : (
        <>
          {status.error ? <AdminNotice error={status.error} /> : null}

          {!status.seeded ? (
            <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-(--studio-rule) bg-(--studio-pine-wash) p-5 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-(--studio-pine-wash) text-(--studio-pine)">
                  <Database className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-base font-medium text-(--studio-text)">
                    Import your starter content
                  </h2>
                  <p className="mt-1 max-w-xl text-sm leading-5 text-stone-600">
                    Bring the existing packages, destinations, experiences and
                    testimonials into the site. You can edit or delete anything
                    afterwards.
                  </p>
                </div>
              </div>
              <form action={seedContentAction} className="shrink-0">
                <button type="submit" className="btn-primary">
                  Import content
                </button>
              </form>
            </div>
          ) : null}

          <div className="admin-overview-stats">
            <StatCard
              label="Confirmed revenue"
              value={formatINR(confirmedRevenue)}
              detail={`${confirmedBookings.length} confirmed ${
                confirmedBookings.length === 1 ? "booking" : "bookings"
              }, ${formatINR(averageBooking)} average`}
              icon={IndianRupee}
              href="/admin/bookings?status=confirmed"
              footer={<AdminSparkline id="overview-revenue" values={revenueTrend} labels={trendLabels} tone="emerald" />}
            />
            <StatCard
              label="Pending requests"
              value={pendingBookings.length}
              detail={
                pendingValue
                  ? `${formatINR(pendingValue)} awaiting confirmation`
                  : "No pending booking value"
              }
              icon={Clock3}
              href="/admin/bookings?status=pending"
              footer={<AdminSparkline id="overview-pending" values={pendingTrend} labels={trendLabels} tone="gold" />}
            />
            <StatCard
              label="New enquiries"
              value={newEnquiries}
              detail={commaJoin([`${contactedEnquiries} in progress`, `${enquiries.data.length} total`])}
              icon={Inbox}
              href="/admin/enquiries"
              footer={<AdminSparkline id="overview-enquiries" values={enquiryTrend} labels={trendLabels} tone="blue" />}
            />
            <StatCard
              label="Seats sold ahead"
              value={
                <>
                  {upcomingBooked}
                  <span className="ml-1 text-base font-medium text-stone-500">
                    / {upcomingCapacity}
                  </span>
                </>
              }
              detail={`${occupancy}% occupancy, ${allUpcomingDepartures.length} upcoming ${
                allUpcomingDepartures.length === 1 ? "departure" : "departures"
              }`}
              icon={Users}
              href="/admin/departures"
              footer={
                <div className="mt-4">
                  <div
                    className="h-2 overflow-hidden rounded-full bg-(--studio-pine-wash)"
                    role="progressbar"
                    aria-label="Upcoming seat occupancy"
                    aria-valuenow={occupancy}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div
                      className="h-full rounded-full bg-(--studio-secondary)"
                      style={{ width: `${Math.max(occupancy, upcomingBooked ? 2 : 0)}%` }}
                    />
                  </div>
                  {upcomingDepartures.length ? (
                    <ul className="mt-3 space-y-1.5">
                      {upcomingDepartures.slice(0, 3).map((departure) => {
                        const fill = departure.capacity
                          ? Math.round((departure.booked / departure.capacity) * 100)
                          : 0;
                        return (
                          <li key={departure._id} className="flex items-center gap-3 text-[12px] font-medium text-stone-500">
                            <span className="w-14 shrink-0">{shortDate(departure.startDate)}</span>
                            <span className="h-1 flex-1 overflow-hidden rounded-full bg-(--studio-pine-wash)">
                              <span
                                className="block h-full rounded-full bg-(--studio-secondary)/70"
                                style={{ width: `${Math.max(fill, departure.booked ? 4 : 0)}%` }}
                              />
                            </span>
                            <span className="w-11 shrink-0 text-right tabular-nums text-(--studio-text)">
                              {departure.booked}/{departure.capacity}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="mt-3 text-[12px] font-medium text-stone-500">No departures scheduled</p>
                  )}
                </div>
              }
            />
          </div>

          <Panel className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 px-5 py-4">
              <div>
                <h2 className="text-base font-medium text-(--studio-text)">
                  Manage content
                </h2>
              </div>
              <Link
                href="/admin/tours"
                className="inline-flex items-center gap-1 text-sm font-medium text-(--studio-pine) hover:text-(--studio-pine-dark)"
              >
                Manage packages
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-px bg-stone-100 sm:grid-cols-3 lg:grid-cols-6">
              {catalog.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  className="group flex items-center gap-2 bg-white p-5 transition hover:bg-sand-50"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-sand-100 text-(--studio-secondary) transition group-hover:bg-(--studio-pine-wash) group-hover:text-(--studio-pine-dark)">
                    <item.icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-2xl font-semibold leading-none text-(--studio-text)">
                      {item.value}
                    </p>
                    <p className="mt-1 text-sm font-medium text-stone-600">
                      {item.label}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </Panel>

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
            <div className="min-w-0 space-y-4">
              <Panel className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-medium text-(--studio-text)">
                      Activity
                    </h2>
                    <p className="mt-1 text-sm text-stone-500">Last 14 days</p>
                  </div>
                  <div className="flex items-center gap-4 text-sm font-medium text-stone-500">
                    <span className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-(--studio-pine)" />
                      Bookings
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-gold-400" />
                      Enquiries
                    </span>
                  </div>
                </div>

                <div className="relative mt-6">
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 top-0 flex h-36 flex-col justify-between"
                  >
                    {[0, 1, 2, 3].map((line) => (
                      <span
                        key={line}
                        className="border-t border-dashed border-stone-200"
                      />
                    ))}
                  </div>
                  <div className="relative flex h-36 items-end gap-1 sm:gap-2">
                    {activity.map((day) => (
                      <div
                        key={day.key}
                        className="group flex h-full flex-1 items-end justify-center gap-[3px]"
                      >
                        <span
                          title={`${day.label}: ${day.bookings} bookings`}
                          className="w-1/2 max-w-3 rounded-t-sm bg-(--studio-pine)/85 transition group-hover:bg-(--studio-pine)"
                          style={{
                            height: `${(day.bookings / maxActivity) * 100}%`,
                          }}
                        />
                        <span
                          title={`${day.label}: ${day.enquiries} enquiries`}
                          className="w-1/2 max-w-3 rounded-t-sm bg-gold-400/80 transition group-hover:bg-gold-400"
                          style={{
                            height: `${(day.enquiries / maxActivity) * 100}%`,
                          }}
                        />
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 flex gap-1 sm:gap-2">
                    {activity.map((day, index) => (
                      <span
                        key={day.key}
                        className={cn(
                          "flex-1 text-center text-sm font-medium text-stone-500",
                          index % 2 === 0 ? "" : "hidden sm:block",
                        )}
                      >
                        {day.day}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-medium text-stone-500">
                  <span>
                    {activityTotals.bookings}{" "}
                    {activityTotals.bookings === 1 ? "booking" : "bookings"},{" "}
                    {activityTotals.enquiries}{" "}
                    {activityTotals.enquiries === 1 ? "enquiry" : "enquiries"} this
                    fortnight
                  </span>
                  {weekChange !== null ? (
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium",
                        weekChange >= 0
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-red-50 text-red-700",
                      )}
                    >
                      {weekChange >= 0 ? (
                        <TrendingUp className="h-3 w-3" />
                      ) : (
                        <ArrowDownRight className="h-3 w-3" />
                      )}
                      {weekChange >= 0 ? "+" : ""}
                      {weekChange}% week on week
                    </span>
                  ) : (
                    <span className="text-stone-500">No comparison yet</span>
                  )}
                </div>

                <div className="mt-4 grid gap-3 border-t border-stone-200 pt-4 sm:grid-cols-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-stone-500">
                      Top package
                    </p>
                    <p className="mt-1 truncate text-sm font-medium text-(--studio-text)">
                      {topTour ? topTour[0] : "No sales yet"}
                    </p>
                    <p className="truncate text-sm font-medium text-stone-500">
                      {topTour ? formatINR(topTour[1]) : "Confirmed revenue"}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-stone-500">
                      Average booking
                    </p>
                    <p className="mt-1 text-sm font-medium text-(--studio-text)">
                      {formatINR(averageBooking)}
                    </p>
                    <p className="text-sm font-medium text-stone-500">
                      Per confirmed booking
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-stone-500">
                      Next departure
                    </p>
                    <p className="mt-1 truncate text-sm font-medium text-(--studio-text)">
                      {nextDeparture ? formatDate(nextDeparture.startDate) : "None scheduled"}
                    </p>
                    <p className="text-sm font-medium text-stone-500">
                      {nextDeparture
                        ? `${nextDeparture.seatsLeft} of ${nextDeparture.capacity} seats left`
                        : "Add dates in bookings"}
                    </p>
                  </div>
                </div>
              </Panel>

              <Panel className="overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                  <div>
                    <h2 className="text-base font-medium text-(--studio-text)">
                      Recent bookings
                    </h2>
                    </div>
                  <Link
                    href="/admin/bookings"
                    className="inline-flex items-center gap-1 text-sm font-medium text-(--studio-pine) hover:text-(--studio-pine-dark)"
                  >
                    All bookings
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {bookings.data.length ? (
                  <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="Recent booking requests">
                    <table className="w-full min-w-[680px] text-left text-sm">
                      <thead>
                        <tr className="border-y border-stone-200 bg-sand-50/60 text-sm font-medium text-stone-500">
                          <AdminSortHeader sorting={sorting} column="traveller" className="px-5 py-2 font-medium" />
                          <AdminSortHeader sorting={sorting} column="package" className="px-3 py-2 font-medium" />
                          <AdminSortHeader sorting={sorting} column="date" className="px-3 py-2 font-medium" />
                          <AdminSortHeader sorting={sorting} column="amount" className="px-3 py-2 text-right font-medium" />
                          <AdminSortHeader sorting={sorting} column="status" className="px-5 py-2 text-right font-medium" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {sorting.sort(bookings.data.slice(0, 6)).map((booking) => (
                          <tr
                            key={booking._id}
                            className="transition hover:bg-sand-50/70"
                          >
                            <td className="px-5 py-3">
                              <div className="flex items-center gap-3">
                                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-(--studio-pine-wash) text-sm font-medium text-(--studio-secondary)">
                                  {initials(booking.name) || "?"}
                                </span>
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-medium text-(--studio-text)">
                                    {booking.name}
                                  </p>
                                  <p className="truncate text-sm text-stone-500">
                                    {booking.email}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-3">
                              <p className="max-w-[180px] truncate text-sm font-medium text-stone-600">
                                {booking.tourTitle || booking.tourSlug}
                              </p>
                              <p className="text-sm text-stone-500">
                                {guestLabel(booking.travellers, booking.children, "traveller")}
                              </p>
                            </td>
                            <td className="whitespace-nowrap px-3 py-3 text-sm font-medium text-stone-600">
                              {formatDate(booking.startDate)}
                            </td>
                            <td className="whitespace-nowrap px-3 py-3 text-right text-sm font-medium text-(--studio-text)">
                              {booking.amount
                                ? formatINR(booking.amount)
                                : "On request"}
                            </td>
                            <td className="px-5 py-3 text-right">
                              <StatusPill
                                label={booking.status}
                                className={bookingStatusStyles[booking.status]}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="mx-5 mb-4 mt-4 flex items-center gap-3 rounded-xl border border-dashed border-stone-200 bg-sand-50/60 px-4 py-6 sm:mx-6 sm:mb-6">
                    <Ticket className="h-5 w-5 shrink-0 text-stone-300" />
                    <div>
                      <p className="text-sm font-medium text-(--studio-text)">
                        No bookings yet
                      </p>
                      <p className="text-sm text-stone-500">
                        Requests will appear here as travellers book from the website.
                      </p>
                    </div>
                  </div>
                )}
              </Panel>
            </div>

            <div className="min-w-0 space-y-4">
              <Panel className="p-5">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-base font-medium text-(--studio-text)">
                    Needs attention
                  </h2>
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-sm font-medium",
                      attentionCount
                        ? "bg-gold-100 text-gold-800"
                        : "bg-emerald-50 text-emerald-700",
                    )}
                  >
                    {attentionCount ? `${attentionCount} open` : "Clear"}
                  </span>
                </div>

                {attentionItems.length ? (
                  <div className="mt-4 space-y-2">
                    {attentionItems.map((item) => (
                      <Link
                        key={item.label}
                        href={item.href}
                        className="group flex items-center gap-3 rounded-xl border border-stone-200 bg-sand-50/50 px-4 py-3 transition hover:border-(--studio-rule) hover:bg-(--studio-pine-wash)"
                      >
                        <span
                          className={cn(
                            "grid h-8 w-8 shrink-0 place-items-center rounded-lg",
                            item.tone,
                          )}
                        >
                          <item.icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-(--studio-text)">
                            {item.label}
                          </p>
                          <p className="text-sm text-stone-500">
                            {item.description}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-sm font-medium text-stone-600 ring-1 ring-inset ring-stone-200">
                          {item.count}
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-stone-300 transition group-hover:text-(--studio-pine-dark)" />
                      </Link>
                    ))}
                  </div>
                ) : (
                  <div className="mt-4 flex items-start gap-3 rounded-xl bg-emerald-50/70 px-4 py-4">
                    <CheckCircle2 className="mt-1 h-5 w-5 shrink-0 text-emerald-600" />
                    <div>
                      <p className="text-sm font-medium text-emerald-900">
                        You are all caught up
                      </p>
                      <p className="mt-1 text-sm text-emerald-800/80">
                        Every enquiry and booking has been handled.
                      </p>
                    </div>
                  </div>
                )}
              </Panel>

              <Panel className="overflow-hidden">
                <div className="flex items-center justify-between gap-3 px-5 py-4">
                  <h2 className="text-base font-medium text-(--studio-text)">
                    Upcoming departures
                  </h2>
                  <Link
                    href="/admin/departures"
                    className="inline-flex items-center gap-1 text-sm font-medium text-(--studio-pine) hover:text-(--studio-pine-dark)"
                  >
                    Manage
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {upcomingDepartures.length ? (
                  <div className="divide-y divide-stone-100 border-t border-stone-200">
                    {upcomingDepartures.slice(0, 4).map((departure) => {
                      const date = new Date(`${departure.startDate}T00:00:00Z`);
                      const fill = departure.capacity
                        ? Math.min(
                            100,
                            Math.round(
                              (departure.booked / departure.capacity) * 100,
                            ),
                          )
                        : 0;
                      const tour = tours.data.find(
                        (item) => item.slug === departure.tourSlug,
                      );

                      return (
                        <Link
                          key={departure._id}
                          href={`/admin/departures/${departure._id}`}
                          className="flex items-center gap-3 px-5 py-3 transition hover:bg-sand-50/70"
                        >
                          <span className="grid min-h-11 min-w-11 shrink-0 place-content-center gap-0.5 rounded-xl border border-stone-200 bg-sand-50 px-1.5 py-1 text-center">
                            <span className="text-base leading-tight font-medium text-(--studio-text)">
                              {date.getUTCDate()}
                            </span>
                            <span className="text-sm leading-tight font-medium text-stone-500">
                              {monthFormatter.format(date)}
                            </span>
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-(--studio-text)">
                              {tour?.title ?? departure.tourSlug}
                            </p>
                            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-stone-100">
                              <span
                                className={cn(
                                  "block h-full rounded-full",
                                  departure.seatsLeft === 0
                                    ? "bg-stone-400"
                                    : fill >= 80
                                      ? "bg-gold-400"
                                      : "bg-(--studio-pine)",
                                )}
                                style={{ width: `${fill}%` }}
                              />
                            </div>
                            <p className="mt-1 text-sm font-medium text-stone-500">
                              {departure.booked}/{departure.capacity} booked,{" "}
                              {departure.seatsLeft === 0
                                ? "Sold out"
                                : `${departure.seatsLeft} left`}
                            </p>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                ) : (
                  <div className="border-t border-stone-200 px-5 py-6 text-center">
                    <CalendarDays className="mx-auto h-5 w-5 text-stone-300" />
                    <p className="mt-2 text-sm font-medium text-(--studio-text)">
                      No dates scheduled
                    </p>
                    <p className="mt-1 text-sm text-stone-500">
                      Add departure dates to start taking bookings.
                    </p>
                  </div>
                )}
              </Panel>

              <Panel className="overflow-hidden">
                <div className="flex items-center justify-between gap-3 px-5 py-4">
                  <h2 className="text-base font-medium text-(--studio-text)">
                    Latest enquiries
                  </h2>
                  <Link
                    href="/admin/enquiries"
                    className="inline-flex items-center gap-1 text-sm font-medium text-(--studio-pine) hover:text-(--studio-pine-dark)"
                  >
                    Inbox
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {enquiries.data.length ? (
                  <div className="divide-y divide-stone-100 border-t border-stone-200">
                    {enquiries.data.slice(0, 4).map((enquiry) => (
                      <Link
                        key={enquiry._id}
                        href="/admin/enquiries"
                        className="block px-5 py-3 transition hover:bg-sand-50/70"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <p className="truncate text-sm font-medium text-(--studio-text)">
                            {enquiry.name}
                          </p>
                          <StatusPill
                            label={enquiry.status ?? "new"}
                            className={enquiryStatusStyles[enquiry.status ?? "new"]}
                          />
                        </div>
                        <p className="mt-1 truncate text-sm text-stone-500">
                          {enquiry.tour ||
                            enquiry.destination ||
                            enquiry.email ||
                            "General enquiry"}
                        </p>
                        <p className="mt-1 flex items-center gap-2 text-sm font-medium text-stone-500">
                          <span className="capitalize">{enquiry.type}</span>
                          <span aria-hidden className="h-1 w-1 rounded-full bg-stone-300" />
                          {timeAgo(enquiry.createdAt)}
                        </p>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <div className="border-t border-stone-200 px-5 py-6 text-center">
                    <Inbox className="mx-auto h-5 w-5 text-stone-300" />
                    <p className="mt-2 text-sm font-medium text-(--studio-text)">
                      No enquiries yet
                    </p>
                    <p className="mt-1 text-sm text-stone-500">
                      Traveller messages will appear here.
                    </p>
                  </div>
                )}
              </Panel>
            </div>
          </div>



        </>
      )}
    </div>
  );
}
