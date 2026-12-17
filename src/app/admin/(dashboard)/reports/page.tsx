import Link from "next/link";
import { CreditCard, Download, IndianRupee, Ticket, Users } from "lucide-react";
import {
  AdminNotice,
  AdminPageHeader,
  AdminStatCard,
  DatabaseSetupNotice,
} from "@/components/admin/admin-ui";
import { AdminListPagination, adminPageNumber } from "@/components/admin/admin-list-pagination";
import {
  findReport,
  loadReportBundle,
  reportDirectory,
  reportRangeOptions,
  type ReportId,
  type ReportRangeValue,
  type ReportTable,
} from "@/lib/reports";
import { formatINR } from "@/lib/utils";

export const dynamic = "force-dynamic";

const pageSize = 12;
const dateTimeLabel = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

const th = "px-4 py-2.5 font-medium first:pl-5 last:pr-5";
const td = "px-4 py-3 first:pl-5 last:pr-5";
const num = "text-right tabular-nums";

function reportsHref(rangeValue: string, reportId?: string) {
  const query = new URLSearchParams();
  if (rangeValue !== "12m") query.set("range", rangeValue);
  if (reportId) query.set("report", reportId);
  return query.size ? `/admin/reports?${query}` : "/admin/reports";
}

function exportHref(reportId: ReportId, rangeValue: ReportRangeValue, format: "excel" | "pdf") {
  const query = new URLSearchParams({ report: reportId, range: rangeValue, format });
  return `/admin/reports/export?${query}`;
}

function ReportPanel({
  id,
  number,
  name,
  detail,
  rangeValue,
  hidden = false,
  children,
}: {
  id: ReportId;
  number: number;
  name: string;
  detail: string;
  rangeValue: ReportRangeValue;
  hidden?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section id={id} hidden={hidden} className="scroll-mt-24 rounded-xl border border-stone-200 bg-white">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-200 px-5 py-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
            Report {number} · {name}
          </p>
          <h2 className="mt-1 text-base font-medium text-(--studio-text)">{name}</h2>
          <p className="mt-1 text-sm text-stone-500">{detail}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a href={exportHref(id, rangeValue, "excel")} className="btn-outline text-sm">
            <Download size={14} aria-hidden /> Excel
          </a>
          <a href={exportHref(id, rangeValue, "pdf")} className="btn-outline text-sm">
            <Download size={14} aria-hidden /> PDF
          </a>
        </div>
      </div>
      {children}
    </section>
  );
}

function ReportTableBlock({
  table,
  params,
}: {
  table: ReportTable;
  params: Record<string, string | string[] | undefined>;
}) {
  const lastPage = Math.max(1, Math.ceil(table.rows.length / pageSize));
  const page = adminPageNumber(params[`page_${table.key}`], lastPage);
  const visible = table.rows.slice((page - 1) * pageSize, page * pageSize);
  const filters = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string" && value && key !== `page_${table.key}` && key !== "page") {
      filters.set(key, value);
    }
  }

  return (
    <div>
      {table.title ? (
        <div className="border-b border-stone-200 px-5 py-3">
          <h3 className="text-sm font-medium text-(--studio-text)">{table.title}</h3>
        </div>
      ) : null}
      <div className="admin-table-scroll" tabIndex={0} role="region" aria-label={table.title ?? "Report table"}>
        <table className="w-full text-left text-sm" style={{ minWidth: `${Math.max(520, table.columns.length * 150)}px` }}>
          <thead>
            <tr className="bg-sand-50/60 text-stone-500">
              {table.columns.map((column, index) => (
                <th key={`${table.key}-head-${index}`} className={`${th} ${column.align === "right" ? num : ""}`}>
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {visible.length ? visible.map((row, rowIndex) => (
              <tr key={`${table.key}-row-${rowIndex}`}>
                {row.map((value, cellIndex) => (
                  <td
                    key={`${table.key}-cell-${rowIndex}-${cellIndex}`}
                    className={`${td} ${table.columns[cellIndex]?.align === "right" ? num : ""} ${
                      cellIndex === 0 ? "font-medium text-(--studio-text)" : ""
                    }`}
                  >
                    {value || "—"}
                  </td>
                ))}
              </tr>
            )) : (
              <tr>
                <td colSpan={table.columns.length} className="px-5 py-8 text-center text-sm text-stone-500">
                  No records for this period.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {table.rows.length > pageSize ? (
        <AdminListPagination
          path="/admin/reports"
          filters={filters}
          page={page}
          total={table.rows.length}
          pageSize={pageSize}
          pageParam={`page_${table.key}`}
        />
      ) : null}
    </div>
  );
}

export default async function AdminReportsPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const bundle = await loadReportBundle(params.range);
  const activeReport = findReport(params.report);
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
        description="Table-wise reports with pagination (12 records per page), Excel and PDF downloads."
      />

      {bundle.error ? <AdminNotice error={bundle.error} /> : null}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="admin-editor-help">
          Showing <strong className="font-medium text-(--studio-text)">{bundle.range.label}</strong> · all report tables below use this period.
        </p>
        <nav className="inline-flex rounded-full border border-stone-200 bg-white p-1" aria-label="Report period">
          {reportRangeOptions.map((option) => {
            const active = option.value === rangeValue;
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
          value={formatINR(stats.confirmedRevenue)}
          detail={`${stats.confirmedCount} confirmed · ${stats.cancelledCount} cancelled`}
          icon={IndianRupee}
          tone="emerald"
        />
        <AdminStatCard
          label="Collected via Razorpay"
          value={formatINR(Math.round(stats.collectedPaise / 100))}
          detail={stats.refundedPaise
            ? `After ${formatINR(Math.round(stats.refundedPaise / 100))} refunds`
            : `${stats.successfulPayments} paid ${stats.successfulPayments === 1 ? "transaction" : "transactions"}`}
          icon={CreditCard}
          tone="blue"
        />
        <AdminStatCard
          label="Average booking value"
          value={stats.confirmedCount ? formatINR(stats.averageBooking) : "—"}
          detail="Per confirmed booking"
          icon={Ticket}
          tone="gold"
        />
        <AdminStatCard
          label="Travellers booked"
          value={stats.confirmedTravellers}
          detail={`${stats.confirmedCount} confirmed · ${stats.pendingCount} pending (${formatINR(stats.pendingValue)})`}
          icon={Users}
          tone="navy"
        />
      </div>

      <nav className="mt-4 rounded-xl border border-stone-200 bg-white p-4" aria-label="Report directory">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Report names · click to open</p>
          {activeReport ? (
            <Link href={reportsHref(rangeValue)} className="admin-text-action text-sm">
              All reports
            </Link>
          ) : null}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            href={reportsHref(rangeValue)}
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
                href={reportsHref(rangeValue, report.id)}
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
        {bundle.sections.map((section) => (
          <ReportPanel
            key={section.id}
            id={section.id}
            number={section.number}
            name={section.name}
            detail={section.detail}
            rangeValue={rangeValue}
            hidden={Boolean(activeReport && activeReport.id !== section.id)}
          >
            {section.tables.map((table) => (
              <ReportTableBlock key={table.key} table={table} params={params} />
            ))}
          </ReportPanel>
        ))}
      </div>

      <p className="mt-5 text-xs font-medium text-stone-500">
        Report generated {dateTimeLabel.format(new Date(bundle.generatedAt))}. Revenue uses confirmed bookings; online collection uses captured Razorpay payments net of refunds. Pagination shows 12 records per page; downloads include all records for the selected period.
      </p>
    </div>
  );
}
