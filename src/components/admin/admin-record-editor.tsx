"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "@base-ui/react/dialog";
import { Pencil, X } from "lucide-react";
import type { ActionResult } from "@/lib/field-error";
import { clearFieldErrors, showFieldError, validateFields } from "./admin-field-errors";

type Props = {
  /** Drawer and form title, e.g. "Edit enquiry". */
  title: string;
  id: string;
  action: (formData: FormData) => Promise<ActionResult>;
  /** Page to reload after saving; a notice and flash are appended. */
  returnTo: string;
  notice: string;
  children: ReactNode;
};

/** Edit button and drawer for an inbox record, like the booking request editor. */
export function AdminRecordEditor({ title, id, action, returnTo, notice, children }: Props) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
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
    <Dialog.Root open={open} onOpenChange={(next) => { setOpen(next); if (!next) setError(""); }} disablePointerDismissal>
      <Dialog.Trigger className="btn-outline"><Pencil size={16} aria-hidden />Edit</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="admin-drawer-backdrop" />
        <Dialog.Popup className="admin-studio admin-drawer">
          <header className="admin-drawer-header">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close className="admin-icon-button" aria-label="Close form"><X size={18} /></Dialog.Close>
          </header>
          <form ref={formRef} noValidate aria-label={title} className="grid gap-4" onSubmit={(event) => {
            event.preventDefault();
            if (pending) return;
            const form = event.currentTarget;
            setError("");
            clearFieldErrors(form);
            if (!validateFields(form)) return;
            const data = new FormData(form);
            startTransition(async () => {
              try {
                const result = await action(data);
                if (result.error) return reportError(result.error, result.field);
                const separator = returnTo.includes("?") ? "&" : "?";
                // A fresh URL re-renders the page and remounts (closes) this drawer.
                router.push(`${returnTo}${separator}notice=${encodeURIComponent(notice)}&flash=${Date.now().toString(36)}`);
              } catch {
                reportError("Could not save the changes. Try again.");
              }
            });
          }}>
            <input type="hidden" name="id" value={id} />
            {children}
            {error && <p ref={errorText} tabIndex={-1} className="text-sm text-red-700" role="alert">{error}</p>}
            <div className="flex flex-wrap justify-end gap-2 border-t border-stone-200 pt-3">
              <Dialog.Close className="btn-outline">Cancel</Dialog.Close>
              <button type="submit" className="btn-primary" disabled={pending}>{pending ? "Saving…" : "Save changes"}</button>
            </div>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
