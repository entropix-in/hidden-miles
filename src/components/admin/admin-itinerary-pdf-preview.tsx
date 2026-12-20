"use client";

import { useEffect, useRef, useState } from "react";
import { Download, ExternalLink, FileText, LoaderCircle, X } from "lucide-react";
import type { ItineraryDay } from "@/data/tours";
import { parseTourHotels } from "@/lib/tour-hotels";
import { itineraryFileName, renderItineraryPdf } from "@/components/pdf/render-itinerary";

function slugify(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/** Renders the PDF from the form as it is now, saved or not, and shows it in a dialog. */
export function AdminItineraryPdfPreview({ days, destinationName }: { days: ItineraryDay[]; destinationName: string }) {
  const button = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [url, setUrl] = useState("");
  const [name, setName] = useState("itinerary.pdf");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  async function preview() {
    const form = button.current?.form ?? button.current?.closest("form");
    if (!form) return;
    const data = new FormData(form);
    const title = String(data.get("title") ?? "").trim() || "Untitled package";
    const tour = {
      slug: slugify(title),
      title,
      destinationName: destinationName || title,
      days: Number(data.get("days")) || days.length,
      nights: Number(data.get("nights")) || Math.max(days.length - 1, 0),
      image: String(data.get("image") ?? ""),
      hotels: parseTourHotels(String(data.get("hotels") ?? "")),
      itinerary: days.filter((day) => day.title.trim()),
      cover: String(data.get("pdfCover") ?? ""),
      backImage: String(data.get("pdfBackImage") ?? ""),
    };
    setBusy(true);
    setError("");
    try {
      const blob = await renderItineraryPdf(tour);
      setUrl(URL.createObjectURL(blob));
      setName(itineraryFileName(tour));
      dialog.current?.showModal();
    } catch (failure) {
      console.error(failure);
      setError("Couldn't build the PDF. Check the photos and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button ref={button} type="button" className="btn-outline" onClick={preview} disabled={busy} aria-busy={busy}>
        {busy ? <LoaderCircle size={16} className="animate-spin" aria-hidden /> : <FileText size={16} aria-hidden />}
        {busy ? "Building PDF…" : "Preview PDF"}
      </button>
      {error && <p role="alert" className="w-full text-sm text-red-700">{error}</p>}
      <dialog ref={dialog} className="admin-pdf-dialog" aria-label="Itinerary PDF preview"
        onClick={(event) => { if (event.target === dialog.current) dialog.current.close(); }}>
        <div className="admin-pdf-dialog-bar">
          <strong>Itinerary PDF preview</strong>
          <span className="admin-editor-help">Unsaved changes included</span>
          <span className="flex-1" />
          <a className="btn-outline" href={url} target="_blank" rel="noopener"><ExternalLink size={16} aria-hidden /> Open in new tab</a>
          <a className="btn-outline" href={url} download={name}><Download size={16} aria-hidden /> Download</a>
          <button type="button" className="btn-outline admin-icon-button" aria-label="Close preview" onClick={() => dialog.current?.close()}>
            <X size={16} aria-hidden />
          </button>
        </div>
        {url ? <iframe src={url} title="Itinerary PDF" /> : null}
      </dialog>
    </>
  );
}
