"use client";

import { useState, useTransition } from "react";
import { Inbox, Trash2 } from "lucide-react";
import { addBookingNoteAction, deleteBookingNoteAction } from "@/app/admin/actions";
import type { BookingNote } from "@/lib/content";
import { AdminConfirmDialog } from "./admin-confirm-dialog";
import { showAdminToast } from "./admin-snackbar";

const stamp = new Intl.DateTimeFormat("en-IN", {
  day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata",
});

/**
 * Internal notes on a request, newest first, ending with when the request came in.
 * Saves in place, without reloading, so the page keeps its scroll position.
 */
export function AdminBookingNotes({ bookingId, notes: initial, receivedAt }: {
  bookingId: string; notes: BookingNote[]; receivedAt: number;
}) {
  const [notes, setNotes] = useState(initial);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function add() {
    const body = text.trim();
    if (!body || pending) return;
    setError("");
    startTransition(async () => {
      const result = await addBookingNoteAction(bookingId, body);
      if (result.error || !result.note) return setError(result.error || "Could not add the note.");
      setNotes((current) => [result.note!, ...current]);
      setText("");
      showAdminToast("Note added.");
    });
  }

  function remove(id: string) {
    setError("");
    startTransition(async () => {
      const result = await deleteBookingNoteAction(bookingId, id);
      if (result.error) return showAdminToast(result.error, "error");
      setNotes((current) => current.filter((note) => note._id !== id));
      showAdminToast("Note deleted.");
    });
  }

  return (
    <section className="admin-data-panel admin-booking-detail-panel" aria-label="Notes">
      <form className="admin-note-composer" onSubmit={(event) => { event.preventDefault(); add(); }}>
        <label className="sr-only" htmlFor="note-body">New note</label>
        <textarea id="note-body" rows={3} maxLength={5000} className="field" value={text}
          placeholder="Add a note: a call, a change, a follow-up…"
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) { event.preventDefault(); add(); }
          }} />
        {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
        <div className="flex justify-end">
          <button type="submit" className="btn-primary" disabled={!text.trim() || pending}>{pending ? "Saving…" : "Add note"}</button>
        </div>
      </form>

      <ol className="admin-note-timeline">
        {notes.map((note) => (
          <li key={note._id}>
            <div className="admin-note-head">
              <time dateTime={new Date(note.createdAt).toISOString()}>{stamp.format(new Date(note.createdAt))}</time>
              <button type="button" className="btn-outline admin-icon-button admin-button-danger" aria-label="Delete note"
                title="Delete note" onClick={() => setRemoving(note._id)}><Trash2 className="h-3.5 w-3.5" aria-hidden /></button>
            </div>
            <p className="whitespace-pre-wrap wrap-anywhere">{note.body}</p>
          </li>
        ))}
        <li data-event>
          <div className="admin-note-head">
            <time dateTime={new Date(receivedAt).toISOString()}>{stamp.format(new Date(receivedAt))}</time>
          </div>
          <p className="inline-flex items-center gap-1.5"><Inbox size={14} aria-hidden /> Request received</p>
        </li>
      </ol>

      <AdminConfirmDialog open={removing !== null} onOpenChange={(open) => { if (!open) setRemoving(null); }}
        title="Delete this note?" confirmLabel="Delete note" destructive
        onConfirm={() => { if (removing) remove(removing); setRemoving(null); }} />
    </section>
  );
}
