import { AdminSortHeader } from "@/components/admin/admin-table-sort";
import { tableSort } from "@/lib/table-sort";
import Link from "next/link";
import { AdminListPagination, adminPageNumber } from "@/components/admin/admin-list-pagination";
import { reportRangeOptions, type ReportId, type ReportRangeValue, type ReportTable } from "@/lib/reports";

const pageSize = 12;
const th = "px-4 py-2.5 font-medium first:pl-5 last:pr-5";
const td = "px-4 py-3 first:pl-5 last:pr-5";
const num = "text-right tabular-nums";

export function reportsHref(rangeValue: string, reportId?: string) {
  const base = reportId ? `/admin/reports/${reportId}` : "/admin/reports";
  return rangeValue !== "12m" ? `${base}?range=${rangeValue}` : base;
}

export function exportHref(reportId: ReportId, rangeValue: ReportRangeValue, format: "excel" | "pdf") {
  const query = new URLSearchParams({ report: reportId, range: rangeValue, format });
  return `/admin/reports/export?${query}`;
}

/** Report cells are formatted text, so read amounts and dates back out of them. */
function sortValue(cell = "") {
  const number = cell.replace(/[₹,%\s]/g, "").replace(/^–/, "-");
  if (/^-?\d+(\.\d+)?$/.test(number)) return Number(number);
  if (/^\d{1,2} \w{3,4} \d{4}$/.test(cell)) return Date.parse(cell.replace("Sept", "Sep"));
  return cell === "—" ? "" : cell;
}

export function ReportTableBlock({
  table,
  params,
  path,
}: {
  table: ReportTable;
  path: string;
  params: Record<string, string | string[] | undefined>;
}) {
  const sorting = tableSort({
    path, params, param: `sort_${table.key}`, pageParam: `page_${table.key}`,
    columns: Object.fromEntries(table.columns.map((column, index) =>
      [String(index), { label: column.label, value: (row: string[]) => sortValue(row[index]) }])),
  });
  const lastPage = Math.max(1, Math.ceil(table.rows.length / pageSize));
  const page = adminPageNumber(params[`page_${table.key}`], lastPage);
  const visible = sorting.sort(table.rows).slice((page - 1) * pageSize, page * pageSize);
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
                <AdminSortHeader key={`${table.key}-head-${index}`} sorting={sorting} column={String(index)}
                  className={`${th} ${column.align === "right" ? num : ""}`} />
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
          path={path}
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


export function ReportRangeNav({ rangeValue, reportId }: { rangeValue: ReportRangeValue; reportId?: ReportId }) {
  return (
    <nav className="inline-flex rounded-full border border-stone-200 bg-white p-1" aria-label="Report period">
      {reportRangeOptions.map((option) => {
        const active = option.value === rangeValue;
        return (
          <Link
            key={option.value}
            href={reportsHref(option.value, reportId)}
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
  );
}
