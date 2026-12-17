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

function excelCell(value: string, styleId?: string) {
  const style = styleId ? ` ss:StyleID="${styleId}"` : "";
  return `<Cell${style}><Data ss:Type="String">${xml(value)}</Data></Cell>`;
}

function buildExcel(report: Awaited<ReturnType<typeof loadReportBundle>>["sections"][number], rangeLabel: string, generatedAt: number) {
  const rows: string[] = [];
  const addRow = (values: string[], styleId?: string, attributes = "") => {
    rows.push(`<Row${attributes}>${values.map((value) => excelCell(value, styleId)).join("")}</Row>`);
  };

  // Widen every column to fit its longest value (capped, with wrapping).
  const columnCount = Math.max(1, ...report.tables.map((table) => table.columns.length));
  const widths = Array.from({ length: columnCount }, (_, columnIndex) => {
    let longest = 12;
    for (const table of report.tables) {
      const header = table.columns[columnIndex]?.label;
      if (header) longest = Math.max(longest, header.length);
      for (const row of table.rows) {
        const value = row[columnIndex];
        if (value) longest = Math.max(longest, ...value.split("\n").map((part) => part.length));
      }
    }
    return Math.min(360, Math.max(110, longest * 7.5 + 40));
  });

  addRow([`Hidden Miles · ${report.name}`], "Title");
  addRow([report.detail], "Subtitle");
  addRow([`Period: ${rangeLabel}`, `Generated: ${new Date(generatedAt).toLocaleString("en-IN")}`], "Subtitle");
  addRow([]);
  for (const table of report.tables) {
    if (table.title) addRow([table.title], "Section");
    addRow(table.columns.map((column) => column.label), "Header", ' ss:Height="26" ss:AutoFitHeight="0"');
    for (const row of table.rows) addRow(row, "Data", ' ss:AutoFitHeight="1"');
    if (!table.rows.length) addRow(["No records for this period."], "Data");
    addRow([]);
  }
  const columns = widths
    .map((width) => `<Column ss:AutoFitWidth="0" ss:Width="${Math.round(width)}"/>`)
    .join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal">
   <Font ss:FontName="Arial" ss:Size="10" ss:Color="#1F2A24"/>
   <Alignment ss:Vertical="Center" ss:WrapText="1"/>
  </Style>
  <Style ss:ID="Title">
   <Font ss:FontName="Arial" ss:Size="16" ss:Bold="1" ss:Color="#0B2735"/>
  </Style>
  <Style ss:ID="Subtitle">
   <Font ss:FontName="Arial" ss:Size="10" ss:Color="#5B665F"/>
  </Style>
  <Style ss:ID="Section">
   <Font ss:FontName="Arial" ss:Size="11" ss:Bold="1" ss:Color="#0B2735"/>
  </Style>
  <Style ss:ID="Header">
   <Font ss:FontName="Arial" ss:Size="10" ss:Bold="1" ss:Color="#0B2735"/>
   <Interior ss:Color="#F3EEE2" ss:Pattern="Solid"/>
   <Alignment ss:Vertical="Center" ss:WrapText="1" ss:Indent="1"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#D5CCB8"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E4DDCC"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E4DDCC"/>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E4DDCC"/>
   </Borders>
  </Style>
  <Style ss:ID="Data">
   <Font ss:FontName="Arial" ss:Size="10" ss:Color="#1F2A24"/>
   <Alignment ss:Vertical="Center" ss:WrapText="1" ss:Indent="1"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E4DDCC"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E4DDCC"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E4DDCC"/>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E4DDCC"/>
   </Borders>
  </Style>
 </Styles>
 <Worksheet ss:Name="${xml(report.name.slice(0, 31))}">
  <Table ss:DefaultRowHeight="20">
   ${columns}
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
