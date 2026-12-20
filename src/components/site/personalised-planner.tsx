"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Mail, MessageCircle } from "lucide-react";
import { site } from "@/data/site";
import { cn } from "@/lib/utils";
import { Select } from "@/components/ui/select";

const styles = [
  "Honeymoon",
  "Family",
  "Adventure",
  "Slow & relaxed",
  "Luxury",
  "Spiritual",
];

const monthOptions = [
  "Flexible",
  "December 2026",
  "January 2027",
  "February 2027",
  "March 2027",
  "April 2027",
  "May 2027",
  "June 2027",
  "July 2027",
  "August 2027",
  "September 2027",
  "October 2027",
  "November 2027",
  "December 2027",
];

const durationOptions = [
  "3–5 days",
  "6–8 days",
  "7–9 days",
  "10–14 days",
  "15+ days",
];

export function PersonalisedPlanner() {
  const [step, setStep] = useState(0);
  const [trip, setTrip] = useState({
    destination: "",
    when: "December 2026",
    duration: "7–9 days",
    style: "Family",
  });
  const [contact, setContact] = useState({
    name: "",
    email: "",
    phone: "",
    message: "",
  });
  const [status, setStatus] = useState<"idle" | "sending" | "error">("idle");
  // Errors show after the first send attempt, then update as the visitor types.
  const [checked, setChecked] = useState(false);
  const errors = validateContact(contact);
  const errorFor = (field: ContactField) => (checked ? errors[field] : undefined);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setChecked(true);
    const firstInvalid = (["name", "email", "phone"] as const).find((field) => errors[field]);
    if (firstInvalid) {
      document.getElementById(`planner-${firstInvalid}`)?.focus();
      return;
    }
    setStatus("sending");

    try {
      const response = await fetch("/api/enquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "enquiry",
          source: "/personalised",
          name: contact.name,
          email: contact.email,
          phone: contact.phone,
          destination: trip.destination,
          travelMonth: trip.when,
          travellers: "2",
          message: `Trip style: ${trip.style}. Duration: ${trip.duration}. ${contact.message}`,
        }),
      });
      if (!response.ok) throw new Error("Request failed");
      setStep(3);
      setStatus("idle");
    } catch {
      setStatus("error");
    }
  }

  return (
    <div className="w-full max-w-[520px] rounded-[20px] border border-sand-300 bg-paper p-7 shadow-[0_24px_56px_-32px_rgba(11,39,53,0.25)] md:p-8">
      <div className="flex items-center justify-between gap-3">
        <h2 className="type-h3 text-ink">Start planning</h2>
        {step < 3 ? (
          <span className="text-sm font-semibold text-stone-500">
            Step {step + 1} of 3
          </span>
        ) : null}
      </div>

      <div className="mt-6 flex gap-2">
        {[0, 1, 2].map((bar) => (
          <span
            key={bar}
            className={cn(
              "h-1 flex-1 rounded-full",
              bar <= step ? "bg-gold-400" : "bg-sand-200",
            )}
          />
        ))}
      </div>

      {step === 3 ? (
        <div className="mt-8 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-ink text-gold-400">
            <CheckCircle2 className="h-7 w-7" />
          </span>
          <h3 className="type-h3 mt-5 text-ink">Your brief is with us{contact.name ? `, ${contact.name.split(" ")[0]}` : ""}</h3>
          <p className="type-small mx-auto mt-1.5 max-w-xs text-stone-500">
            We&apos;ve received it and a travel specialist will get back to you shortly.
          </p>
          <div className="mt-6 overflow-hidden rounded-2xl border border-sand-300 bg-sand-50 text-left">
            <div className="flex items-baseline justify-between gap-3 border-b border-sand-300 px-4 py-3">
              <span className="text-[13px] font-medium text-stone-500">Your brief</span>
              <span className="truncate font-semibold text-ink">{trip.destination.trim() || "Open to ideas"}</span>
            </div>
            <dl className="grid grid-cols-3 divide-x divide-sand-300 border-b border-sand-300">
              {[["When", trip.when], ["Length", trip.duration], ["Style", trip.style]].map(([label, value]) => (
                <div key={label} className="flex flex-col-reverse px-4 py-3">
                  <dt className="mt-0.5 text-xs text-stone-500">{label}</dt>
                  <dd className="truncate text-sm font-semibold text-ink">{value}</dd>
                </div>
              ))}
            </dl>
            {contact.message.trim() && (
              <p className="line-clamp-3 border-b border-sand-300 px-4 py-3 text-sm italic text-stone-600">
                &ldquo;{contact.message.trim()}&rdquo;
              </p>
            )}
            <div className="space-y-2 px-4 py-3 text-sm text-stone-600">
              <p className="flex items-center gap-2.5">
                <MessageCircle className="h-4 w-4 shrink-0 text-gold-700" aria-hidden />
                <span className="min-w-0 truncate">
                  Reply on WhatsApp <span className="font-semibold text-ink">{contact.phone}</span>
                </span>
              </p>
              {contact.email ? (
                <p className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 shrink-0 text-gold-700" aria-hidden />
                  <a href={`mailto:${contact.email}`} className="min-w-0 truncate hover:text-ink">
                    {contact.email}
                  </a>
                </p>
              ) : null}
            </div>
          </div>
        </div>
      ) : step === 0 ? (
        <form
          className="mt-6 space-y-6"
          onSubmit={(event) => {
            event.preventDefault();
            setStep(1);
          }}
        >
          <div>
            <label htmlFor="planner-destination" className="field-label">
              Where would you like to go?
            </label>
            <input
              id="planner-destination"
              value={trip.destination}
              onChange={(event) =>
                setTrip((current) => ({ ...current, destination: event.target.value }))
              }
              placeholder="Kerala, Bali, Japan…"
              className="field h-10 py-2 leading-5"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="planner-when" className="field-label">
                When
              </label>
              <Select
                id="planner-when"
                value={trip.when}
                onValueChange={(next) =>
                  setTrip((current) => ({
                    ...current,
                    when: next,
                  }))
                }
                className="h-10 py-2 leading-5"
              >
                {monthOptions.map((month) => (
                  <option key={month} value={month}>
                    {/* Short month keeps "Dec 2026" from truncating in the half-width field. */}
                    {month.replace(/^(\w{3})\w*/, "$1")}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label htmlFor="planner-duration" className="field-label">
                How long
              </label>
              <Select
                id="planner-duration"
                value={trip.duration}
                onValueChange={(next) =>
                  setTrip((current) => ({
                    ...current,
                    duration: next,
                  }))
                }
                className="h-10 py-2 leading-5"
              >
                {durationOptions.map((duration) => (
                  <option key={duration} value={duration}>
                    {duration}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div>
            <p className="field-label mb-0">Trip style</p>
            <div className="mt-6 flex flex-wrap gap-2">
              {styles.map((style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => setTrip((current) => ({ ...current, style }))}
                  className={cn(
                    "chip px-5 py-2.5",
                    trip.style === style && "chip-active",
                  )}
                >
                  {style}
                </button>
              ))}
            </div>
          </div>

          <button type="submit" className="btn btn-ink btn-lg w-full">
            Continue
            <span className="btn-dot">→</span>
          </button>
          <p className="text-center text-[13px] font-medium text-stone-500">
            Takes 2 minutes, no payment needed
          </p>
        </form>
      ) : (
        <form onSubmit={submit} noValidate className="mt-6 space-y-4">
          <div>
            <label htmlFor="planner-name" className="field-label">
              Your name
            </label>
            <input
              id="planner-name"
              required
              aria-invalid={Boolean(errorFor("name"))}
              aria-describedby={errorFor("name") ? "planner-name-error" : undefined}
              value={contact.name}
              onChange={(event) =>
                setContact((current) => ({ ...current, name: event.target.value }))
              }
              placeholder="Your name"
              autoComplete="name"
              className="field"
            />
            <FieldError id="planner-name-error" message={errorFor("name")} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="planner-email" className="field-label">
                Email
              </label>
              <input
                id="planner-email"
                type="email"
                aria-invalid={Boolean(errorFor("email"))}
                aria-describedby={errorFor("email") ? "planner-email-error" : undefined}
                value={contact.email}
                onChange={(event) =>
                  setContact((current) => ({ ...current, email: event.target.value }))
                }
                placeholder="you@email.com"
                autoComplete="email"
                className="field"
              />
              <FieldError id="planner-email-error" message={errorFor("email")} />
            </div>
            <div>
              <label htmlFor="planner-phone" className="field-label">
                WhatsApp number
              </label>
              <input
                id="planner-phone"
                type="tel"
                inputMode="tel"
                required
                aria-invalid={Boolean(errorFor("phone"))}
                aria-describedby={errorFor("phone") ? "planner-phone-error" : undefined}
                value={contact.phone}
                onChange={(event) =>
                  setContact((current) => ({ ...current, phone: event.target.value }))
                }
                placeholder="+91"
                autoComplete="tel"
                className="field"
              />
              <FieldError id="planner-phone-error" message={errorFor("phone")} />
            </div>
          </div>
          <div>
            <label htmlFor="planner-message" className="field-label">
              Anything else we should know?
            </label>
            <textarea
              id="planner-message"
              rows={3}
              value={contact.message}
              onChange={(event) =>
                setContact((current) => ({ ...current, message: event.target.value }))
              }
              placeholder="Who is travelling, what you love, anything to avoid…"
              className="field resize-none"
            />
          </div>

          {status === "error" ? (
            <p className="text-sm font-semibold text-danger">
              Something went wrong. Please try again or call us.
            </p>
          ) : null}

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setStep(0)}
              className="btn btn-outline"
            >
              Back
            </button>
            <button
              type="submit"
              disabled={status === "sending"}
              className="btn btn-ink flex-1 disabled:opacity-60"
            >
              {status === "sending" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : null}
              Send my brief
              <span className="btn-dot">→</span>
            </button>
          </div>
        </form>
      )}

      <div className="mt-6 flex flex-col items-center justify-between gap-3 border-t border-sand-200 pt-5 text-center sm:flex-row sm:text-left">
        <p className="type-small text-stone-600">
          <span className="block font-semibold text-ink">{step === 3 ? "Need something sooner?" : "Want to connect directly?"}</span>
          {step === 3 && <span className="block">Chat with us now.</span>}
        </p>
        <a href={site.whatsappHref} target="_blank" rel="noopener noreferrer"
          className="btn btn-whatsapp shrink-0" aria-label="Message Hidden Miles on WhatsApp (opens in a new tab)">
          <MessageCircle className="h-4 w-4" aria-hidden /> Chat on WhatsApp
        </a>
      </div>
    </div>
  );
}

type ContactField = "name" | "email" | "phone";

/** Checks the contact step. Email is optional but must look right when given. */
function validateContact(contact: { name: string; email: string; phone: string }) {
  const errors: Partial<Record<ContactField, string>> = {};
  if (contact.name.trim().length < 2) errors.name = "Please enter your name.";
  const email = contact.email.trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = "Enter a valid email.";
  const phone = contact.phone.trim();
  const digits = phone.replace(/\D/g, "");
  if (!digits) errors.phone = "Please enter your number.";
  else if (/[^+\d\s()-]/.test(phone) || digits.length < 8 || digits.length > 15) {
    errors.phone = "Enter a valid number.";
  }
  return errors;
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return <p id={id} className="field-error" role="alert">{message}</p>;
}
