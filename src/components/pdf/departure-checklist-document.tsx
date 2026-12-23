import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { guestLabel } from "@/lib/guests";
import type { BookingAddon } from "@/lib/pricing";

export type ChecklistBooking = {
  id: string;
  name: string;
  phone: string;
  email: string;
  travellers: number;
  children?: number;
  city?: string;
  originCity?: string;
  originState?: string;
  addons?: BookingAddon[];
  notes?: string;
};

export type ChecklistData = {
  tourTitle: string;
  destination: string;
  dateRange: string;
  duration: string;
  departureNote?: string;
  generatedOn: string;
  officePhone: string;
  officeEmail: string;
  bookings: ChecklistBooking[];
};

const color = { ink: "#1F2A24", muted: "#5B665F", rule: "#C9D1CB", pine: "#255943", wash: "#EEF3EF" };

const s = StyleSheet.create({
  page: { paddingTop: 36, paddingBottom: 48, paddingHorizontal: 36, fontFamily: "Helvetica", fontSize: 9.5, color: color.ink },
  brand: { fontFamily: "Helvetica-Bold", fontSize: 9, color: color.pine, letterSpacing: 1.2, textTransform: "uppercase" },
  title: { fontFamily: "Helvetica-Bold", fontSize: 20, marginTop: 4 },
  sub: { fontSize: 11, color: color.muted, marginTop: 3 },
  note: { marginTop: 8, padding: 8, backgroundColor: color.wash, borderRadius: 4 },
  row: { flexDirection: "row" },
  stats: { flexDirection: "row", marginTop: 14, gap: 8 },
  stat: { flex: 1, borderWidth: 1, borderColor: color.rule, borderRadius: 4, padding: 8 },
  statValue: { fontFamily: "Helvetica-Bold", fontSize: 16 },
  statLabel: { fontSize: 8.5, color: color.muted, marginTop: 2 },
  h2: { fontFamily: "Helvetica-Bold", fontSize: 12, marginTop: 18, marginBottom: 6 },
  fill: { flex: 1, borderBottomWidth: 1, borderBottomColor: color.rule, marginLeft: 6, height: 14 },
  label: { color: color.muted },
  th: { fontFamily: "Helvetica-Bold", fontSize: 8, color: color.muted, textTransform: "uppercase" },
  tr: { flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderBottomColor: color.rule, paddingVertical: 6 },
  card: { borderWidth: 1, borderColor: color.rule, borderRadius: 4, padding: 10, marginBottom: 8 },
  cardHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginBottom: 6 },
  cardName: { fontFamily: "Helvetica-Bold", fontSize: 12 },
  field: { flexDirection: "row", marginTop: 3 },
  fieldLabel: { width: 72, color: color.muted },
  box: { width: 10, height: 10, borderWidth: 1, borderColor: color.ink, borderRadius: 1.5 },
  check: { flexDirection: "row", alignItems: "center", gap: 4, marginRight: 12, marginTop: 6 },
  line: { borderBottomWidth: 1, borderBottomColor: color.rule, height: 15 },
  footer: { position: "absolute", bottom: 20, left: 36, right: 36, flexDirection: "row", justifyContent: "space-between", fontSize: 8, color: color.muted },
});

/* Table columns for the roll call, as flex widths. */
const col = { n: 0.35, name: 2.4, phone: 1.6, pax: 0.5, city: 1.3, mark: 0.75 };

function Box() {
  return <View style={s.box} />;
}

function Check({ label }: { label: string }) {
  return <View style={s.check}><Box /><Text>{label}</Text></View>;
}

function Fill({ label }: { label: string }) {
  return <View style={[s.row, { alignItems: "flex-end", flex: 1 }]}><Text style={s.label}>{label}</Text><View style={s.fill} /></View>;
}

function cityCounts(bookings: ChecklistBooking[]) {
  const counts = new Map<string, number>();
  for (const booking of bookings) counts.set(booking.city || "Not set", (counts.get(booking.city || "Not set") ?? 0) + booking.travellers);
  return [...counts].sort((a, b) => b[1] - a[1]);
}

/** Printable roll call for a departure: shared with the driver or on-trip agent. */
export function DepartureChecklistDocument({ data }: { data: ChecklistData }) {
  const travellers = data.bookings.reduce((sum, booking) => sum + booking.travellers, 0);
  const cities = cityCounts(data.bookings);

  return (
    <Document title={`${data.tourTitle} – ${data.dateRange} – checklist`} author="Hidden Miles">
      <Page size="A4" style={s.page}>
        <Text style={s.brand}>Hidden Miles · Departure checklist</Text>
        <Text style={s.title}>{data.tourTitle}</Text>
        <Text style={s.sub}>{data.dateRange} · {data.duration} · {data.destination}</Text>
        {data.departureNote && <View style={s.note}><Text>{data.departureNote}</Text></View>}

        <View style={s.stats}>
          <View style={s.stat}><Text style={s.statValue}>{data.bookings.length}</Text><Text style={s.statLabel}>Confirmed bookings</Text></View>
          <View style={s.stat}><Text style={s.statValue}>{travellers}</Text><Text style={s.statLabel}>Travellers expected</Text></View>
          <View style={[s.stat, { flex: 2 }]}>
            <Text style={[s.statLabel, { marginTop: 0, marginBottom: 3 }]}>Pickup cities</Text>
            {cities.map(([city, count]) => <Text key={city}>{city}: {count} {count === 1 ? "traveller" : "travellers"}</Text>)}
          </View>
        </View>

        <View style={[s.row, { gap: 16, marginTop: 14 }]}>
          <Fill label="Driver / agent" />
          <Fill label="Vehicle no." />
        </View>
        <View style={[s.row, { gap: 16, marginTop: 10 }]}>
          <Fill label="Departure time" />
          <Fill label={`Travellers present (of ${travellers})`} />
        </View>

        <Text style={s.h2}>Roll call</Text>
        <View style={[s.tr, { paddingTop: 0 }]} fixed>
          <Text style={[s.th, { flex: col.n }]}>#</Text>
          <Text style={[s.th, { flex: col.name }]}>Lead traveller</Text>
          <Text style={[s.th, { flex: col.phone }]}>WhatsApp no.</Text>
          <Text style={[s.th, { flex: col.pax }]}>Pax</Text>
          <Text style={[s.th, { flex: col.city }]}>Pickup</Text>
          <Text style={[s.th, { flex: col.mark }]}>Present</Text>
          <Text style={[s.th, { flex: col.mark }]}>Absent</Text>
          <Text style={[s.th, { flex: col.mark }]}>Called</Text>
        </View>
        {data.bookings.map((booking, index) => (
          <View key={booking.id} style={s.tr} wrap={false}>
            <Text style={{ flex: col.n }}>{index + 1}</Text>
            <Text style={{ flex: col.name, fontFamily: "Helvetica-Bold" }}>{booking.name}</Text>
            <Text style={{ flex: col.phone }}>{booking.phone || "—"}</Text>
            <Text style={{ flex: col.pax }}>{guestLabel(booking.travellers, booking.children)}</Text>
            <Text style={{ flex: col.city }}>{booking.city || "—"}</Text>
            <View style={{ flex: col.mark }}><Box /></View>
            <View style={{ flex: col.mark }}><Box /></View>
            <View style={{ flex: col.mark }}><Box /></View>
          </View>
        ))}
        <Text style={[s.label, { marginTop: 8, fontSize: 8.5 }]}>
          If someone is absent, call them and note what they said on their booking card on the next pages.
        </Text>

        <Footer data={data} />
      </Page>

      <Page size="A4" style={s.page}>
        <Text style={s.brand}>{data.tourTitle} · {data.dateRange}</Text>
        <Text style={[s.h2, { marginTop: 6 }]}>Booking details</Text>
        {data.bookings.map((booking, index) => (
          <View key={booking.id} style={s.card} wrap={false}>
            <View style={s.cardHead}>
              <Text style={s.cardName}>{index + 1}. {booking.name}</Text>
              <Text style={s.label}>Booking #{booking.id}</Text>
            </View>
            <View style={s.row}>
              <View style={[s.field, { flex: 1 }]}><Text style={s.fieldLabel}>WhatsApp no.</Text><Text>{booking.phone || "—"}</Text></View>
              <View style={[s.field, { flex: 1 }]}><Text style={s.fieldLabel}>Email</Text><Text>{booking.email}</Text></View>
            </View>
            <View style={s.row}>
              <View style={[s.field, { flex: 1 }]}><Text style={s.fieldLabel}>Travellers</Text><Text>{guestLabel(booking.travellers, booking.children)} booked, on board: ____ / {booking.travellers}</Text></View>
              <View style={[s.field, { flex: 1 }]}><Text style={s.fieldLabel}>Pickup city</Text><Text>{booking.city || "—"}</Text></View>
            </View>
            <View style={s.row}>
              <View style={[s.field, { flex: 1 }]}>
                <Text style={s.fieldLabel}>Travelling from</Text>
                <Text>{[booking.originCity, booking.originState].filter(Boolean).join(", ") || "—"}</Text>
              </View>
            </View>
            {!!booking.addons?.length && (
              <View style={s.field}><Text style={s.fieldLabel}>Add-ons</Text>
                <Text style={{ flex: 1 }}>{booking.addons.map((addon) => `${addon.title} × ${addon.quantity}`).join(", ")}</Text></View>
            )}
            {booking.notes && (
              <View style={s.field}><Text style={s.fieldLabel}>Traveller notes</Text><Text style={{ flex: 1 }}>{booking.notes}</Text></View>
            )}
            <View style={[s.row, { flexWrap: "wrap", marginTop: 4 }]}>
              <Check label="Present" />
              <Check label="Absent" />
              <Check label="Called" />
              <Check label="Reached on call" />
              <Check label="No answer" />
              <Check label="Joining later" />
              <Check label="Not travelling" />
            </View>
            <Text style={[s.label, { marginTop: 6 }]}>Notes from call / on the day</Text>
            <View style={s.line} />
            <View style={s.line} />
          </View>
        ))}

        <View wrap={false} style={{ marginTop: 6 }}>
          <Text style={s.h2}>Sign-off</Text>
          <View style={[s.row, { gap: 16, marginTop: 4 }]}>
            <Fill label="Travellers on board" />
            <Fill label="Time" />
          </View>
          <View style={[s.row, { gap: 16, marginTop: 14 }]}>
            <Fill label="Driver signature" />
            <Fill label="Agent signature" />
          </View>
        </View>

        <Footer data={data} />
      </Page>
    </Document>
  );
}

function Footer({ data }: { data: ChecklistData }) {
  return (
    <View style={s.footer} fixed>
      <Text>Hidden Miles office: {data.officePhone} · {data.officeEmail}</Text>
      <Text>Printed {data.generatedOn} · Confidential: traveller contact details</Text>
      <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
    </View>
  );
}
