/* eslint-disable jsx-a11y/alt-text -- react-pdf <Image> has no alt prop. */
import { Document, Font, Image, Page, Text, View } from "@react-pdf/renderer";
import type { Styles } from "@react-pdf/renderer";

type Style = Styles[string];
import type { PdfDay, PdfTour } from "@/lib/itinerary-pdf";
import { site } from "@/data/site";
import windows from "../../../public/pdf/windows.json";
import { helveticaWidths } from "./helvetica-widths";

/*
 * Every page is drawn in three layers so it matches the reference design exactly:
 * 1. the day's photos, placed in the measured photo windows,
 * 2. a full-page frame image cut from the reference design (paper, spiral, stamps,
 *    tape, shadows), transparent only where the photos show through,
 * 3. the text, set at the reference's measured baselines and sizes.
 * Coordinates below are PDF points on the reference's 810 × 1012.5 page.
 */

const W = 810;
const H = 1012.5;
const GREEN = "#377554";
const INK = "#202020";
const DISPLAY = "Display";

type Template = keyof typeof windows;

let assetBase = "";

/** Registers fonts once and points frame images at the site's /pdf folder. */
export function registerPdfFonts(origin: string) {
  if (assetBase) return;
  assetBase = origin;
  Font.register({ family: DISPLAY, src: `${origin}/fonts/pdf/SquadaOne-Regular.ttf` });
  // Keep words whole; the default splits long words with hyphens.
  Font.registerHyphenationCallback((word) => [word]);
}

/** Baseline position inside a text box, as a share of the font size (measured from react-pdf output). */
const ASCENT: Record<string, number> = { Helvetica: 0.898, "Helvetica-Bold": 0.898, [DISPLAY]: 0.8616 };
/** Squada One is narrower than the reference display face; spacing brings words to the same width. */
const DISPLAY_TRACKING = 0.045;

type FontName = "Helvetica" | "Helvetica-Bold" | typeof DISPLAY;

function fontStyle(font: FontName, size: number, pitch = size): Style {
  return {
    fontFamily: font, fontSize: size, lineHeight: pitch / size,
    ...(font === DISPLAY ? { letterSpacing: size * DISPLAY_TRACKING } : {}),
  };
}

type TextProps = {
  children: string;
  x: number;
  /** Baseline of the first line. */
  base: number;
  size: number;
  font?: FontName;
  color?: string;
  /** Box width for wrapping or alignment. */
  width?: number;
  /** Distance between baselines when the text wraps. */
  pitch?: number;
  align?: "left" | "center" | "right";
  style?: Style;
};

/** Text placed by its first baseline, like the reference layout. react-pdf adds extra line height below the glyphs. */
function T({ children, x, base, size, font = "Helvetica", color = INK, width, pitch, align = "left", style }: TextProps) {
  const left = align === "center" && width ? x - width / 2 : align === "right" && width ? x - width : x;
  return (
    <Text style={{
      position: "absolute", left, top: base - ASCENT[font] * size, width: width ?? W - left,
      color, textAlign: align, ...fontStyle(font, size, pitch), ...style,
    }}>
      {children}
    </Text>
  );
}

/** Width of a string in core Helvetica, in points. */
function measure(text: string, font: "Helvetica" | "Helvetica-Bold", size: number) {
  const table = helveticaWidths[font];
  let total = 0;
  for (const char of text) {
    const code = char.charCodeAt(0);
    total += code >= 32 && code < 127 ? table[code - 32] : 556;
  }
  return (total * size) / 1000;
}

/**
 * Breaks text the way the reference design tool does: fill each line, then wrap.
 * react-pdf would otherwise balance lines and break in different places.
 */
function wrap(text: string, width: number, font: "Helvetica" | "Helvetica-Bold" = "Helvetica", size = 15) {
  return text.split("\n").map((paragraph) => {
    const lines: string[] = [];
    let line = "";
    for (const word of paragraph.trim().split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (line && measure(next, font, size) > width) { lines.push(line); line = word; }
      else line = next;
    }
    if (line) lines.push(line);
    return lines.join("\n");
  }).join("\n");
}

const BODY = 15;
const BODY_PITCH = 21;
const LABEL = 21;
const bodyAscent = ASCENT.Helvetica * BODY;
const labelAscent = ASCENT["Helvetica-Bold"] * LABEL;

function Photos({ template, photos }: { template: Template; photos: string[] }) {
  const slots = windows[template];
  return (
    <>
      {slots.map((slot, index) => {
        const src = photos[index] ?? photos[0];
        if (!src) return null;
        // A little larger than the window: the frame on top hides the overflow.
        const w = slot.w + 8;
        const h = slot.h + 8;
        return (
          <View key={index} style={{
            position: "absolute", left: slot.cx - w / 2, top: slot.cy - h / 2, width: w, height: h,
            transform: `rotate(${slot.rot}deg)`, transformOrigin: "center",
          }}>
            <Image src={src} style={{ width: w, height: h, objectFit: "cover" }} />
          </View>
        );
      })}
    </>
  );
}

function Frame({ template }: { template: Template }) {
  return <Image src={`${assetBase}/pdf/${template}.png`} style={{ position: "absolute", left: 0, top: 0, width: W, height: H }} fixed />;
}

function TemplatePage({ template, photos = [], children }: { template: Template; photos?: string[]; children: React.ReactNode }) {
  return (
    <Page size={[W, H]} style={{ backgroundColor: "#377554" }}>
      <Photos template={template} photos={photos} />
      <Frame template={template} />
      {children}
    </Page>
  );
}

/** Splits a headline over two lines like the reference ("AND THE / JOURNEY BEGINS"). A typed line break wins. */
export function headlineLines(text: string) {
  const typed = text.split("\n").map((line) => line.trim()).filter(Boolean);
  if (typed.length > 1) return typed.slice(0, 2);
  const words = text.trim().split(/\s+/);
  if (words.length < 2) return words;
  const cut = Math.ceil(words.length / 2);
  return [words.slice(0, cut).join(" "), words.slice(cut).join(" ")];
}

/** Squada One capitals with tracking average about 0.46em; used to shrink display text that would not fit. */
function fitDisplay(text: string, size: number, width: number) {
  return Math.min(size, width / (Math.max(text.length, 1) * 0.46));
}

/**
 * Two-line display headline. The first line runs beside the logo, the second below it,
 * so each has its own width limit; long lines step down in size together.
 */
function Headline({ text, x, line1, line2 }: { text: string; x: number; line1: number; line2: number }) {
  const lines = headlineLines(text.toUpperCase());
  const size = Math.min(fitDisplay(lines[0], 64, line1), lines[1] ? fitDisplay(lines[1], 64, line2) : 64);
  return <Lines lines={lines} x={x} base={274.2} pitch={60.8} size={size} width={Math.max(line1, line2) + 60} />;
}

/** Display lines set one by one: react-pdf's multi-line spacing drifts with this font. */
function Lines({ lines, x, base, pitch, size, width }: { lines: string[]; x: number; base: number; pitch: number; size: number; width?: number }) {
  return <>{lines.map((line, index) => (
    <T key={index} x={x} base={base + index * pitch} size={size} font={DISPLAY} color={GREEN} width={width}>{line}</T>
  ))}</>;
}

function DayPill({ day, center }: { day: number; center: number }) {
  return <T x={center} base={166.6} size={21} font="Helvetica-Bold" width={140} align="center">{`DAY - ${String(day).padStart(2, "0")}`}</T>;
}

type SlotMetrics = { x: number; width: number; firstLabel: number; labelToBody: number; afterBody: number };

/**
 * Morning / Afternoon / Evening in normal flow, so wrapping is exact.
 * Gaps are set so baselines land where the reference puts them:
 * label → first body line = labelToBody, last body line → next label = afterBody.
 */
function Slots({ day, m }: { day: PdfDay; m: SlotMetrics }) {
  const bodyGap = m.labelToBody - (LABEL - labelAscent) - bodyAscent;
  const nextGap = m.afterBody - (BODY_PITCH - bodyAscent) - labelAscent;
  return (
    <View style={{ position: "absolute", left: m.x, top: m.firstLabel - labelAscent, width: m.width + 40 }}>
      {day.intro ? (
        <Text style={{ ...fontStyle("Helvetica", BODY, BODY_PITCH), color: INK, marginBottom: nextGap, width: m.width + 40 }}>{wrap(day.intro, m.width)}</Text>
      ) : null}
      {day.slots.map((slot, index) => (
        <View key={slot.label} style={{ marginTop: index ? nextGap : 0 }}>
          <Text style={{ ...fontStyle("Helvetica-Bold", LABEL), color: INK }}>{`${slot.label}:`}</Text>
          <Text style={{ ...fontStyle("Helvetica", BODY, BODY_PITCH), color: INK, marginTop: bodyGap, width: m.width + 40 }}>{wrap(slot.text, m.width)}</Text>
        </View>
      ))}
    </View>
  );
}

function Overnight({ day, x, labelBase, label }: { day: PdfDay; x: number; labelBase: number; label: string }) {
  if (!day.overnight) return null;
  return (
    <>
      <T x={x} base={labelBase} size={21} font="Helvetica-Bold">{label}</T>
      <T x={x} base={labelBase + 54} size={fitDisplay(day.overnight, 48, 330)} font={DISPLAY} color={GREEN}>{day.overnight.toUpperCase()}</T>
    </>
  );
}

function Dot({ x, y, size = 5.5 }: { x: number; y: number; size?: number }) {
  return <View style={{ position: "absolute", left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: size / 2, backgroundColor: INK }} />;
}

/** Day page with one photo in the ticket and the sightseeing list under it (reference day 1). */
function TicketDay({ day }: { day: PdfDay }) {
  const sights = day.sightseeing.slice(0, 4);
  const pitch = sights.length > 3 ? 26 : 34.5;
  return (
    <TemplatePage template="ticket" photos={day.photos}>
      <DayPill day={day.day} center={227.9} />
      <Headline text={day.headline} x={164.1} line1={350} line2={430} />
      <Slots day={day} m={{ x: 164.1, width: 350, firstLabel: 382.9, labelToBody: 24.2, afterBody: 44.1 }} />
      <Overnight day={day} x={164.1} labelBase={791.4} label="Over Night Stay:" />
      {sights.length ? (
        <View style={{ position: "absolute", left: 0, top: 0, width: W, height: H, transform: "rotate(1.7deg)", transformOrigin: "547 720" }}>
          <T x={547} base={726.7} size={19.8} font={DISPLAY}>SIGHTSEEINGS :</T>
          {sights.map((place, index) => (
            <View key={place}>
              <Dot x={566.5} y={762 + index * pitch - 6} />
              <T x={579.9} base={762 + index * pitch} size={fitDisplay(place, 19.8, 108)} font={DISPLAY} width={160}>{place.toUpperCase()}</T>
            </View>
          ))}
        </View>
      ) : null}
    </TemplatePage>
  );
}

/** Day page with two stamp photos (reference day 9). */
function StampsDay({ day }: { day: PdfDay }) {
  const sights = day.sightseeing.slice(0, 4);
  return (
    <TemplatePage template="stamps" photos={day.photos}>
      <DayPill day={day.day} center={230} />
      <Headline text={day.headline} x={164.1} line1={350} line2={350} />
      <Slots day={day} m={{ x: 164.1, width: 320, firstLabel: 405.6, labelToBody: 31.9, afterBody: 52.3 }} />
      <Overnight day={day} x={164.1} labelBase={803.7} label="Overnight Stay :" />
      {sights.length ? (
        <>
          <T x={501.6} base={795.9} size={21} font={DISPLAY}>SIGHTSEEING :</T>
          {sights.map((place, index) => (
            <View key={place}>
              <Dot x={520.5} y={818.1 + index * 18 - 6} size={6} />
              <T x={531.4} base={818.1 + index * 18} size={fitDisplay(place, 19, 170)} font={DISPLAY} width={220}>{place.toUpperCase()}</T>
            </View>
          ))}
        </>
      ) : null}
    </TemplatePage>
  );
}

/** Last day: two stamp photos and "Tour concludes" (reference day 12). */
function LastDay({ day }: { day: PdfDay }) {
  return (
    <TemplatePage template="last" photos={day.photos}>
      <DayPill day={day.day} center={199.6} />
      <Headline text={day.headline} x={135.8} line1={350} line2={360} />
      <Slots day={day} m={{ x: 135.8, width: 320, firstLabel: 405.6, labelToBody: 31.9, afterBody: 52.3 }} />
      <Lines lines={["TOUR", "CONCLUDES"]} x={135.8} base={816.8} pitch={51} size={48} />
    </TemplatePage>
  );
}

/** Time line, intro, bullets and the "Today at a glance" band (reference day 5). */
function GlanceDay({ day }: { day: PdfDay }) {
  const sights = day.sightseeing.slice(0, 4);
  const sightPitch = sights.length > 2 ? Math.min(31.5, 84 / sights.length) : 31.5;
  return (
    <TemplatePage template="glance" photos={day.photos}>
      <DayPill day={day.day} center={216.6} />
      <Headline text={day.headline} x={150.7} line1={350} line2={390} />
      {day.timeLine ? <T x={150.7} base={392} size={21} font="Helvetica-Bold">{day.timeLine}</T> : null}
      <View style={{ position: "absolute", left: 150.7, top: 428 - bodyAscent, width: 440 }}>
        {day.intro ? <Text style={{ ...fontStyle("Helvetica", BODY, BODY_PITCH), color: INK }}>{wrap(day.intro, 392)}</Text> : null}
        {/* Reference: last intro line to first bullet is 42pt; bullets sit 22.5pt apart. */}
        <View style={{ marginTop: day.intro ? 42 - BODY_PITCH : 0 }}>
          {day.bullets.map((bullet) => (
            <View key={bullet} style={{ flexDirection: "row" }}>
              <View style={{ width: 49.2, paddingLeft: 35.8, paddingTop: bodyAscent - 6.6 }}>
                <View style={{ width: 5.6, height: 5.6, borderRadius: 2.8, backgroundColor: INK }} />
              </View>
              <Text style={{ ...fontStyle("Helvetica", BODY, 22.5), color: INK, width: 370 }}>{wrap(bullet, 329)}</Text>
            </View>
          ))}
        </View>
      </View>
      <T x={403.1} base={725.2} size={25} font={DISPLAY} color="#000000" width={300} align="center">TODAY AT A GLANCE</T>
      <T x={219.4} base={841.3} size={fitDisplay(day.last ? "Departure" : day.overnight ?? "", 32, 150)} font={DISPLAY} width={200} align="center">{(day.last ? "Departure" : day.overnight ?? "").toUpperCase()}</T>
      <T x={219.4} base={870} size={13} width={170} align="center">{day.last ? "Tour concludes" : "Overnight Stay"}</T>
      {day.stat ? (
        <>
          <T x={398.5} base={840.3} size={fitDisplay(day.stat.value, 32, 150)} font={DISPLAY} width={200} align="center">{day.stat.value.toUpperCase()}</T>
          <T x={398.5} base={870} size={13} width={170} align="center">{day.stat.label}</T>
        </>
      ) : null}
      {sights.length ? (
        <>
          <T x={658.2} base={785.7} size={20} font={DISPLAY} width={200} align="right">SIGHTSEEINGS :</T>
          {sights.map((place, index) => (
            <T key={place} x={658.2} base={785.7 + (index + 1) * sightPitch} size={fitDisplay(place, 20, 190)} font={DISPLAY} width={240} align="right">{place.toUpperCase()}</T>
          ))}
        </>
      ) : null}
    </TemplatePage>
  );
}

function CoverPage({ tour }: { tour: PdfTour }) {
  return (
    <TemplatePage template="cover" photos={[tour.cover]}>
      <T x={600} base={481.2} size={32} font="Helvetica-Bold" color="#f5f3f5" width={200} align="center">{`(${tour.duration})`}</T>
      <T x={146.8} base={588.8} size={Math.min(32, 320 / (tour.title.length * 0.68))} font="Helvetica-Bold" color={GREEN} width={340}>{tour.title.toUpperCase()}</T>
      <Lines lines={["TRAVEL", "ITINERARY"]} x={146.8} base={660.7} pitch={71.3} size={72} />
      <T x={146.8} base={784.7} size={32} font="Helvetica-Bold" color={GREEN} width={500}>{tour.subtitle.toUpperCase()}</T>
      {tour.stops.length ? (
        <T x={146.8} base={821.5} size={24} font="Helvetica-Bold" color={GREEN} width={500}>{`(${tour.stops.join(", ").toUpperCase()})`}</T>
      ) : null}
    </TemplatePage>
  );
}

function ContactPage({ tour }: { tour: PdfTour }) {
  const place = `${tour.destination.toUpperCase()} ADVENTURE!`;
  return (
    <TemplatePage template="contact">
      <T x={127.2} base={210.7} size={59} font={DISPLAY} color={GREEN}>BOOK NOW</T>
      <T x={127.2} base={269.2} size={59} font={DISPLAY} color={GREEN}>FOR YOUR DREAM</T>
      <T x={127.2} base={325.5} size={place.length > 22 ? 46 : 57} font={DISPLAY} color={GREEN} width={560}>{place}</T>
    </TemplatePage>
  );
}

function DayPage({ day }: { day: PdfDay }) {
  if (day.last) return <LastDay day={day} />;
  if (day.layout === "glance") return <GlanceDay day={day} />;
  if (day.photos.length > 1) return <StampsDay day={day} />;
  return <TicketDay day={day} />;
}

/** Call registerPdfFonts first so fonts and frame images resolve. */
export function ItineraryDocument({ tour }: { tour: PdfTour }) {
  return (
    <Document title={`${tour.title} itinerary`} author={site.name} creator={site.name}>
      <CoverPage tour={tour} />
      {tour.itinerary.map((day) => <DayPage key={day.day} day={day} />)}
      <ContactPage tour={tour} />
    </Document>
  );
}
