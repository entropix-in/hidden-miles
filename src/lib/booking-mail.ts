import "server-only";
import { guestLabel } from "@/lib/guests";
import { site } from "@/data/site";
import { deliverMail, escapeHtml } from "@/lib/mail";
import { planLabel } from "@/lib/booking-checkout";
import { loadSiteOptions } from "@/lib/site-options";
import { tierLabels, isTierKey } from "@/lib/tour-tiers";

/** The booking fields the emails read. Matches a bookings row. */
export type MailBooking = {
  id: number;
  tourSlug: string;
  tourTitle: string;
  startDate: string | null;
  name: string;
  email: string;
  phone: string;
  travellers: number;
  children?: number | null;
  amount: number;
  paidAmount: number;
  paymentPlan: string | null;
  tier: string | null;
  city: string | null;
  status: "pending" | "confirmed" | "cancelled";
};

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const dateFormat = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export function formatTravelDate(date: string | null) {
  return date ? dateFormat.format(new Date(`${date}T00:00:00Z`)) : "To be confirmed";
}

/** 30 days before travel, when the balance is due. */
function balanceDueDate(date: string | null) {
  if (!date) return null;
  const due = new Date(`${date}T00:00:00Z`);
  due.setUTCDate(due.getUTCDate() - 30);
  return due.toISOString().slice(0, 10);
}

function balance(booking: MailBooking) {
  return Math.max(0, booking.amount - booking.paidAmount);
}

function detailRows(booking: MailBooking): [string, string][] {
  const owed = balance(booking);
  // A full payment is discounted, so nothing is owed even though paid < amount.
  const fullyPaid = booking.paymentPlan === "full" || owed === 0;
  return [
    ["Booking", `#${booking.id}`],
    ["Tour", booking.tourTitle],
    ...(booking.tier && isTierKey(booking.tier) ? [["Category", `${tierLabels[booking.tier]} (private tour)`] as [string, string]] : []),
    ["Travel date", formatTravelDate(booking.startDate)],
    ...(booking.city ? [["Starting city", booking.city] as [string, string]] : []),
    ["Travellers", guestLabel(booking.travellers, booking.children)],
    ["Tour price", inr.format(booking.amount)],
    ["Paid", `${inr.format(booking.paidAmount)} (${planLabel(booking.paymentPlan)})`],
    ...(fullyPaid ? [] : [["Balance", `${inr.format(owed)}${balanceDueDate(booking.startDate) ? ` due by ${formatTravelDate(balanceDueDate(booking.startDate))}` : ""}`] as [string, string]]),
    ["Status", statusLabel(booking)],
  ];
}

export function statusLabel(booking: Pick<MailBooking, "status" | "paymentPlan" | "amount" | "paidAmount">) {
  if (booking.status === "cancelled") return "Cancelled";
  if (booking.status === "pending") return "Waiting for confirmation";
  if (booking.paymentPlan !== "full" && booking.amount > booking.paidAmount) return "Confirmed · balance payment pending";
  return "Confirmed";
}

type BookingMail = {
  subject: string;
  heading: string;
  intro: string[];
  booking?: MailBooking;
  /** Overrides the booking summary rows, for emails without a saved booking. */
  rows?: [string, string][];
  cta?: { label: string; url: string };
  footnote?: string;
};

function render({ heading, intro, booking, rows: customRows, cta, footnote }: BookingMail, greeting: string, phone: string) {
  const rows = customRows ?? (booking ? detailRows(booking) : []);
  const text = [
    `${greeting},`, "", ...intro.flatMap((line) => [line, ""]),
    ...rows.map(([label, value]) => `${label}: ${value}`), "",
    ...(cta ? [`${cta.label}: ${cta.url}`, ""] : []),
    ...(footnote ? [footnote, ""] : []),
    "Hidden Miles", `${phone} · ${site.email}`,
  ].join("\n");

  const html = `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#faf8f3;font-family:Arial,Helvetica,sans-serif;color:#0b2735;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #eae2cf;border-radius:20px;overflow:hidden;">
      <tr>
        <td style="background:#0b2735;padding:24px 32px;">
          <p style="margin:0;font-size:13px;letter-spacing:0.14em;text-transform:uppercase;color:#ddb02a;font-weight:bold;">Hidden Miles</p>
          <p style="margin:6px 0 0;font-size:22px;font-weight:bold;color:#ffffff;">${escapeHtml(heading)}</p>
        </td>
      </tr>
      <tr>
        <td style="padding:32px;">
          <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">${escapeHtml(greeting)},</p>
          ${intro.map((line) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;">${escapeHtml(line)}</p>`).join("\n          ")}
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:10px 0 6px;border:1px solid #eae2cf;border-radius:14px;border-collapse:separate;">
            ${rows.map(([label, value], index) => `<tr>
              <td style="padding:10px 16px;font-size:13px;color:#265a6d;${index ? "border-top:1px solid #f0ead9;" : ""}width:38%;">${escapeHtml(label)}</td>
              <td style="padding:10px 16px;font-size:14px;font-weight:bold;color:#0b2735;${index ? "border-top:1px solid #f0ead9;" : ""}">${escapeHtml(value)}</td>
            </tr>`).join("\n            ")}
          </table>
          ${cta ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:20px;"><tr><td style="border-radius:999px;background:#0b2735;">
            <a href="${escapeHtml(cta.url)}" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:bold;color:#ffffff;text-decoration:none;">${escapeHtml(cta.label)}</a>
          </td></tr></table>` : ""}
          ${footnote ? `<p style="margin:24px 0 0;font-size:13px;line-height:1.6;color:#265a6d;">${escapeHtml(footnote)}</p>` : ""}
        </td>
      </tr>
      <tr>
        <td style="padding:18px 32px;background:#faf8f3;border-top:1px solid #eae2cf;font-size:12px;line-height:1.6;color:#265a6d;">
          ${escapeHtml(site.legalName)} · ${escapeHtml(phone)} · ${escapeHtml(site.email)}
        </td>
      </tr>
    </table>
  </body>
</html>`;
  return { text, html };
}

async function sendToTraveller(mail: BookingMail & { booking: MailBooking }, reference: string) {
  const { expertPhone } = await loadSiteOptions();
  const first = mail.booking.name.split(" ")[0] || "traveller";
  const { text, html } = render(mail, `Hi ${first}`, expertPhone);
  return deliverMail({ to: mail.booking.email, name: mail.booking.name, subject: mail.subject, text, html, reference });
}

const accountUrl = () => `${site.url.replace(/\/$/, "")}/account`;

/** True when a part-payment plan still owes a balance (a full payment can be discounted). */
export function hasOutstandingBalance(booking: Pick<MailBooking, "paymentPlan" | "amount" | "paidAmount">) {
  return booking.paymentPlan !== "full" && booking.amount > booking.paidAmount;
}

/** Right after payment: what we received and what happens next. */
export function sendBookingReceivedEmail(booking: MailBooking) {
  const owed = booking.paymentPlan !== "full" && balance(booking) > 0;
  const due = balanceDueDate(booking.startDate);
  const intro = booking.status === "pending"
    ? [
      `Thank you for booking ${booking.tourTitle}. We have received your payment of ${inr.format(booking.paidAmount)}.`,
      "Your booking is waiting for confirmation: our team is reserving your hotels and transport and will confirm within 24 hours. You will get another email as soon as it is confirmed.",
    ]
    : [
      `Your booking for ${booking.tourTitle} is confirmed. We have received your payment of ${inr.format(booking.paidAmount)}.`,
      owed
        ? `The balance of ${inr.format(balance(booking))} is due${due ? ` by ${formatTravelDate(due)}` : " 30 days before you travel"}. We will remind you before it is due.`
        : "Your tour is fully paid. We will be in touch with your travel documents closer to the date.",
    ];
  return sendToTraveller({
    subject: booking.status === "pending" ? `Booking received: ${booking.tourTitle} (#${booking.id})` : `Booking confirmed: ${booking.tourTitle} (#${booking.id})`,
    heading: booking.status === "pending" ? "We've received your booking" : "Your booking is confirmed",
    intro,
    booking,
    cta: { label: "View my booking", url: accountUrl() },
    footnote: "Questions? Reply to this email or call us, we are happy to help.",
  }, `booking-received-${booking.id}`);
}

/** When the team changes the booking's status in the admin. */
export function sendBookingStatusEmail(booking: MailBooking) {
  const owed = booking.paymentPlan !== "full" && balance(booking) > 0;
  const content: Record<MailBooking["status"], Omit<BookingMail, "booking">> = {
    confirmed: {
      subject: `Booking confirmed: ${booking.tourTitle} (#${booking.id})`,
      heading: "Your booking is confirmed",
      intro: [
        `Good news: your booking for ${booking.tourTitle} on ${formatTravelDate(booking.startDate)} is confirmed.`,
        owed ? `Your balance of ${inr.format(balance(booking))} is waiting for payment and is due 30 days before you travel.` : "Your tour is fully paid. We will share travel documents closer to the date.",
      ],
      cta: { label: "View my booking", url: accountUrl() },
    },
    pending: {
      subject: `Booking update: ${booking.tourTitle} (#${booking.id})`,
      heading: "Your booking is waiting for confirmation",
      intro: [`We are re-checking a few details for your ${booking.tourTitle} booking and will confirm shortly.`],
      cta: { label: "View my booking", url: accountUrl() },
    },
    cancelled: {
      subject: `Booking cancelled: ${booking.tourTitle} (#${booking.id})`,
      heading: "Your booking has been cancelled",
      intro: [
        `Your booking for ${booking.tourTitle} on ${formatTravelDate(booking.startDate)} has been cancelled.`,
        "Any refund due under our cancellation policy will be sent to your original payment method. Reply to this email if you have questions.",
      ],
    },
  };
  return sendToTraveller({ ...content[booking.status], booking }, `booking-status-${booking.id}-${booking.status}`);
}

/** A day or two before travel. */
export function sendTripReminderEmail(booking: MailBooking, daysBefore: number) {
  return sendToTraveller({
    subject: `Your ${booking.tourTitle} trip starts ${daysBefore === 1 ? "tomorrow" : `in ${daysBefore} days`}`,
    heading: daysBefore === 1 ? "See you tomorrow!" : `${daysBefore} days to go`,
    intro: [
      `Your ${booking.tourTitle} tour starts on ${formatTravelDate(booking.startDate)}. We can't wait to travel with you.`,
      "Please carry a valid government photo ID for every traveller, comfortable shoes and any personal medication. Our team will call the lead traveller with pickup details.",
    ],
    booking,
    cta: { label: "View my booking", url: accountUrl() },
    footnote: "Need to reach us on the way? Call or WhatsApp the number below.",
  }, `booking-reminder-${booking.id}`);
}

/** A receipt for a payment captured after the booking was created, e.g. a balance payment. */
export function sendBookingPaymentReceivedEmail(
  booking: MailBooking,
  payment: { amount: number; paymentId?: string | null; method?: string | null },
) {
  const owed = balance(booking);
  const settled = booking.paymentPlan === "full" || owed <= 0;
  const due = balanceDueDate(booking.startDate);
  const method = payment.method ? ` (${payment.method.toUpperCase()})` : "";
  return sendToTraveller({
    subject: `Payment received: ${booking.tourTitle} (#${booking.id})`,
    heading: "Payment received",
    intro: [
      `We have received your payment of ${inr.format(payment.amount)}${method} for ${booking.tourTitle}.`,
      settled
        ? "Your tour is now fully paid. We will share travel documents closer to the date."
        : `Your remaining balance is ${inr.format(owed)}${due ? `, due by ${formatTravelDate(due)}` : ""}.`,
    ],
    booking,
    cta: { label: "View my booking", url: accountUrl() },
    footnote: payment.paymentId
      ? `Payment reference: ${payment.paymentId}. Questions? Reply to this email or call us.`
      : "Questions? Reply to this email or call us.",
  }, `booking-payment-received-${booking.id}-${payment.paymentId ?? "payment"}`);
}

/** A saved booking whose payment failed or whose balance is still waiting to be paid. */
export function sendBookingAwaitingPaymentEmail(
  booking: MailBooking,
  details: { attemptedAmount?: number; paymentId?: string | null } = {},
) {
  const owed = balance(booking);
  const due = balanceDueDate(booking.startDate);
  const attempted = details.attemptedAmount && details.attemptedAmount > 0
    ? `We could not complete your recent payment of ${inr.format(details.attemptedAmount)} for ${booking.tourTitle}.`
    : `Your booking for ${booking.tourTitle} is awaiting payment.`;
  return sendToTraveller({
    subject: `Payment pending: ${booking.tourTitle} (#${booking.id})`,
    heading: "Your payment is pending",
    intro: [
      attempted,
      owed > 0
        ? `${inr.format(owed)} is still due${due ? ` by ${formatTravelDate(due)}` : ""}. You can pay it from your account, or reply to this email and we will send a payment link.`
        : "Please check your account for the latest payment details, or reply to this email if you have already paid.",
      "If money was debited and the payment did not go through, your bank will reverse it within 5–7 working days.",
    ],
    booking,
    cta: { label: "View my booking", url: accountUrl() },
    footnote: "Questions? Reply to this email or call us and we will help you complete the payment.",
  }, `booking-awaiting-payment-${booking.id}-${details.paymentId ?? "pending"}`);
}

/** A checkout payment failed before a booking row was saved. */
export async function sendOrderAwaitingPaymentEmail(order: {
  email: string;
  name?: string | null;
  tourTitle: string;
  tourSlug?: string | null;
  plan: string;
  travellers: number;
  amount: number;
  orderId?: string | null;
}) {
  const { expertPhone } = await loadSiteOptions();
  const subject = `Payment pending: ${order.tourTitle}`;
  const base = site.url.replace(/\/$/, "");
  const url = order.tourSlug
    ? `${base}/tours/${encodeURIComponent(order.tourSlug)}/book`
    : `${base}/tours`;
  const name = order.name?.trim() ?? "";
  const greeting = name ? `Hi ${name.split(" ")[0] || "traveller"}` : "Hi there";
  const mail: BookingMail = {
    subject,
    heading: "Your booking is awaiting payment",
    intro: [
      `We could not complete your payment of ${inr.format(order.amount)} for ${order.tourTitle}.`,
      "No seats are held until payment is received. You can try the payment again below — if money was debited, your bank will reverse it within 5–7 working days.",
    ],
    rows: [
      ["Tour", order.tourTitle],
      ["Plan", planLabel(order.plan)],
      ["Travellers", String(order.travellers)],
      ["Amount due", inr.format(order.amount)],
      ["Status", "Awaiting payment"],
    ],
    cta: { label: "Complete payment", url },
    footnote: "Questions? Reply to this email or call us and we will help you complete the booking.",
  };
  const { text, html } = render(mail, greeting, expertPhone);
  return deliverMail({
    to: order.email,
    name: name || "traveller",
    subject,
    text,
    html,
    reference: `order-awaiting-payment-${order.orderId ?? order.email}`,
  });
}

/** Alert for the team on every new booking. */
export async function sendAdminNewBookingEmail(booking: MailBooking) {
  const { adminEmail, expertPhone } = await loadSiteOptions();
  const mail: BookingMail = {
    subject: `New booking #${booking.id}: ${booking.tourTitle} · ${inr.format(booking.paidAmount)} paid`,
    heading: "New booking",
    intro: [
      `${booking.name} (${booking.email}, WhatsApp no. ${booking.phone}) booked ${booking.tourTitle}.`,
      booking.status === "pending" ? "This private tour is waiting for confirmation. Confirm it in the admin once hotels are reserved." : "The booking is confirmed automatically.",
    ],
    booking,
    cta: { label: "Open in admin", url: `${site.url.replace(/\/$/, "")}/admin/bookings/${booking.id}` },
  };
  const { text, html } = render(mail, "Hello team", expertPhone);
  return deliverMail({ to: adminEmail, name: "Hidden Miles team", subject: mail.subject, text, html, reference: `booking-admin-${booking.id}` });
}
