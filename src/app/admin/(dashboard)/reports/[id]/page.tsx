import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download } from "lucide-react";
import { AdminNotice, AdminPageHeader, DatabaseSetupNotice } from "@/components/admin/admin-ui";
import { findReport, loadReportBundle } from "@/lib/reports";
import { exportHref, ReportRangeNav, ReportTableBlock, reportsHref } from "../report-ui";

export const dynamic = "force-dynamic";

export default async function AdminReportPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const meta = findReport(id);
  if (!meta) notFound();

  const bundle = await loadReportBundle(query.range);
  const rangeValue = bundle.range.value;
  const back = (
    <Link href={reportsHref(rangeValue)} className="admin-data-link mb-3 inline-flex">
      <ArrowLeft size={16} aria-hidden /> Back to reports
    </Link>
  );

  if (!bundle.configured) {
    return (
      <div>
        {back}
        <AdminPageHeader title={meta.name} description={meta.summary} />
        <DatabaseSetupNotice configured={false} error={bundle.error} />
      </div>
    );
  }

  const section = bundle.sections.find((item) => item.id === meta.id);
  if (!section) notFound();

  return (
    <div className="admin-departure-workspace">
      {back}
      <AdminPageHeader
        title={section.name}
        description={section.detail}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ReportRangeNav rangeValue={rangeValue} reportId={meta.id} />
            <nav className="inline-flex rounded-full border border-stone-200 bg-white p-1" aria-label="Download report">
              {(["excel", "pdf"] as const).map((format) => (
                <a
                  key={format}
                  href={exportHref(meta.id, rangeValue, format)}
                  className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium text-stone-600 transition hover:bg-sand-100"
                >
                  <Download size={14} aria-hidden /> {format === "excel" ? "Excel" : "PDF"}
                </a>
              ))}
            </nav>
          </div>
        }
      />

      {bundle.error ? <AdminNotice error={bundle.error} /> : null}

      <div className="space-y-4">
        {section.tables.map((table) => (
          <section key={table.key} className="overflow-hidden rounded-xl border border-stone-200 bg-white">
            <ReportTableBlock table={table} params={query} path={`/admin/reports/${meta.id}`} />
          </section>
        ))}
      </div>

    </div>
  );
}
