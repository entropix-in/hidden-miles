import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import type { ReportSection } from "@/lib/reports";

const color = { ink: "#1F2A24", muted: "#5B665F", rule: "#C9D1CB", pine: "#255943", wash: "#EEF3EF" };

const s = StyleSheet.create({
  page: { paddingTop: 32, paddingBottom: 40, paddingHorizontal: 32, fontFamily: "Helvetica", fontSize: 8.5, color: color.ink },
  brand: { fontFamily: "Helvetica-Bold", fontSize: 8, color: color.pine, letterSpacing: 1.1, textTransform: "uppercase" },
  title: { fontFamily: "Helvetica-Bold", fontSize: 18, marginTop: 4 },
  sub: { fontSize: 9.5, color: color.muted, marginTop: 3 },
  meta: { fontSize: 8, color: color.muted, marginTop: 2 },
  h2: { fontFamily: "Helvetica-Bold", fontSize: 11, marginTop: 16, marginBottom: 5 },
  table: { marginTop: 4, borderWidth: 1, borderColor: color.rule, borderRadius: 3 },
  row: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: color.rule },
  lastRow: { borderBottomWidth: 0 },
  headRow: { backgroundColor: color.wash },
  cell: { flex: 1, paddingVertical: 5, paddingHorizontal: 5, fontSize: 8 },
  headCell: { fontFamily: "Helvetica-Bold", fontSize: 7, color: color.muted, textTransform: "uppercase" },
  right: { textAlign: "right" },
  empty: { padding: 10, color: color.muted, fontSize: 8.5 },
  footer: { position: "absolute", bottom: 18, left: 32, right: 32, flexDirection: "row", justifyContent: "space-between", fontSize: 7.5, color: color.muted },
});

const generatedFormatter = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

export function ReportPdfDocument({
  report,
  rangeLabel,
  generatedAt,
}: {
  report: ReportSection;
  rangeLabel: string;
  generatedAt: number;
}) {
  return (
    <Document title={`${report.name} · Hidden Miles`} author="Hidden Miles">
      <Page size="A4" orientation="landscape" style={s.page}>
        <Text style={s.brand}>Hidden Miles · Reports</Text>
        <Text style={s.title}>{report.name}</Text>
        <Text style={s.sub}>{report.detail}</Text>
        <Text style={s.meta}>Period: {rangeLabel} · Generated {generatedFormatter.format(new Date(generatedAt))}</Text>

        {report.tables.map((table, tableIndex) => (
          <View key={table.key}>
            {table.title ? <Text style={s.h2}>{table.title}</Text> : <Text style={s.h2}>Table {tableIndex + 1}</Text>}
            <View style={s.table}>
              <View style={[s.row, s.headRow]} fixed>
                {table.columns.map((column, index) => (
                  <Text
                    key={`${table.key}-head-${index}`}
                    style={[s.cell, s.headCell, column.align === "right" ? s.right : {}]}
                  >
                    {column.label}
                  </Text>
                ))}
              </View>
              {table.rows.length ? table.rows.map((row, rowIndex) => (
                <View
                  key={`${table.key}-row-${rowIndex}`}
                  style={[s.row, rowIndex === table.rows.length - 1 ? s.lastRow : {}]}
                  wrap={false}
                >
                  {row.map((value, cellIndex) => (
                    <Text
                      key={`${table.key}-cell-${rowIndex}-${cellIndex}`}
                      style={[s.cell, table.columns[cellIndex]?.align === "right" ? s.right : {}]}
                    >
                      {value || "—"}
                    </Text>
                  ))}
                </View>
              )) : <Text style={s.empty}>No records for this period.</Text>}
            </View>
          </View>
        ))}

        <View style={s.footer} fixed>
          <Text>Hidden Miles Holidays Pvt. Ltd. · {report.name}</Text>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}

export async function renderReportPdf(input: { report: ReportSection; rangeLabel: string; generatedAt: number }) {
  return renderToBuffer(<ReportPdfDocument {...input} />);
}
