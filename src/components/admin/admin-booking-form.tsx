"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "@base-ui/react/dialog";
import { Pencil, X } from "lucide-react";
import { saveBookingAction } from "@/app/admin/actions";
import type { TourBooking } from "@/lib/types";
import { clearFieldErrors, showFieldError, validateFields } from "./admin-field-errors";
import { AdminDatePicker } from "./admin-date-picker";
import { AdminSelect } from "./admin-select";
import { PhoneInput } from "@/components/ui/phone-input";

export type BookingDepartureOption = { id: string; label: string };
export type BookingTierOption = { key: string; label: string };

type Props = {
  booking: TourBooking;
  today: string;
  /** Group tours: this package's departures. */
  departures: BookingDepartureOption[];
  /** Private tours: the categories on offer. */
  tiers: BookingTierOption[];
};

/** Edit button and drawer for a booking request, like the departure editor. */
export function AdminBookingEditor(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen} disablePointerDismissal>
      <Dialog.Trigger className="btn-outline"><Pencil size={16} aria-hidden />Edit</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="admin-drawer-backdrop" />
        <Dialog.Popup className="admin-studio admin-drawer">
          <header className="admin-drawer-header">
            <Dialog.Title>Edit request</Dialog.Title>
            <Dialog.Close className="admin-icon-button" aria-label="Close booking form"><X size={18} /></Dialog.Close>
          </header>
          <BookingFields {...props} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function BookingFields({ booking, today, departures, tiers }: Props) {
  const isPrivate = Boolean(booking.tier);
  const router = useRouter();
  const [departureId, setDepartureId] = useState(booking.departureId ?? "");
  const [tier, setTier] = useState(booking.tier ?? "standard");
  const [phone, setPhone] = useState(booking.phone);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const errorText = useRef<HTMLParagraphElement>(null);

  function reportError(message: string, field?: string) {
    const form = formRef.current;
    if (form && field && showFieldError(form, field, message)) return setError("");
    setError(message);
    requestAnimationFrame(() => errorText.current?.focus());
  }

  return (
    <form ref={formRef} noValidate aria-label="Edit request" className="grid gap-4" onSubmit={(event) => {
      event.preventDefault();
      if (pending) return;
      const form = event.currentTarget;
      setError("");
      clearFieldErrors(form);
      if (!validateFields(form)) return;
      const data = new FormData(form);
      startTransition(async () => {
        try {
          const result = await saveBookingAction(data);
          if (result.error) return reportError(result.error, result.field);
          // A fresh URL re-renders the page and remounts (closes) this drawer.
          router.push(`/admin/bookings/${booking._id}?notice=${encodeURIComponent("Booking updated.")}&flash=${Date.now().toString(36)}`);
        } catch {
          reportError("Could not save the request. Try again.");
        }
      });
    }}>
      <input type="hidden" name="id" value={booking._id} />

      {isPrivate ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div data-field="startDate" data-required>
            <AdminDatePicker name="startDate" label="Travel date" today={today} defaultValue={booking.startDate} />
          </div>
          <label data-field="tier">
            <span className="field-label">Category</span>
            <input type="hidden" name="tier" value={tier} />
            <AdminSelect value={tier} onValueChange={setTier}>
              {tiers.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
            </AdminSelect>
          </label>
        </div>
      ) : (
        <label data-field="departureId">
          <span className="field-label">Departure</span>
          <input type="hidden" name="departureId" value={departureId} />
          <AdminSelect value={departureId} onValueChange={setDepartureId}>
            <option value="">Date on request</option>
            {departures.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </AdminSelect>
        </label>
      )}

      <div className="grid grid-cols-3 gap-3">
        <label data-field="adults" data-required><span className="field-label">Adults</span>
          <input className="field" name="adults" type="number" min="1" required defaultValue={Math.max(1, booking.travellers - (booking.children ?? 0))} />
        </label>
        <label data-field="children"><span className="field-label">Children</span>
          <input className="field" name="children" type="number" min="0" defaultValue={booking.children ?? ""} />
        </label>
        <label data-field="amount"><span className="field-label">Amount (₹)</span>
          <input className="field" name="amount" type="number" min="0" defaultValue={booking.amount || ""} />
        </label>
      </div>
      <label><span className="field-label">Joining from</span>
        <input className="field" name="city" maxLength={120} defaultValue={booking.city ?? ""} />
      </label>

      <label data-field="name" data-required><span className="field-label">Name</span>
        <input className="field" name="name" required maxLength={120} defaultValue={booking.name} />
      </label>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label data-field="email" className="sm:col-span-2"><span className="field-label">Email</span>
          <input className="field" name="email" type="email" maxLength={190} defaultValue={booking.email} />
        </label>
        <div className="sm:col-span-2">
          <span className="field-label">WhatsApp no.</span>
          <PhoneInput name="phone" value={phone} onChange={setPhone} placeholder="98765 43210" aria-label="WhatsApp no." />
        </div>
        <label><span className="field-label">City</span>
          <input className="field" name="originCity" maxLength={120} defaultValue={booking.originCity ?? ""} />
        </label>
        <label><span className="field-label">State</span>
          <input className="field" name="originState" maxLength={120} defaultValue={booking.originState ?? ""} />
        </label>
      </div>
      <label><span className="field-label">Traveller note</span>
        <textarea className="field" name="notes" rows={3} defaultValue={booking.notes ?? ""} />
      </label>

      {error && <p ref={errorText} tabIndex={-1} className="text-sm text-red-700" role="alert">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2 border-t border-stone-200 pt-3">
        <Dialog.Close className="btn-outline">Cancel</Dialog.Close>
        <button type="submit" className="btn-primary" disabled={pending}>{pending ? "Saving…" : "Save changes"}</button>
      </div>
    </form>
  );
}
