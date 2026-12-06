/* eslint-disable jsx-a11y/alt-text -- react-pdf <Image> has no alt prop. */
import { Document, Ellipse, Font, Image, Page, Path, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";
import type { PdfDay, PdfTour } from "@/lib/itinerary-pdf";
import { site } from "@/data/site";

const W = 810;
const H = 1012.5;
const SHEET = { top: 44, left: 52, width: 690, height: 924 };

const color = {
  backdrop: "#2F6E4E",
  paper: "#F5F4F0",
  ink: "#2D3130",
  muted: "#5B625F",
  green: "#2F6E4E",
  sand: "#E9DDC7",
  sandDeep: "#D8C6A5",
  tape: "#E2D6B8",
  wire: "#7F8584",
};

let fontsReady = false;
let logoUrl = "/logo.png";

/** Registers the PDF fonts once. They load from the site's own /fonts folder. */
export function registerPdfFonts(origin: string) {
  logoUrl = `${origin}/logo.png`;
  if (fontsReady) return;
  Font.register({ family: "Display", src: `${origin}/fonts/pdf/LondrinaSolid-Black.ttf` });
  Font.register({
    family: "Body",
    fonts: [
      { src: `${origin}/fonts/pdf/Manrope-400.woff`, fontWeight: 400 },
      { src: `${origin}/fonts/pdf/Manrope-600.woff`, fontWeight: 600 },
      { src: `${origin}/fonts/pdf/Manrope-700.woff`, fontWeight: 700 },
    ],
  });
  // Keep words whole; the default splits long words with hyphens.
  Font.registerHyphenationCallback((word) => [word]);
  fontsReady = true;
}

const s = StyleSheet.create({
  page: { backgroundColor: color.backdrop, fontFamily: "Body", color: color.ink },
  sheet: {
    position: "absolute", top: SHEET.top, left: SHEET.left, width: SHEET.width, height: SHEET.height,
    backgroundColor: color.paper, borderRadius: 18, paddingTop: 50, paddingBottom: 46, paddingLeft: 64, paddingRight: 56,
  },
  pill: {
    alignSelf: "flex-start", borderWidth: 1.4, borderColor: color.ink, borderRadius: 20,
    paddingVertical: 6, paddingHorizontal: 20, fontSize: 14, fontWeight: 700, letterSpacing: 1,
  },
  headline: { fontFamily: "Display", color: color.green, fontSize: 60, lineHeight: 1, textTransform: "uppercase", marginTop: 26 },
  label: { fontSize: 17, fontWeight: 700, marginBottom: 6 },
  body: { fontSize: 15, lineHeight: 1.55, color: color.muted },
  smallCaps: { fontFamily: "Display", fontSize: 14, textTransform: "uppercase", color: color.ink, letterSpacing: 0.4 },
  footer: { position: "absolute", bottom: 20, left: 0, right: 0, textAlign: "center", fontSize: 12, color: "#4A6FB5", textDecoration: "underline" },
});

function Spiral({ side }: { side: "left" | "right" }) {
  const rings = 22;
  const gap = (SHEET.height - 80) / rings;
  const x = side === "left" ? SHEET.left - 22 : SHEET.left + SHEET.width - 18;
  return (
    <Svg style={{ position: "absolute", top: SHEET.top + 40, left: x, width: 42, height: SHEET.height - 80 }}>
      {Array.from({ length: rings }, (_, index) => {
        const y = index * gap + gap / 2;
        return (
          <Path key={index} d={`M 4 ${y} C 4 ${y - 9}, 38 ${y - 9}, 38 ${y}`}
            stroke="#C9CCCB" strokeWidth={4.5} fill="none" strokeLinecap="round" />
        );
      })}
      {Array.from({ length: rings }, (_, index) => (
        <Ellipse key={`h${index}`} cx={side === "left" ? 34 : 8} cy={index * gap + gap / 2 + 2} rx={4} ry={4} fill="#1F4A35" />
      ))}
    </Svg>
  );
}

function Logo({ size = 92, style }: { size?: number; style?: object }) {
  return <Image src={logoUrl} style={{ width: size, height: size, ...style }} />;
}


/** A photo in a white frame with a strip of tape, slightly turned like it was stuck in by hand. */
function Snapshot({ src, width, height, tilt = 0, style }: { src: string; width: number; height: number; tilt?: number; style?: object }) {
  return (
    <View style={{ width: width + 16, transform: `rotate(${tilt}deg)`, ...style }}>
      <View style={{ backgroundColor: "#FFFFFF", padding: 8, borderRadius: 3, borderWidth: 0.6, borderColor: "#DDDAD2" }}>
        <Image src={src} style={{ width, height, objectFit: "cover" }} />
      </View>
      <View style={{ position: "absolute", top: -10, left: width / 2 - 26, width: 60, height: 20, backgroundColor: color.tape, opacity: 0.85, transform: "rotate(-4deg)" }} />
    </View>
  );
}

function Bullets({ items, size = 15, display }: { items: string[]; size?: number; display?: boolean }) {
  return (
    <View>
      {items.map((item, index) => (
        <View key={index} style={{ flexDirection: "row", marginBottom: display ? 2 : 4 }}>
          <Text style={{ width: 12, fontSize: size }}>•</Text>
          <Text style={display ? { ...s.smallCaps, fontSize: size, flex: 1 } : { ...s.body, fontSize: size, flex: 1 }}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

function Footer() {
  return <Text style={s.footer}>{site.url.replace(/^https?:\/\//, "")}</Text>;
}

function CoverPage({ tour }: { tour: PdfTour }) {
  return (
    <Page size={[W, H]} style={s.page}>
      <Spiral side="right" />
      <View style={{ ...s.sheet, paddingLeft: 46, paddingRight: 70 }}>
        <View style={{ marginTop: 20, backgroundColor: "#D9B44A", padding: 14, borderRadius: 4, transform: "rotate(-1.5deg)" }}>
          <Image src={tour.cover} style={{ width: "100%", height: 400, objectFit: "cover" }} />
        </View>
        <View style={{ position: "absolute", top: 450, right: 80, backgroundColor: "#5B7FD1", borderRadius: 14, paddingVertical: 10, paddingHorizontal: 20 }}>
          <Text style={{ color: "#FFFFFF", fontSize: 22, fontWeight: 700 }}>({tour.duration})</Text>
        </View>
        <View style={{ marginTop: 70, backgroundColor: color.sand, borderRadius: 6, padding: 28, paddingRight: 150 }}>
          <Text style={{ fontSize: 18, fontWeight: 700, color: color.green, letterSpacing: 1, textTransform: "uppercase" }}>{site.name}</Text>
          <Text style={{ ...s.headline, fontSize: 58, marginTop: 8 }}>{tour.title}</Text>
          <Text style={{ fontSize: 18, fontWeight: 700, color: color.green, marginTop: 14, textTransform: "uppercase" }}>{tour.subtitle}</Text>
          {tour.stops.length ? (
            <Text style={{ fontSize: 13, fontWeight: 600, color: color.green, marginTop: 6 }}>({tour.stops.join(" · ")})</Text>
          ) : null}
          <Logo size={120} style={{ position: "absolute", right: 22, top: 40, transform: "rotate(-10deg)" }} />
        </View>
        <Footer />
      </View>
    </Page>
  );
}

function Overnight({ day, size = 38 }: { day: PdfDay; size?: number }) {
  if (day.last) return <Text style={{ ...s.headline, fontSize: size + 4, marginTop: 0 }}>Tour{"\n"}concludes</Text>;
  if (!day.overnight) return null;
  return (
    <View>
      <Text style={s.label}>Overnight stay:</Text>
      <Text style={{ ...s.headline, fontSize: size, marginTop: 2 }}>{day.overnight}</Text>
    </View>
  );
}

function Sightseeing({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <View>
      <Text style={{ ...s.smallCaps, fontSize: 16, marginBottom: 8 }}>Sightseeing:</Text>
      <Bullets items={items} size={15} display />
    </View>
  );
}

function DayHeader({ day }: { day: PdfDay }) {
  return (
    <View>
      <Text style={s.pill}>DAY - {String(day.day).padStart(2, "0")}</Text>
      <Text style={{ ...s.headline, paddingRight: 130 }}>{day.headline}</Text>
      <Logo size={104} style={{ position: "absolute", right: -20, top: -24, transform: "rotate(-12deg)" }} />
    </View>
  );
}

/** Morning / afternoon / evening layout. */
function SlotsDay({ day }: { day: PdfDay }) {
  const [first, second] = day.photos;
  return (
    <View style={{ flexDirection: "row", flexGrow: 1, marginTop: 34 }}>
      <View style={{ flex: 1, paddingRight: 30 }}>
        {day.intro ? <Text style={{ ...s.body, color: color.ink, marginBottom: 24 }}>{day.intro}</Text> : null}
        {day.slots.map((slot) => (
          <View key={slot.label} style={{ marginBottom: 26 }}>
            <Text style={s.label}>{slot.label}:</Text>
            <Text style={s.body}>{slot.text}</Text>
          </View>
        ))}
        <View style={{ marginTop: "auto" }}><Overnight day={day} /></View>
      </View>
      <View style={{ width: 230, alignItems: "center" }}>
        {first ? <Snapshot src={first} width={200} height={day.photos.length > 1 ? 210 : 270} tilt={2} /> : null}
        {second ? <Snapshot src={second} width={200} height={210} tilt={-2} style={{ marginTop: 26 }} /> : null}
        {day.sightseeing.length ? (
          <View style={{ marginTop: "auto", backgroundColor: color.sand, padding: 16, borderRadius: 4, width: 220, transform: "rotate(-1deg)" }}>
            <Sightseeing items={day.sightseeing} />
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** Time line, intro and bullets, with a "today at a glance" band along the bottom. */
function GlanceDay({ day }: { day: PdfDay }) {
  const [photo] = day.photos;
  return (
    <View style={{ flexGrow: 1, marginTop: 24 }}>
      <View style={{ flexDirection: "row" }}>
        <View style={{ flex: 1, paddingRight: 20 }}>
          {day.timeLine ? <Text style={{ fontSize: 18, fontWeight: 700, marginBottom: 14 }}>{day.timeLine}</Text> : null}
          {day.intro ? <Text style={{ ...s.body, marginBottom: 18 }}>{day.intro}</Text> : null}
          <View style={{ paddingLeft: 10 }}><Bullets items={day.bullets} /></View>
        </View>
        {photo ? <Snapshot src={photo} width={200} height={260} tilt={2} style={{ marginTop: 30 }} /> : null}
      </View>
      <View style={{ marginTop: "auto" }}>
        <Text style={{ ...s.smallCaps, fontSize: 20, textAlign: "center", marginBottom: 10 }}>Today at a glance</Text>
        <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: color.sand, borderRadius: 8, paddingVertical: 28, paddingHorizontal: 26 }}>
          <View style={{ flex: 1, alignItems: "center" }}>
            <Text style={{ ...s.smallCaps, fontSize: 32, color: color.ink }}>{day.last ? "Departure" : day.overnight ?? "—"}</Text>
            <Text style={{ fontSize: 11, color: color.muted, marginTop: 4 }}>{day.last ? "Tour concludes" : "Overnight stay"}</Text>
          </View>
          {day.stat ? (
            <View style={{ flex: 1, alignItems: "center" }}>
              <Text style={{ ...s.smallCaps, fontSize: 32, color: color.ink }}>{day.stat.value}</Text>
              <Text style={{ fontSize: 11, color: color.muted, marginTop: 4 }}>{day.stat.label}</Text>
            </View>
          ) : null}
          {day.sightseeing.length ? (
            <View style={{ flex: 1.3, alignItems: "flex-end" }}>
              <Text style={{ ...s.smallCaps, fontSize: 14, marginBottom: 4 }}>Sightseeing:</Text>
              {day.sightseeing.map((item, index) => (
                <Text key={index} style={{ ...s.smallCaps, fontSize: 14, textAlign: "right" }}>{item}</Text>
              ))}
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}

function DayPage({ day }: { day: PdfDay }) {
  return (
    <Page size={[W, H]} style={s.page}>
      <Spiral side="left" />
      <View style={s.sheet}>
        <DayHeader day={day} />
        {day.layout === "glance" ? <GlanceDay day={day} /> : <SlotsDay day={day} />}
        <Footer />
      </View>
    </Page>
  );
}

const essentials = [
  { title: "Weather & clothing", text: "Mountain weather changes quickly. Pack layers, a warm jacket and a light rain shell." },
  { title: "Comfortable footwear", text: "Expect walks to viewpoints, waterfalls and monasteries. Bring shoes with good grip." },
  { title: "Travel documents", text: "Carry a valid photo ID and any permits we share before the trip. Keep copies on your phone." },
  { title: "Permits & access", text: "Some areas need permits or military clearance. Plans can change at short notice." },
  { title: "Altitude", text: "High passes can be cold and thin on air. Drink water, go slow and tell us if you feel unwell." },
  { title: "Staying connected", text: "Mobile signal is patchy in remote areas. Download maps and share your plan with family." },
];

function EssentialsPage({ tour }: { tour: PdfTour }) {
  return (
    <Page size={[W, H]} style={s.page}>
      <Spiral side="left" />
      <View style={s.sheet}>
        <Text style={{ ...s.headline, marginTop: 0, fontSize: 54 }}>Travel essentials</Text>
        <Text style={{ ...s.body, marginTop: 8, fontSize: 17 }}>A few things to know before your journey begins.</Text>
        <Logo size={96} style={{ position: "absolute", right: 36, top: 30, transform: "rotate(-12deg)" }} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", marginTop: 44 }}>
          {essentials.map((item) => (
            <View key={item.title} style={{ width: "50%", paddingRight: 26, marginBottom: 40 }}>
              <Text style={{ ...s.smallCaps, color: color.green, fontSize: 21, marginBottom: 8 }}>{item.title}</Text>
              <Text style={s.body}>{item.text}</Text>
            </View>
          ))}
        </View>
        <View style={{ marginTop: "auto", backgroundColor: color.sand, borderRadius: 10, padding: 32 }}>
          <Text style={{ ...s.smallCaps, textAlign: "center", fontSize: 20, marginBottom: 16 }}>Your journey at a glance</Text>
          <View style={{ flexDirection: "row" }}>
            {[
              { value: String(tour.days), label: "Days" },
              { value: String(tour.stops.length), label: tour.stops.length === 1 ? "Stay" : "Stays" },
              { value: String(tour.itinerary.reduce((sum, day) => sum + day.sightseeing.length, 0)), label: "Sights" },
            ].filter((stat) => stat.value !== "0").map((stat) => (
              <View key={stat.label} style={{ flex: 1, alignItems: "center" }}>
                <Text style={{ fontFamily: "Display", fontSize: 54, color: color.green }}>{stat.value}</Text>
                <Text style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1 }}>{stat.label}</Text>
              </View>
            ))}
          </View>
          {tour.stops.length ? (
            <Text style={{ ...s.body, textAlign: "center", marginTop: 14 }}>{tour.stops.join("  →  ")}</Text>
          ) : null}
        </View>
        <Footer />
      </View>
    </Page>
  );
}

function ContactPage({ tour }: { tour: PdfTour }) {
  return (
    <Page size={[W, H]} style={s.page}>
      <Spiral side="right" />
      <View style={{ ...s.sheet, paddingLeft: 52, paddingRight: 70 }}>
        <Text style={{ ...s.headline, marginTop: 20, fontSize: 56 }}>Book now{"\n"}for your dream{"\n"}{tour.title} adventure!</Text>
        <View style={{ flexDirection: "row", marginTop: 50, alignItems: "flex-start" }}>
          <Snapshot src={tour.cover} width={300} height={280} tilt={-3} />
          <View style={{ flex: 1, marginLeft: 30, marginTop: 40, backgroundColor: color.sand, borderRadius: 6, padding: 26 }}>
            <Text style={{ fontSize: 18, fontWeight: 700, textAlign: "center", textTransform: "uppercase" }}>Contact us now</Text>
            <Text style={{ fontSize: 20, fontWeight: 700, textAlign: "center", marginTop: 10 }}>{site.phone}</Text>
            <Text style={{ fontSize: 15, textAlign: "center", marginTop: 6, color: color.muted }}>{site.email}</Text>
          </View>
        </View>
        <View style={{ marginTop: "auto", flexDirection: "row", alignItems: "center" }}>
          <Logo size={130} style={{ transform: "rotate(-8deg)" }} />
          <View style={{ marginLeft: 24, flex: 1 }}>
            <Text style={{ fontSize: 19, fontWeight: 700 }}>{site.legalName}</Text>
            <Text style={{ ...s.body, marginTop: 4 }}>{site.address}</Text>
            <Text style={{ ...s.body }}>{site.hours}</Text>
          </View>
        </View>
        <Footer />
      </View>
    </Page>
  );
}

/** Call registerPdfFonts first so fonts and the logo resolve. */
export function ItineraryDocument({ tour }: { tour: PdfTour }) {
  return (
    <Document title={`${tour.title} itinerary`} author={site.name} creator={site.name}>
      <CoverPage tour={tour} />
      {tour.itinerary.map((day) => <DayPage key={day.day} day={day} />)}
      <EssentialsPage tour={tour} />
      <ContactPage tour={tour} />
    </Document>
  );
}
