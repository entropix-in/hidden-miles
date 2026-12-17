import { hasAdminSession } from "@/lib/admin-auth";
import { findReport, loadReportBundle } from "@/lib/reports";
import { renderReportPdf } from "@/components/pdf/report-document";

export const runtime = "nodejs";

function xml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function excelCell(value: string) {
  return `<Cell><Data ss:Type="String">${xml(value)}</Data></Cell>`;
}

function buildExcel(report: Awaited<ReturnType<typeof loadReportBundle>>["sections"][number], rangeLabel: string, generatedAt: number) {
  const rows: string[] = [];
  const addRow = (values: string[]) => rows.push(`<Row>${values.map(excelCell).join("")}</Row>`);
  addRow([`Hidden Miles · ${report.name}`]);
  addRow([report.detail]);
  addRow([`Period: ${rangeLabel}`, `Generated: ${new Date(generatedAt).toLocaleString("en-IN")}`]);
  addRow([]);
  for (const table of report.tables) {
    if (table.title) addRow([table.title]);
    addRow(table.columns.map((column) => column.label));
    for (const row of table.rows) addRow(row);
    if (!table.rows.length) addRow(["No records for this period."]);
    addRow([]);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal"><Font ss:FontName="Arial" ss:Size="10"/></Style>
 </Styles>
 <Worksheet ss:Name="${xml(report.name.slice(0, 31))}">
  <Table>
   ${rows.join("\n   ")}
  </Table>
 </Worksheet>
</Workbook>`;
}

export async function GET(request: Request) {
  if (!(await hasAdminSession())) return new Response("Sign in to export reports.", { status: 401 });

  const url = new URL(request.url);
  const reportMeta = findReport(url.searchParams.get("report") ?? undefined);
  const format = url.searchParams.get("format");
  if (!reportMeta) return new Response("Report not found.", { status: 404 });
  if (format !== "excel" && format !== "pdf") return new Response("Unsupported export format.", { status: 400 });

  const bundle = await loadReportBundle(url.searchParams.get("range") ?? undefined);
  if (!bundle.configured) return new Response("Reports are not available without a configured database.", { status: 503 });
  const report = bundle.sections.find((section) => section.id === reportMeta.id);
  if (!report) return new Response("Report not found.", { status: 404 });

  const filename = `${report.id}-${bundle.range.value}`;
  if (format === "excel") {
    const workbook = buildExcel(report, bundle.range.label, bundle.generatedAt);
    return new Response(workbook, {
      headers: {
        "Content-Type": "application/vnd.ms-excel; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}.xls"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const pdf = await renderReportPdf({
    report,
    rangeLabel: bundle.range.label,
    generatedAt: bundle.generatedAt,
  });
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
