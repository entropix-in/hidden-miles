import Link from "next/link";
import { CreditCard, IndianRupee, Ticket, Users } from "lucide-react";
import {
  AdminNotice,
  AdminPageHeader,
  AdminStatCard,
  DatabaseSetupNotice,
} from "@/components/admin/admin-ui";
import {
  loadAdminBookings,
  loadAdminDepartures,
  loadAdminEnquiries,
  loadAdminPayments,
  loadAdminTours,
} from "@/lib/content";
import { formatINR } from "@/lib/utils";

export const dynamic = "force-dynamic";

const rangeOptions = [
  { value: "30d", label: "30 days", days: 30 },
  { value: "90d", label: "90 days", days: 90 },
  { value: "12m", label: "12 months", days: 365 },
  { value: "all", label: "All time", days: 0 },
] as const;

const reportDirectory = [
  { id: "sales-report", name: "Sales Report" },
  { id: "payments-report", name: "Payments Report" },
  { id: "packages-report", name: "Package Performance Report" },
  { id: "destinations-report", name: "Destination Performance Report" },
  { id: "enquiries-report", name: "Enquiry Report" },
  { id: "discounts-report", name: "Discount Usage Report" },
  { id: "origins-report", name: "Traveller Origin Report" },
  { id: "departures-report", name: "Departure Occupancy Report" },
] as const;

const monthLabel = new Intl.DateTimeFormat("en-IN", { month: "short", year: "2-digit", timeZone: "UTC" });
const dateLabel = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const dateTimeLabel = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

const paymentStatusLabels: Record<string, string> = {
  created: "Order created",
  attempted: "Attempted",
  authorized: "Authorized",
  captured: "Captured",
  paid: "Paid",
  failed: "Failed",
  refunded: "Refunded",
  partially_refunded: "Partially refunded",
  refund_created: "Refund initiated",
};

const paymentStatusTones: Record<string, string> = {
  captured: "bg-emerald-50 text-emerald-700",
  paid: "bg-emerald-50 text-emerald-700",
  authorized: "bg-gold-100 text-gold-800",
  created: "bg-stone-100 text-stone-600",
  attempted: "bg-stone-100 text-stone-600",
  failed: "bg-red-50 text-red-700",
  refunded: "bg-(--studio-pine-wash) text-(--studio-secondary)",
  partially_refunded: "bg-(--studio-pine-wash) text-(--studio-secondary)",
  refund_created: "bg-(--studio-pine-wash) text-(--studio-secondary)",
};

const enquiryStatusLabels: Record<string, string> = {
  new: "New",
  contacted: "Contacted",
  closed: "Closed",
};

const methodLabels: Record<string, string> = {
  upi: "UPI",
  card: "Cards",
  netbanking: "Net banking",
  wallet: "Wallets",
  emi: "EMI",
  paylater: "Pay later",
};

function ReportPanel({
  id,
  number,
  name,
  detail,
  hidden = false,
  children,
}: {
  id: string;
  number: number;
  name: string;
  detail: string;
  hidden?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section id={id} hidden={hidden} className="scroll-mt-24 rounded-xl border border-stone-200 bg-white">
      <div className="border-b border-stone-200 px-5 py-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
          Report {number} · {name}
        </p>
        <h2 className="mt-1 text-base font-medium text-(--studio-text)">{name}</h2>
        <p className="mt-1 text-sm text-stone-500">{detail}</p>
      </div>
      {children}
    </section>
  );
}

function TableEmpty({ colSpan, children }: { colSpan: number; children: React.ReactNode }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-5 py-8 text-center text-sm text-stone-500">
        {children}
      </td>
    </tr>
  );
}

const th = "px-4 py-2.5 font-medium first:pl-5 last:pr-5";
const td = "px-4 py-3 first:pl-5 last:pr-5";
const num = "text-right tabular-nums";

export default async function AdminReportsPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [params, bookingsResult, paymentsResult, enquiriesResult, departuresResult, toursResult] = await Promise.all([
    searchParams,
    loadAdminBookings(),
    loadAdminPayments(),
    loadAdminEnquiries(),
    loadAdminDepartures(),
    loadAdminTours(),
  ]);

  const status = bookingsResult.status;
  if (!status.configured) {
    return (
      <div>
        <AdminPageHeader title="Reports" description="Sales, payments, enquiries and departure performance at a glance." />
        <DatabaseSetupNotice configured={false} error={status.error} />
      </div>
    );
  }

  const activeRange = rangeOptions.find((option) => option.value === params.range)
    ?? rangeOptions.find((option) => option.value === "12m")!;
  const activeReport = reportDirectory.find((report) => report.id === params.report);
  function reportsHref(rangeValue: string, reportId?: string) {
    const query = new URLSearchParams();
    if (rangeValue !== "12m") query.set("range", rangeValue);
    if (reportId) query.set("report", reportId);
    return query.size ? `/admin/reports?${query}` : "/admin/reports";
  }
  const now = new Date();
  const cutoff = activeRange.days ? now.getTime() - activeRange.days * 86400000 : 0;
  const inRange = (timestamp: number) => !cutoff || timestamp >= cutoff;

  const periodBookings = bookingsResult.data.filter((booking) => inRange(booking.createdAt));
  const activeBookings = periodBookings.filter((booking) => booking.status !== "cancelled");
  const confirmed = periodBookings.filter((booking) => booking.status === "confirmed");
  const pending = periodBookings.filter((booking) => booking.status === "pending");
  const cancelled = periodBookings.filter((booking) => booking.status === "cancelled");

  const periodPayments = paymentsResult.data.filter((payment) => inRange(payment.createdAt));
  const successfulPayments = periodPayments.filter((payment) =>
    ["captured", "paid", "partially_refunded", "refunded"].includes(payment.status));
  const collectedPaise = successfulPayments.reduce(
    (sum, payment) => sum + Math.max(0, payment.amount - payment.refundedAmount),
    0,
  );
  const refundedPaise = successfulPayments.reduce((sum, payment) => sum + payment.refundedAmount, 0);

  const confirmedRevenue = confirmed.reduce((sum, booking) => sum + (booking.amount ?? 0), 0);
  const confirmedTravellers = confirmed.reduce((sum, booking) => sum + booking.travellers, 0);
  const pendingValue = pending.reduce((sum, booking) => sum + (booking.amount ?? 0), 0);
  const averageBooking = confirmed.length ? Math.round(confirmedRevenue / confirmed.length) : 0;

  const periodEnquiries = enquiriesResult.data.filter((enquiry) => inRange(enquiry.createdAt));
  const enquiryCounts = { new: 0, contacted: 0, closed: 0 };
  for (const enquiry of periodEnquiries) enquiryCounts[enquiry.status ?? "new"]++;

  const tourMeta = new Map(toursResult.data.map((tour) => [tour.slug, tour]));

  // 1. Sales Report rows
  const monthCount = activeRange.value === "30d" ? 2 : activeRange.value === "90d" ? 4 : 12;
  const thisMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const monthly = Array.from({ length: monthCount }, (_, index) => {
    const date = new Date(Date.UTC(thisMonth.getUTCFullYear(), thisMonth.getUTCMonth() - (monthCount - 1 - index), 1));
    const key = date.toISOString().slice(0, 7);
    return { key, label: monthLabel.format(date), revenue: 0, bookings: 0 };
  });
  const monthlyByKey = new Map(monthly.map((item) => [item.key, item]));
  for (const booking of confirmed) {
    const key = new Date(booking.createdAt).toISOString().slice(0, 7);
    const bucket = monthlyByKey.get(key);
    if (!bucket) continue;
    bucket.revenue += booking.amount ?? 0;
    bucket.bookings += 1;
  }
  const monthlyRevenueTotal = Math.max(1, monthly.reduce((sum, item) => sum + item.revenue, 0));

  // 2. Payments Report rows
  const methodStats = new Map<string, { count: number; amount: number }>();
  for (const payment of successfulPayments) {
    const key = payment.method || "unknown";
    const current = methodStats.get(key) ?? { count: 0, amount: 0 };
    current.count += 1;
    current.amount += Math.max(0, payment.amount - payment.refundedAmount);
    methodStats.set(key, current);
  }
  const methods = [...methodStats.entries()].sort((a, b) => b[1].amount - a[1].amount);
  const totalMethodAmount = Math.max(1, methods.reduce((sum, [, stat]) => sum + stat.amount, 0));

  const paymentStatusStats = new Map<string, { count: number; amount: number }>();
  for (const payment of periodPayments) {
    const current = paymentStatusStats.get(payment.status) ?? { count: 0, amount: 0 };
    current.count += 1;
    current.amount += payment.amount;
    paymentStatusStats.set(payment.status, current);
  }
  const statusBreakdown = [...paymentStatusStats.entries()].sort((a, b) => b[1].count - a[1].count);

  // 3. Package Performance Report rows
  const packageStats = new Map<string, { label: string; tourId?: string; revenue: number; bookings: number; travellers: number }>();
  for (const booking of confirmed) {
    const meta = tourMeta.get(booking.tourSlug);
    const current = packageStats.get(booking.tourSlug)
      ?? { label: booking.tourTitle || meta?.title || booking.tourSlug, tourId: meta?._id, revenue: 0, bookings: 0, travellers: 0 };
    current.revenue += booking.amount ?? 0;
    current.bookings += 1;
    current.travellers += booking.travellers;
    packageStats.set(booking.tourSlug, current);
  }
  const topPackages = [...packageStats.entries()]
    .map(([slug, stat]) => ({ slug, ...stat }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 10);

  // 4. Destination Performance Report rows
  const destinationStats = new Map<string, { label: string; revenue: number; bookings: number; travellers: number }>();
  for (const booking of confirmed) {
    const label = tourMeta.get(booking.tourSlug)?.destinationName || "Other";
    const current = destinationStats.get(label) ?? { label, revenue: 0, bookings: 0, travellers: 0 };
    current.revenue += booking.amount ?? 0;
    current.bookings += 1;
    current.travellers += booking.travellers;
    destinationStats.set(label, current);
  }
  const topDestinations = [...destinationStats.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 10);

  // 5. Enquiry Report rows — counts above

  // 6. Discount Usage Report rows
  const discountStats = new Map<string, { label: string; code?: string; bookings: number; discount: number; revenue: number }>();
  for (const booking of activeBookings) {
    if (!booking.discountAmount) continue;
    const code = booking.discountCode;
    const key = code || booking.discountName || "Automatic offer";
    const current = discountStats.get(key) ?? {
      label: booking.discountName || code || "Discount",
      code,
      bookings: 0,
      discount: 0,
      revenue: 0,
    };
    current.bookings += 1;
    current.discount += booking.discountAmount;
    current.revenue += booking.amount ?? 0;
    discountStats.set(key, current);
  }
  const topDiscounts = [...discountStats.values()].sort((a, b) => b.discount - a.discount).slice(0, 10);

  // 7. Traveller Origin Report rows
  const originStats = new Map<string, { label: string; bookings: number; travellers: number }>();
  for (const booking of activeBookings) {
    const label = booking.originState?.trim() || "Not provided";
    const current = originStats.get(label) ?? { label, bookings: 0, travellers: 0 };
    current.bookings += 1;
    current.travellers += booking.travellers;
    originStats.set(label, current);
  }
  const topOrigins = [...originStats.values()].sort((a, b) => b.travellers - a.travellers).slice(0, 12);
  const originTravellersTotal = Math.max(1, topOrigins.reduce((sum, item) => sum + item.travellers, 0));

  // 8. Departure Occupancy Report rows
  const today = new Date().toISOString().slice(0, 10);
  const upcomingDepartures = departuresResult.data
    .filter((departure) => departure.startDate >= today)
    .slice(0, 12)
    .map((departure) => {
      const tour = tourMeta.get(departure.tourSlug);
      const booked = Math.max(0, departure.capacity - departure.seatsLeft);
      const percent = departure.capacity ? Math.round((booked / departure.capacity) * 100) : 0;
      return {
        id: departure._id,
        title: tour?.title || departure.tourSlug,
        startDate: departure.startDate,
        capacity: departure.capacity,
        booked,
        seatsLeft: departure.seatsLeft,
        percent,
      };
    });

  return (
    <div className="admin-departure-workspace">
      <AdminPageHeader
        title="Reports"
        description="Table-wise reports for sales, payments, packages, destinations, enquiries, discounts, traveller origins and departures."
      />

      {status.error ? <AdminNotice error={status.error} /> : null}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="admin-editor-help">
          Showing <strong className="font-medium text-(--studio-text)">{activeRange.label}</strong> · all report tables below use this period.
        </p>
        <nav className="inline-flex rounded-full border border-stone-200 bg-white p-1" aria-label="Report period">
          {rangeOptions.map((option) => {
            const active = option.value === activeRange.value;
            return (
              <Link
                key={option.value}
                href={reportsHref(option.value, activeReport?.id)}
                aria-current={active ? "page" : undefined}
                className={
                  active
                    ? "rounded-full bg-(--studio-pine) px-3.5 py-1.5 text-sm font-medium text-white"
                    : "rounded-full px-3.5 py-1.5 text-sm font-medium text-stone-600 transition hover:bg-sand-100"
                }
              >
                {option.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard
          label="Confirmed revenue"
          value={formatINR(confirmedRevenue)}
          detail={`${confirmed.length} confirmed · ${cancelled.length} cancelled`}
          icon={IndianRupee}
          tone="emerald"
        />
        <AdminStatCard
          label="Collected via Razorpay"
          value={formatINR(Math.round(collectedPaise / 100))}
          detail={refundedPaise
            ? `After ${formatINR(Math.round(refundedPaise / 100))} refunds`
            : `${successfulPayments.length} paid ${successfulPayments.length === 1 ? "transaction" : "transactions"}`}
          icon={CreditCard}
          tone="blue"
        />
        <AdminStatCard
          label="Average booking value"
          value={confirmed.length ? formatINR(averageBooking) : "—"}
          detail="Per confirmed booking"
          icon={Ticket}
          tone="gold"
        />
        <AdminStatCard
          label="Travellers booked"
          value={confirmedTravellers}
          detail={`${confirmed.length} confirmed · ${pending.length} pending (${formatINR(pendingValue)})`}
          icon={Users}
          tone="navy"
        />
      </div>

      <nav className="mt-4 rounded-xl border border-stone-200 bg-white p-4" aria-label="Report directory">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Report names · click to open</p>
          {activeReport ? (
            <Link href={reportsHref(activeRange.value)} className="admin-text-action text-sm">
              All reports
            </Link>
          ) : null}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            href={reportsHref(activeRange.value)}
            aria-current={!activeReport ? "page" : undefined}
            className={
              !activeReport
                ? "inline-flex items-center gap-2 rounded-full border border-(--studio-pine) bg-(--studio-pine) px-3 py-1.5 text-sm font-medium text-white"
                : "inline-flex items-center gap-2 rounded-full border border-stone-200 bg-sand-50 px-3 py-1.5 text-sm font-medium text-(--studio-text) transition hover:border-(--studio-rule) hover:bg-(--studio-pine-wash)"
            }
          >
            All reports
          </Link>
          {reportDirectory.map((report, index) => {
            const active = activeReport?.id === report.id;
            return (
              <Link
                key={report.id}
                href={reportsHref(activeRange.value, report.id)}
                aria-current={active ? "page" : undefined}
                className={
                  active
                    ? "inline-flex items-center gap-2 rounded-full border border-(--studio-pine) bg-(--studio-pine) px-3 py-1.5 text-sm font-medium text-white"
                    : "inline-flex items-center gap-2 rounded-full border border-stone-200 bg-sand-50 px-3 py-1.5 text-sm font-medium text-(--studio-text) transition hover:border-(--studio-rule) hover:bg-(--studio-pine-wash)"
                }
              >
                <span className={`text-xs font-semibold ${active ? "text-white/80" : "text-stone-500"}`}>{index + 1}.</span>
                {report.name}
              </Link>
            );
          })}
        </div>
      </nav>

      <div className="mt-4 space-y-4">
        <ReportPanel
          id="sales-report"
          number={1}
          name="Sales Report"
          detail={`Monthly confirmed bookings and revenue · ${activeRange.label.toLowerCase()}`}
          hidden={Boolean(activeReport && activeReport.id !== "sales-report")}
        >
          <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="Sales Report">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="bg-sand-50/60 text-stone-500">
                  <th className={th}>Month</th>
                  <th className={`${th} ${num}`}>Confirmed bookings</th>
                  <th className={`${th} ${num}`}>Confirmed revenue</th>
                  <th className={`${th} ${num}`}>Average booking value</th>
                  <th className={`${th} ${num}`}>Share of period revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {monthly.map((item) => (
                  <tr key={item.key}>
                    <td className={`${td} font-medium text-(--studio-text)`}>{item.label}</td>
                    <td className={`${td} ${num}`}>{item.bookings}</td>
                    <td className={`${td} ${num}`}>{formatINR(item.revenue)}</td>
                    <td className={`${td} ${num}`}>{item.bookings ? formatINR(Math.round(item.revenue / item.bookings)) : "—"}</td>
                    <td className={`${td} ${num}`}>
                      {item.revenue ? `${Math.round((item.revenue / monthlyRevenueTotal) * 100)}%` : "0%"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ReportPanel>

        <ReportPanel
          id="payments-report"
          number={2}
          name="Payments Report"
          detail={`Razorpay collections, methods and statuses · ${activeRange.label.toLowerCase()}`}
          hidden={Boolean(activeReport && activeReport.id !== "payments-report")}
        >
          <div className="grid gap-0 xl:grid-cols-2 xl:divide-x xl:divide-stone-200">
            <div>
              <div className="border-b border-stone-200 px-5 py-3">
                <h3 className="text-sm font-medium text-(--studio-text)">Collected by payment method</h3>
              </div>
              <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="Payments by method">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="bg-sand-50/60 text-stone-500">
                      <th className={th}>Payment method</th>
                      <th className={`${th} ${num}`}>Transactions</th>
                      <th className={`${th} ${num}`}>Net collected</th>
                      <th className={`${th} ${num}`}>Share</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {methods.length ? methods.map(([method, stat]) => (
                      <tr key={method}>
                        <td className={`${td} font-medium text-(--studio-text)`}>{methodLabels[method] ?? method}</td>
                        <td className={`${td} ${num}`}>{stat.count}</td>
                        <td className={`${td} ${num}`}>{formatINR(Math.round(stat.amount / 100))}</td>
                        <td className={`${td} ${num}`}>{Math.round((stat.amount / totalMethodAmount) * 100)}%</td>
                      </tr>
                    )) : <TableEmpty colSpan={4}>No paid transactions in this period.</TableEmpty>}
                  </tbody>
                </table>
              </div>
            </div>
            <div>
              <div className="border-y border-stone-200 px-5 py-3 xl:border-t-0">
                <h3 className="text-sm font-medium text-(--studio-text)">Transactions by status</h3>
              </div>
              <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="Payments by status">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="bg-sand-50/60 text-stone-500">
                      <th className={th}>Status</th>
                      <th className={`${th} ${num}`}>Transactions</th>
                      <th className={`${th} ${num}`}>Transaction value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {statusBreakdown.length ? statusBreakdown.map(([value, stat]) => (
                      <tr key={value}>
                        <td className={td}>
                          <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${paymentStatusTones[value] ?? "bg-stone-100 text-stone-600"}`}>
                            {paymentStatusLabels[value] ?? value}
                          </span>
                        </td>
                        <td className={`${td} ${num}`}>{stat.count}</td>
                        <td className={`${td} ${num}`}>{formatINR(Math.round(stat.amount / 100))}</td>
                      </tr>
                    )) : <TableEmpty colSpan={3}>No Razorpay transactions logged in this period.</TableEmpty>}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </ReportPanel>

        <ReportPanel
          id="packages-report"
          number={3}
          name="Package Performance Report"
          detail={`Top packages by confirmed revenue · ${activeRange.label.toLowerCase()}`}
          hidden={Boolean(activeReport && activeReport.id !== "packages-report")}
        >
          <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="Package Performance Report">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="bg-sand-50/60 text-stone-500">
                  <th className={th}>Rank</th>
                  <th className={th}>Package name</th>
                  <th className={`${th} ${num}`}>Confirmed bookings</th>
                  <th className={`${th} ${num}`}>Travellers</th>
                  <th className={`${th} ${num}`}>Revenue</th>
                  <th className={`${th} ${num}`}>Average booking value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {topPackages.length ? topPackages.map((item, index) => (
                  <tr key={item.slug}>
                    <td className={`${td} text-stone-500`}>{index + 1}</td>
                    <td className={`${td} font-medium text-(--studio-text)`}>
                      {item.tourId ? (
                        <Link href={`/admin/tours/${item.tourId}`} className="hover:underline">{item.label}</Link>
                      ) : item.label}
                    </td>
                    <td className={`${td} ${num}`}>{item.bookings}</td>
                    <td className={`${td} ${num}`}>{item.travellers}</td>
                    <td className={`${td} ${num}`}>{formatINR(item.revenue)}</td>
                    <td className={`${td} ${num}`}>{formatINR(Math.round(item.revenue / item.bookings))}</td>
                  </tr>
                )) : <TableEmpty colSpan={6}>No confirmed package sales in this period.</TableEmpty>}
              </tbody>
            </table>
          </div>
        </ReportPanel>

        <ReportPanel
          id="destinations-report"
          number={4}
          name="Destination Performance Report"
          detail={`Confirmed sales grouped by destination · ${activeRange.label.toLowerCase()}`}
          hidden={Boolean(activeReport && activeReport.id !== "destinations-report")}
        >
          <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="Destination Performance Report">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="bg-sand-50/60 text-stone-500">
                  <th className={th}>Rank</th>
                  <th className={th}>Destination</th>
                  <th className={`${th} ${num}`}>Confirmed bookings</th>
                  <th className={`${th} ${num}`}>Travellers</th>
                  <th className={`${th} ${num}`}>Revenue</th>
                  <th className={`${th} ${num}`}>Share of revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {topDestinations.length ? topDestinations.map((item, index) => (
                  <tr key={item.label}>
                    <td className={`${td} text-stone-500`}>{index + 1}</td>
                    <td className={`${td} font-medium text-(--studio-text)`}>{item.label}</td>
                    <td className={`${td} ${num}`}>{item.bookings}</td>
                    <td className={`${td} ${num}`}>{item.travellers}</td>
                    <td className={`${td} ${num}`}>{formatINR(item.revenue)}</td>
                    <td className={`${td} ${num}`}>
                      {confirmedRevenue ? `${Math.round((item.revenue / confirmedRevenue) * 100)}%` : "0%"}
                    </td>
                  </tr>
                )) : <TableEmpty colSpan={6}>No destination sales in this period.</TableEmpty>}
              </tbody>
            </table>
          </div>
        </ReportPanel>

        <ReportPanel
          id="enquiries-report"
          number={5}
          name="Enquiry Report"
          detail={`Enquiry pipeline · ${periodEnquiries.length} total · ${activeRange.label.toLowerCase()}`}
          hidden={Boolean(activeReport && activeReport.id !== "enquiries-report")}
        >
          <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="Enquiry Report">
            <table className="w-full min-w-[480px] text-left text-sm">
              <thead>
                <tr className="bg-sand-50/60 text-stone-500">
                  <th className={th}>Enquiry status</th>
                  <th className={`${th} ${num}`}>Enquiries</th>
                  <th className={`${th} ${num}`}>Share of enquiries</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {periodEnquiries.length ? (["new", "contacted", "closed"] as const).map((value) => (
                  <tr key={value}>
                    <td className={`${td} font-medium text-(--studio-text)`}>{enquiryStatusLabels[value]}</td>
                    <td className={`${td} ${num}`}>{enquiryCounts[value]}</td>
                    <td className={`${td} ${num}`}>{Math.round((enquiryCounts[value] / periodEnquiries.length) * 100)}%</td>
                  </tr>
                )) : <TableEmpty colSpan={3}>No enquiries in this period.</TableEmpty>}
              </tbody>
            </table>
          </div>
        </ReportPanel>

        <ReportPanel
          id="discounts-report"
          number={6}
          name="Discount Usage Report"
          detail={`Savings given by discount code or offer · ${activeRange.label.toLowerCase()}`}
          hidden={Boolean(activeReport && activeReport.id !== "discounts-report")}
        >
          <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="Discount Usage Report">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="bg-sand-50/60 text-stone-500">
                  <th className={th}>Discount name</th>
                  <th className={th}>Code</th>
                  <th className={`${th} ${num}`}>Bookings used</th>
                  <th className={`${th} ${num}`}>Discount given</th>
                  <th className={`${th} ${num}`}>Booking revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {topDiscounts.length ? topDiscounts.map((item) => (
                  <tr key={item.code ?? item.label}>
                    <td className={`${td} font-medium text-(--studio-text)`}>{item.label}</td>
                    <td className={`${td} font-mono text-xs`}>{item.code || "Automatic"}</td>
                    <td className={`${td} ${num}`}>{item.bookings}</td>
                    <td className={`${td} ${num}`}>– {formatINR(item.discount)}</td>
                    <td className={`${td} ${num}`}>{formatINR(item.revenue)}</td>
                  </tr>
                )) : <TableEmpty colSpan={5}>No discounts used in this period.</TableEmpty>}
              </tbody>
            </table>
          </div>
        </ReportPanel>

        <ReportPanel
          id="origins-report"
          number={7}
          name="Traveller Origin Report"
          detail={`Where guests are travelling from · ${activeRange.label.toLowerCase()}`}
          hidden={Boolean(activeReport && activeReport.id !== "origins-report")}
        >
          <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="Traveller Origin Report">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="bg-sand-50/60 text-stone-500">
                  <th className={th}>Origin state</th>
                  <th className={`${th} ${num}`}>Bookings</th>
                  <th className={`${th} ${num}`}>Travellers</th>
                  <th className={`${th} ${num}`}>Share of travellers</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {topOrigins.length ? topOrigins.map((item) => (
                  <tr key={item.label}>
                    <td className={`${td} font-medium text-(--studio-text)`}>{item.label}</td>
                    <td className={`${td} ${num}`}>{item.bookings}</td>
                    <td className={`${td} ${num}`}>{item.travellers}</td>
                    <td className={`${td} ${num}`}>{Math.round((item.travellers / originTravellersTotal) * 100)}%</td>
                  </tr>
                )) : <TableEmpty colSpan={4}>No traveller origin data in this period.</TableEmpty>}
              </tbody>
            </table>
          </div>
        </ReportPanel>

        <ReportPanel
          id="departures-report"
          number={8}
          name="Departure Occupancy Report"
          detail="Upcoming departures — capacity, seats booked and seats remaining"
          hidden={Boolean(activeReport && activeReport.id !== "departures-report")}
        >
          <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="Departure Occupancy Report">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="bg-sand-50/60 text-stone-500">
                  <th className={th}>Departure date</th>
                  <th className={th}>Package name</th>
                  <th className={`${th} ${num}`}>Capacity</th>
                  <th className={`${th} ${num}`}>Booked seats</th>
                  <th className={`${th} ${num}`}>Seats left</th>
                  <th className={`${th} ${num}`}>Occupancy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {upcomingDepartures.length ? upcomingDepartures.map((item) => (
                  <tr key={item.id}>
                    <td className={`${td} whitespace-nowrap`}>
                      <Link href={`/admin/departures/${item.id}`} className="admin-data-link">
                        {dateLabel.format(new Date(`${item.startDate}T00:00:00Z`))}
                      </Link>
                    </td>
                    <td className={`${td} font-medium text-(--studio-text)`}>{item.title}</td>
                    <td className={`${td} ${num}`}>{item.capacity}</td>
                    <td className={`${td} ${num}`}>{item.booked}</td>
                    <td className={`${td} ${num}`}>{item.seatsLeft}</td>
                    <td className={`${td} ${num} font-semibold`}>{item.percent}%</td>
                  </tr>
                )) : <TableEmpty colSpan={6}>No upcoming departures scheduled.</TableEmpty>}
              </tbody>
            </table>
          </div>
        </ReportPanel>
      </div>

      <p className="mt-5 text-xs font-medium text-stone-500">
        Report generated {dateTimeLabel.format(new Date())}. Revenue uses confirmed bookings; online collection uses captured Razorpay payments net of refunds.
      </p>
    </div>
  );
}
