"use client";

import { useState } from "react";
import { ClipboardCheck, LoaderCircle } from "lucide-react";
import type { ChecklistData } from "@/components/pdf/departure-checklist-document";

/** Builds the departure checklist PDF in the browser and downloads it. */
export function AdminChecklistButton({ data, fileName }: { data: ChecklistData; fileName: string }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function download() {
    setBusy(true);
    setFailed(false);
    try {
      const [{ pdf }, { DepartureChecklistDocument }] = await Promise.all([
        import("@react-pdf/renderer"),
        import("@/components/pdf/departure-checklist-document"),
      ]);
      const blob = await pdf(<DepartureChecklistDocument data={{ ...data, generatedOn: new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) }} />).toBlob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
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
    <button type="button" className="btn-outline" onClick={download} disabled={busy} aria-busy={busy}
      title="Roll call with checkboxes for the driver or agent. Confirmed bookings only.">
      {busy ? <LoaderCircle size={15} className="animate-spin" aria-hidden /> : <ClipboardCheck size={15} aria-hidden />}
      {busy ? "Preparing…" : failed ? "Try again" : "Checklist PDF"}
    </button>
  );
}
