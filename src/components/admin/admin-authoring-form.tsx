"use client";

import { createContext, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { CloudCheck, FileText, LoaderCircle, Save } from "lucide-react";
import type { ActionResult } from "@/lib/field-error";
import { clearFieldErrors, showFieldError, validateFields } from "./admin-field-errors";

export const UploadActivity = createContext<(change: number) => void>(() => {});

export function AdminAuthoringForm({
  action, children, cancel, label, submitLabel = "Save changes", requiresCover = true, draftLabel, autosave, onAutosaved,
}: {
  /** Shows a second button that submits `intent=draft`, skipping the required-field checks. */
  draftLabel?: string;
  /** Saves the form in the background a few seconds after it changes. */
  autosave?: (data: FormData) => Promise<{ id?: string; savedAt?: number; error?: string }>;
  onAutosaved?: (id: string) => void;
  requiresCover?: boolean;
  action: (data: FormData) => Promise<ActionResult>;
  children: ReactNode;
  cancel: ReactNode;
  label?: string;
  submitLabel?: string;
}) {
  const uploads = useRef(0);
  const formRef = useRef<HTMLFormElement>(null);
  const errorSummary = useRef<HTMLParagraphElement>(null);
  const [uploading, setUploading] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const autosaveState = useAutosave(formRef, autosave, onAutosaved, () => uploads.current > 0 || pending);

  function reportError(message: string, field?: string) {
    const form = formRef.current;
    if (form && message && field && showFieldError(form, field, message)) {
      setError("");
      return;
    }
    setError(message);
    if (message) requestAnimationFrame(() => {
      errorSummary.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      errorSummary.current?.focus({ preventScroll: true });
    });
  }

  return (
    <UploadActivity.Provider value={(change) => {
      uploads.current += change;
      setUploading(uploads.current > 0);
    }}>
      <form ref={formRef} noValidate aria-label={label} className="admin-authoring-form space-y-4" onSubmit={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (uploads.current || pending) return;
        const form = event.currentTarget;
        const submitter = (event.nativeEvent as SubmitEvent).submitter;
        const draft = submitter?.getAttribute("value") === "draft";
        setError("");
        clearFieldErrors(form);
        if (!draft && !validateFields(form)) return;
        const data = new FormData(form, submitter);
        if (!draft && requiresCover && !data.get("image")) {
          showFieldError(form, "image", "Upload a cover photo before saving.");
          return;
        }
        clearFieldErrors(form);
        startTransition(async () => {
          try {
            const result = await action(data);
            reportError(result.error, result.field);
          } catch {
            reportError("Saving failed. Try again.");
          }
        });
      }}>
        {children}
        <div className="admin-form-footer">
          {error && <p ref={errorSummary} role="alert" tabIndex={-1} className="mb-3 font-medium text-red-700">{error}</p>}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {cancel}
            <div className="flex flex-wrap items-center gap-2">
            {autosave && <AutosaveStatus state={autosaveState} />}
            {draftLabel && (
              <button type="submit" name="intent" value="draft" className="btn-outline" disabled={uploading || pending}>
                <FileText size={16} aria-hidden />
                {draftLabel}
              </button>
            )}
            <button type="submit" name="intent" value="publish" className="btn-primary" disabled={uploading || pending}>
              <Save size={16} aria-hidden />
              {pending ? "Saving…" : uploading ? "Uploading photos…" : submitLabel}
            </button>
            </div>
          </div>
        </div>
      </form>
    </UploadActivity.Provider>
  );
}

type AutosaveState = { kind: "idle" } | { kind: "saving" } | { kind: "saved"; at: number } | { kind: "error"; message: string };

const autosaveDelay = 3000;
const savedTime = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit" });

/** Text fingerprint of everything the form would submit, to tell whether anything changed. */
function snapshot(form: HTMLFormElement) {
  return JSON.stringify([...new FormData(form)].filter(([key]) => key !== "id" && key !== "intent")
    .map(([key, value]) => [key, typeof value === "string" ? value : value.name]));
}

/**
 * Polls the form (rich editors and sortable lists update hidden inputs without firing input
 * events) and saves once a change has been left alone for a few seconds.
 */
function useAutosave(
  formRef: React.RefObject<HTMLFormElement | null>,
  save: ((data: FormData) => Promise<{ id?: string; savedAt?: number; error?: string }>) | undefined,
  onSaved: ((id: string) => void) | undefined,
  busy: () => boolean,
) {
  const [state, setState] = useState<AutosaveState>({ kind: "idle" });
  const latest = useRef({ save, onSaved, busy });
  useEffect(() => { latest.current = { save, onSaved, busy }; });

  useEffect(() => {
    if (!save) return;
    const form = formRef.current;
    if (!form) return;
    let saved = snapshot(form);
    let seen = saved;
    let changedAt = 0;
    let running = false;
    const startedAt = Date.now();

    const timer = window.setInterval(async () => {
      const current = snapshot(form);
      // Editors fill their hidden inputs just after mounting; treat that as the starting point.
      if (Date.now() - startedAt < 2500) { saved = seen = current; return; }
      if (current !== seen) { seen = current; changedAt = Date.now(); return; }
      if (current === saved || running || latest.current.busy() || Date.now() - changedAt < autosaveDelay) return;
      running = true;
      setState({ kind: "saving" });
      try {
        const result = await latest.current.save!(new FormData(form));
        if (result.error) {
          setState({ kind: "error", message: result.error });
        } else {
          saved = current;
          const idField = form.elements.namedItem("id");
          if (result.id && idField instanceof HTMLInputElement && !idField.value) {
            idField.value = result.id;
            latest.current.onSaved?.(result.id);
          }
          setState({ kind: "saved", at: result.savedAt ?? Date.now() });
        }
      } catch {
        setState({ kind: "error", message: "Autosave failed. Your changes are still here." });
      } finally {
        running = false;
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [formRef, save]);

  return state;
}

function AutosaveStatus({ state }: { state: AutosaveState }) {
  const text = state.kind === "saving" ? "Saving draft…"
    : state.kind === "saved" ? `Draft autosaved at ${savedTime.format(state.at)}`
    : state.kind === "error" ? `Not autosaved: ${state.message}` : "Changes autosave as a draft";
  return (
    <span role="status" className="admin-autosave-status" data-state={state.kind}>
      {state.kind === "saving" ? <LoaderCircle size={14} className="animate-spin" aria-hidden />
        : state.kind === "saved" ? <CloudCheck size={14} aria-hidden /> : null}
      {text}
    </span>
  );
}
