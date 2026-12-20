import type { Tour } from "@/data/tours";
import { buildPdfTour, type PdfExtras } from "@/lib/itinerary-pdf";

export type ItineraryPdfSource = Pick<Tour, "slug" | "title" | "destinationName" | "days" | "nights" | "image" | "itinerary" | "hotels"> & PdfExtras;

/** Builds the itinerary PDF in the browser. The PDF library loads only when this runs. */
export async function renderItineraryPdf(tour: ItineraryPdfSource) {
  const [{ pdf }, { ItineraryDocument, registerPdfFonts }] = await Promise.all([
    import("@react-pdf/renderer"),
    import("./itinerary-document"),
  ]);
  const origin = window.location.origin;
  registerPdfFonts(origin);
  return pdf(<ItineraryDocument tour={buildPdfTour(tour, origin)} />).toBlob();
}

export function itineraryFileName(tour: Pick<Tour, "slug"> & { tierLabel?: string }) {
  return `${tour.slug || "hidden-miles"}${tour.tierLabel ? `-${tour.tierLabel.toLowerCase()}` : ""}-itinerary.pdf`;
}
