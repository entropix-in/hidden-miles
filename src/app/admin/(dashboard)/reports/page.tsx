import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BadgePercent,
  BarChart3,
  CalendarRange,
  CreditCard,
  IndianRupee,
  MapPin,
  MessageSquare,
  Package,
  Plane,
  Ticket,
  Users,
  type LucideIcon,
} from "lucide-react";
import {
  AdminNotice,
  AdminPageHeader,
  AdminStatCard,
  DatabaseSetupNotice,
} from "@/components/admin/admin-ui";
import { findReport, loadReportBundle, reportDirectory, type ReportId } from "@/lib/reports";
import { commaJoin } from "@/lib/text";
import { formatINR } from "@/lib/utils";
import { ReportRangeNav, reportsHref } from "./report-ui";

export const dynamic = "force-dynamic";

const reportIcons: Record<ReportId, LucideIcon> = {
  "sales-report": BarChart3,
  "payments-report": CreditCard,
  "packages-report": Package,
  "destinations-report": MapPin,
  "enquiries-report": MessageSquare,
  "discounts-report": BadgePercent,
  "origins-report": Plane,
  "departures-report": CalendarRange,
};

export default async function AdminReportsPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const legacy = findReport(params.report);
  if (legacy) redirect(reportsHref(typeof params.range === "string" ? params.range : "12m", legacy.id));

  const bundle = await loadReportBundle(params.range);
  const rangeValue = bundle.range.value;

  if (!bundle.configured) {
    return (
      <div>
        <AdminPageHeader title="Reports" description="Sales, payments, enquiries and departure performance reports." />
        <DatabaseSetupNotice configured={false} error={bundle.error} />
      </div>
    );
  }

  const { stats } = bundle;

  return (
    <div className="admin-departure-workspace">
      <AdminPageHeader
        title="Reports"
        description="Track sales, payments, enquiries and departures over any period. Open a report to view it in full or download it as Excel or PDF."
        actions={<ReportRangeNav rangeValue={rangeValue} />}
      />

      {bundle.error ? <AdminNotice error={bundle.error} /> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard
          label="Confirmed revenue"
          value={formatINR(stats.confirmedRevenue)}
          detail={commaJoin([`${stats.confirmedCount} confirmed`, `${stats.cancelledCount} cancelled`])}
          icon={IndianRupee}
          tone="emerald"
          trend={bundle.trends.revenue}
          trendLabels={[bundle.trends.labels[0], "Today"]}
        />
        <AdminStatCard
          label="Collected via Razorpay"
          value={formatINR(Math.round(stats.collectedPaise / 100))}
          detail={stats.refundedPaise
            ? `After ${formatINR(Math.round(stats.refundedPaise / 100))} refunds`
            : `${stats.successfulPayments} paid ${stats.successfulPayments === 1 ? "transaction" : "transactions"}`}
          icon={CreditCard}
          tone="blue"
          trend={bundle.trends.collected}
          trendLabels={[bundle.trends.labels[0], "Today"]}
        />
        <AdminStatCard
          label="Average booking value"
          value={stats.confirmedCount ? formatINR(stats.averageBooking) : "—"}
          detail="Per confirmed booking"
          icon={Ticket}
          tone="gold"
          trend={bundle.trends.average}
          trendLabels={[bundle.trends.labels[0], "Today"]}
        />
        <AdminStatCard
          label="Travellers booked"
          value={stats.confirmedTravellers}
          detail={commaJoin([`${stats.confirmedCount} confirmed`, `${stats.pendingCount} pending (${formatINR(stats.pendingValue)})`])}
          icon={Users}
          tone="navy"
          trend={bundle.trends.travellers}
          trendLabels={[bundle.trends.labels[0], "Today"]}
        />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {reportDirectory.map((report) => {
          const Icon = reportIcons[report.id];
          return (
            <Link
              key={report.id}
              href={reportsHref(rangeValue, report.id)}
              className="group flex flex-col rounded-xl border border-stone-200 bg-white p-5 transition hover:border-(--studio-rule) hover:bg-(--studio-pine-wash)"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-(--studio-pine-wash) text-(--studio-pine)">
                <Icon size={18} aria-hidden />
              </span>
              <h2 className="mt-4 text-base font-medium text-(--studio-text)">{report.name}</h2>
              <p className="mt-1 flex-1 text-sm text-stone-500">{report.summary}</p>
              <span className="mt-4 inline-flex items-center justify-end gap-1 text-sm font-medium text-(--studio-pine)">
                View report <ArrowRight size={14} aria-hidden className="transition group-hover:translate-x-0.5" />
              </span>
            </Link>
          );
        })}
      </div>

    </div>
  );
}
