"use client";

import { useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Select } from "@/components/ui/select";
import { PhoneInput } from "@/components/ui/phone-input";
import { phoneProblem } from "@/lib/phone";

const collaborationTypes = [
  "Brand collaboration",
  "Creator / influencer",
  "Travel agency / operator",
  "Corporate / institution",
  "Event / community",
  "Other",
];

export function CollaborationForm() {
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    organisation: "",
    type: collaborationTypes[0],
    message: "",
  });
  const [honeypot, setHoneypot] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [phoneError, setPhoneError] = useState("");

  function update(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    if (field === "phone" && phoneError) setPhoneError("");
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = phoneProblem(form.phone, { required: true });
    setPhoneError(problem);
    if (problem) {
      document.getElementById("collab-phone")?.focus();
      return;
    }
    setStatus("sending");

    try {
      const response = await fetch("/api/enquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "collaboration",
          source: "/collaborate",
          name: form.name,
          phone: form.phone,
          email: form.email,
          company: honeypot,
          message: `Interested in: ${form.type}.${
            form.organisation ? ` Organisation / brand: ${form.organisation}.` : ""
          } ${form.message}`,
        }),
      });
      if (!response.ok) throw new Error("Request failed");
      setStatus("done");
    } catch {
      setStatus("error");
    }
  }

  if (status === "done") {
    return (
      <div className="w-full max-w-[520px] rounded-[20px] border border-sand-300 bg-paper p-7 text-center shadow-[0_24px_56px_-32px_rgba(11,39,53,0.25)] md:p-8">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-ink text-gold-400">
          <CheckCircle2 className="h-7 w-7" />
        </span>
        <h2 className="type-h3 mt-5 text-ink">Request received.</h2>
        <p className="type-small mx-auto mt-2 max-w-md text-stone-600">
          Thank you, {form.name.split(" ")[0] || "there"}. Our partnerships team will get in touch
          within two working days.
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="w-full max-w-[520px] rounded-[20px] border border-sand-300 bg-paper p-7 shadow-[0_24px_56px_-32px_rgba(11,39,53,0.25)] md:p-8"
    >
      <h2 className="type-h3 text-ink">Start a collaboration</h2>
      <p className="type-small mt-2 text-stone-500">
        Tell us a little about yourself and your idea.
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="collab-name" className="field-label">
            Full name
          </label>
          <input
            id="collab-name"
            required
            value={form.name}
            onChange={(event) => update("name", event.target.value)}
            placeholder="Your name"
            autoComplete="name"
            className="field"
          />
        </div>
        <div>
          <label htmlFor="collab-email" className="field-label">
            Email <span className="font-normal text-stone-500">(optional)</span>
          </label>
          <input
            id="collab-email"
            type="email"
            value={form.email}
            onChange={(event) => update("email", event.target.value)}
            placeholder="you@email.com"
            autoComplete="email"
            className="field"
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="collab-phone" className="field-label">
            Phone
          </label>
          <PhoneInput
            id="collab-phone"
            required
            value={form.phone}
            onChange={(value) => update("phone", value)}
            placeholder="98765 43210"
            aria-invalid={Boolean(phoneError)}
            aria-describedby={phoneError ? "collab-phone-error" : undefined}
          />
          {phoneError ? (
            <p id="collab-phone-error" className="field-error" role="alert">
              {phoneError}
            </p>
          ) : null}
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="collab-organisation" className="field-label">
            Organisation / brand <span className="font-normal text-stone-500">(optional)</span>
          </label>
          <input
            id="collab-organisation"
            value={form.organisation}
            onChange={(event) => update("organisation", event.target.value)}
            placeholder="Brand or company name"
            autoComplete="organization"
            className="field"
          />
        </div>
      </div>

      <div className="mt-4">
        <label htmlFor="collab-type" className="field-label">
          Collaboration type
        </label>
        <Select
          id="collab-type"
          value={form.type}
          onValueChange={(next) => update("type", next)}
        >
          {collaborationTypes.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </Select>
      </div>

      <div className="mt-4">
        <label htmlFor="collab-message" className="field-label">
          Tell us about your idea
        </label>
        <textarea
          id="collab-message"
          rows={4}
          required
          value={form.message}
          onChange={(event) => update("message", event.target.value)}
          placeholder="What kind of collaboration do you have in mind?"
          className="field resize-none"
        />
      </div>

      {/* Hidden from people; bots fill it and are ignored. */}
      <input
        type="text"
        name="company"
        tabIndex={-1}
        autoComplete="off"
        value={honeypot}
        onChange={(event) => setHoneypot(event.target.value)}
        className="sr-only"
        aria-hidden
      />

      {status === "error" ? (
        <p role="alert" className="mt-4 text-sm font-semibold text-danger">
          Something went wrong. Please call us on +91 98204 12345.
        </p>
      ) : null}

      <button
        type="submit"
        disabled={status === "sending"}
        className="btn btn-ink btn-lg mt-6 w-full disabled:opacity-60"
      >
        {status === "sending" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        Send request
        <span className="btn-dot">→</span>
      </button>
      <p className="mt-3 text-center text-[13px] font-medium text-stone-500">
        We usually reply within two working days.
      </p>
    </form>
  );
}
