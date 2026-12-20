"use client";

import { useState } from "react";
import { Download, LoaderCircle } from "lucide-react";
import { getSelectedDeparture } from "@/lib/selected-departure";
import { itineraryFileName, renderItineraryPdf, type ItineraryPdfSource } from "@/components/pdf/render-itinerary";

export function DownloadItineraryButton({ tour }: { tour: ItineraryPdfSource }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function download() {
    setBusy(true);
    setFailed(false);
    try {
      const url = URL.createObjectURL(await renderItineraryPdf({ ...tour, selectedDeparture: getSelectedDeparture() }));
      const link = document.createElement("a");
      link.href = url;
      link.download = itineraryFileName(tour);
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (error) {
      console.error(error);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <button type="button" className="btn btn-light btn-sm" onClick={download} disabled={busy} aria-busy={busy}
      title={failed ? "Couldn't make the PDF. Try again." : undefined}>
      {busy ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden /> : <Download className="h-4 w-4" aria-hidden />}
      {busy ? "Preparing…" : failed ? "Try again" : "Itinerary PDF"}
    </button>
  );
}
