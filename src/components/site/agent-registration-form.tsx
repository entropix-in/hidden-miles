"use client";

import { useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { PhoneInput } from "@/components/ui/phone-input";
import { phoneProblem } from "@/lib/phone";
import { agencyTypes, type AgentRegistrationInput } from "@/lib/agent-registration";

type Field = keyof AgentRegistrationInput;

const empty: AgentRegistrationInput = {
  agency: "", contactName: "", email: "", phone: "", city: "", state: "",
  agencyType: "Travel agency", yearsInBusiness: "3–10 years", gstin: "", licence: "", website: "", message: "",
};

const yearOptions = ["Under 1 year", "1–3 years", "3–10 years", "10+ years"];

const steps = [
  { title: "Your business", fields: ["agency", "agencyType", "yearsInBusiness", "city", "state"] },
  { title: "Contact person", fields: ["contactName", "phone", "email"] },
  { title: "Verification", fields: ["gstin", "licence", "website", "message"] },
] satisfies Array<{ title: string; fields: Field[] }>;

const stepOf = (field?: Field) => Math.max(0, steps.findIndex((step) => (step.fields as Field[]).includes(field as Field)));

export function AgentRegistrationForm() {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(empty);
  const [honeypot, setHoneypot] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<{ message: string; field?: Field } | null>(null);
  const done = step === steps.length;

  const update = (field: Field, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    if (error?.field === field) setError(null);
  };

  const input = (name: Field, label: string, props: React.InputHTMLAttributes<HTMLInputElement> & { optional?: boolean } = {}) => {
    const { optional, ...rest } = props;
    return (
      <div>
        <label htmlFor={`agent-${name}`} className="field-label">
          {label}{optional ? <span className="font-normal text-stone-500"> (optional)</span> : null}
        </label>
        <input id={`agent-${name}`} name={name} required={!optional} value={form[name]} className="field"
          onChange={(event) => update(name, event.target.value)}
          aria-invalid={error?.field === name || undefined} aria-describedby={error?.field === name ? "agent-error" : undefined} {...rest} />
      </div>
    );
  };

  const chips = (name: Field, label: string, options: readonly string[]) => (
    <div>
      <p className="field-label mb-0" id={`agent-${name}-label`}>{label}</p>
      <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-labelledby={`agent-${name}-label`}>
        {options.map((option) => (
          <button key={option} type="button" role="radio" aria-checked={form[name] === option}
            onClick={() => update(name, option)} className={cn("chip px-4 py-2", form[name] === option && "chip-active")}>
            {option}
          </button>
        ))}
      </div>
    </div>
  );

  async function next(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (step < steps.length - 1) {
      if (step === 1) {
        const problem = phoneProblem(form.phone, { required: true });
        if (problem) {
          setError({ message: problem, field: "phone" });
          requestAnimationFrame(() => document.getElementById("agent-phone")?.focus());
          return;
        }
      }
      setStep(step + 1);
      return;
    }
    setSending(true);
    try {
      const response = await fetch("/api/agent-registration", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, company: honeypot }),
      });
      const result = (await response.json().catch(() => ({}))) as { error?: string; field?: Field };
      if (!response.ok) {
        // Send the visitor back to the step holding the field the server rejected.
        setError({ message: result.error ?? "Something went wrong. Please try again.", field: result.field });
        if (result.field) {
          setStep(stepOf(result.field));
          requestAnimationFrame(() => document.getElementById(`agent-${result.field}`)?.focus());
        }
        return;
      }
      setStep(steps.length);
    } catch {
      setError({ message: "We couldn't reach the server. Check your connection and try again." });
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="w-full max-w-[520px] rounded-[20px] border border-sand-300 bg-paper p-7 shadow-[0_24px_56px_-32px_rgba(11,39,53,0.25)] md:p-8">
      <div className="flex items-center justify-between gap-3">
        <h2 className="type-h3 text-ink">{done ? "Registration sent" : steps[step].title}</h2>
        {!done ? <span className="text-sm font-semibold text-stone-500">Step {step + 1} of {steps.length}</span> : null}
      </div>
      <div className="mt-6 flex gap-2" aria-hidden>
        {steps.map((_, bar) => (
          <span key={bar} className={cn("h-1 flex-1 rounded-full", bar <= step ? "bg-gold-400" : "bg-sand-200")} />
        ))}
      </div>

      {done ? (
        <div className="mt-8 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-ink text-gold-400">
            <CheckCircle2 className="h-7 w-7" />
          </span>
          <h3 className="type-h3 mt-5 text-ink">Thanks, {form.contactName.split(" ")[0]}.</h3>
          <p className="type-small mt-2 text-stone-600">
            Our partnerships desk will verify {form.agency} and email your agent login and rate sheet to {form.email} within two working days.
          </p>
        </div>
      ) : (
        <form key={step} onSubmit={next} className="mt-6 space-y-5">
          {step === 0 ? (
            <>
              {input("agency", "Agency name", { placeholder: "Registered business name", autoComplete: "organization", autoFocus: true })}
              {chips("agencyType", "Business type", agencyTypes)}
              {chips("yearsInBusiness", "Years in business", yearOptions)}
              <div className="grid gap-4 sm:grid-cols-2">
                {input("city", "City", { placeholder: "Pune", autoComplete: "address-level2" })}
                {input("state", "State", { placeholder: "Maharashtra", autoComplete: "address-level1", optional: true })}
              </div>
            </>
          ) : step === 1 ? (
            <>
              {input("contactName", "Your name", { placeholder: "Full name", autoComplete: "name", autoFocus: true })}
              <div className="grid gap-4">
                <div>
                  <label htmlFor="agent-phone" className="field-label">Mobile</label>
                  <PhoneInput
                    id="agent-phone"
                    required
                    value={form.phone}
                    onChange={(value) => update("phone", value)}
                    placeholder="98765 43210"
                    aria-invalid={error?.field === "phone"}
                    aria-describedby={error?.field === "phone" ? "agent-error" : undefined}
                  />
                </div>
                {input("email", "Work email", { type: "email", placeholder: "you@agency.com", autoComplete: "email" })}
              </div>
              <p className="field-hint">Your agent login and rate sheet will be sent to this email.</p>
            </>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                {input("gstin", "GSTIN", { placeholder: "27ABCDE1234F1Z5", optional: true, autoFocus: true, maxLength: 15 })}
                {input("licence", "IATA / TAAI no.", { placeholder: "If you have one", optional: true })}
              </div>
              {input("website", "Website or Instagram", { placeholder: "www.youragency.com", autoComplete: "url", optional: true })}
              <div>
                <label htmlFor="agent-message" className="field-label">
                  What do you mostly sell? <span className="font-normal text-stone-500">(optional)</span>
                </label>
                <textarea id="agent-message" rows={3} value={form.message} onChange={(event) => update("message", event.target.value)}
                  placeholder="Family holidays in Kashmir and Kerala, ~40 travellers a month…" className="field resize-none" />
              </div>
              {/* Hidden from people; bots fill it and are ignored. */}
              <input type="text" name="company" tabIndex={-1} autoComplete="off" value={honeypot}
                onChange={(event) => setHoneypot(event.target.value)} className="sr-only" aria-hidden />
            </>
          )}

          {error ? <p id="agent-error" role="alert" className="text-sm font-semibold text-danger">{error.message}</p> : null}

          <div className="flex items-center gap-3">
            {step > 0 ? <button type="button" onClick={() => { setError(null); setStep(step - 1); }} className="btn btn-outline">Back</button> : null}
            <button type="submit" disabled={sending} className="btn btn-ink btn-lg flex-1 disabled:opacity-60">
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {step < steps.length - 1 ? "Continue" : "Submit registration"}
              <span className="btn-dot">→</span>
            </button>
          </div>
          {step === 0 ? <p className="text-center text-[13px] font-medium text-stone-500">Takes 2 minutes, no joining fee</p> : null}
        </form>
      )}
    </div>
  );
}
