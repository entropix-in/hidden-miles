import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";
import { AdminNotice, DatabaseSetupNotice } from "@/components/admin/admin-ui";
import { loadAdminPayment, loadPaymentEvents } from "@/lib/content";
import { formatINR } from "@/lib/utils";

export const dynamic = "force-dynamic";

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

const statusLabels: Record<string, string> = {
  created: "Order created",
  attempted: "Attempted",
  authorized: "Authorized",
  captured: "Captured",
  paid: "Paid",
  failed: "Failed",
  refunded: "Refunded",
  partially_refunded: "Partially refunded",
  refund_created: "Refund initiated",
};

function paise(value: number) {
  return formatINR(Math.round(value / 100));
}

export default async function AdminPaymentDetailPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const result = await loadAdminPayment(id);
  const payment = result.data[0];
  const events = payment ? await loadPaymentEvents(payment.paymentId, payment.orderId) : [];
  const back = typeof query.from === "string" && query.from.startsWith("/admin/payments") ? query.from : "/admin/payments";

  if (!result.status.configured) {
    return <DatabaseSetupNotice configured={false} error={result.status.error} />;
  }

  return (
    <div className="admin-departure-workspace admin-departure-detail">
      <nav aria-label="Breadcrumb">
        <Link href={back} className="admin-data-link"><ArrowLeft size={16} aria-hidden /> Back to payments</Link>
      </nav>
      {result.status.error && <AdminNotice error={result.status.error} />}
      {payment ? (
        <>
          <header className="admin-workspace-header">
            <div>
              <h1 className="admin-page-title">{payment.paymentId || `Order ${payment.orderId || `#${payment._id}`}`}</h1>
              <p className="admin-departure-meta mt-1">
                Transaction #{payment._id} · {statusLabels[payment.status] ?? payment.status} · Created {dateFormatter.format(new Date(payment.createdAt))}
              </p>
            </div>
          </header>

          <div className="admin-booking-detail-panels">
            <section className="admin-data-panel admin-booking-detail-panel" aria-labelledby="payment-summary">
              <h2 id="payment-summary">Payment</h2>
              <dl className="admin-booking-facts">
                <div><dt>Status</dt><dd>{statusLabels[payment.status] ?? payment.status}</dd></div>
                <div><dt>Amount</dt><dd>{paise(payment.amount)} {payment.currency}</dd></div>
                {payment.refundedAmount > 0 ? (
                  <div><dt>Refunded</dt><dd>{paise(payment.refundedAmount)}{payment.refundId ? ` · ${payment.refundId}` : ""}</dd></div>
                ) : null}
                <div><dt>Method</dt><dd>{payment.method ? payment.method.toUpperCase() : "Not captured yet"}</dd></div>
                <div><dt>Order ID</dt><dd className="wrap-anywhere">{payment.orderId || "—"}</dd></div>
                <div><dt>Payment ID</dt><dd className="wrap-anywhere">{payment.paymentId || "—"}</dd></div>
                {payment.bookingId ? (
                  <div>
                    <dt>Booking</dt>
                    <dd>
                      <Link href={`/admin/bookings/${payment.bookingId}`} className="admin-data-link">
                        Booking #{payment.bookingId} <ArrowRight size={14} aria-hidden />
                      </Link>
                    </dd>
                  </div>
                ) : null}
                {payment.description ? <div><dt>Description</dt><dd>{payment.description}</dd></div> : null}
                <div><dt>Last event</dt><dd>{payment.lastEvent || "—"}</dd></div>
                <div><dt>Updated</dt><dd>{dateFormatter.format(new Date(payment.updatedAt))}</dd></div>
              </dl>
              {payment.notes && Object.keys(payment.notes).length ? (
                <dl className="admin-booking-facts mt-4">
                  {Object.entries(payment.notes).map(([key, value]) => (
                    <div key={key}><dt>{key}</dt><dd>{value}</dd></div>
                  ))}
                </dl>
              ) : null}
            </section>

            <section className="admin-data-panel admin-booking-detail-panel" aria-labelledby="payment-contact">
              <h2 id="payment-contact">Customer</h2>
              <dl className="admin-booking-contact">
                <div>
                  <dt>Email</dt>
                  <dd>{payment.email
                    ? <a className="admin-data-link" href={`mailto:${payment.email}`}>{payment.email}</a>
                    : "Not provided"}</dd>
                </div>
                <div>
                  <dt>Phone</dt>
                  <dd>{payment.phone
                    ? <a className="admin-data-link" href={`tel:${payment.phone.replace(/\s/g, "")}`}>{payment.phone}</a>
                    : "Not provided"}</dd>
                </div>
              </dl>
            </section>
          </div>

          <section className="admin-data-panel admin-booking-detail-panel" aria-labelledby="payment-events">
            <h2 id="payment-events">Webhook events <span className="admin-count">{events.length}</span></h2>
            {events.length ? (
              <div className="mt-4 space-y-3">
                {events.map((event) => (
                  <article key={event._id} className="rounded-xl border border-stone-200 bg-white p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-medium text-(--studio-text)">{event.eventType}</p>
                        <p className="mt-1 text-xs font-medium text-stone-500">
                          {event.eventId || `Event #${event._id}`} · {dateFormatter.format(new Date(event.createdAt))}
                          {event.paymentId ? ` · ${event.paymentId}` : ""}
                          {event.orderId ? ` · ${event.orderId}` : ""}
                        </p>
                      </div>
                      {event.signatureVerified ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-success-soft px-2.5 py-1 text-xs font-semibold text-success">
                          <CheckCircle2 size={13} aria-hidden /> Signature verified
                        </span>
                      ) : null}
                    </div>
                    {event.payload ? (
                      <details className="mt-3">
                        <summary className="cursor-pointer text-sm font-semibold text-navy-700">Raw webhook payload</summary>
                        <pre className="mt-2 max-h-72 overflow-auto rounded-lg bg-sand-100 p-3 text-xs leading-5">
                          {JSON.stringify(event.payload, null, 2)}
                        </pre>
                      </details>
                    ) : null}
                  </article>
                ))}
              </div>
            ) : (
              <p className="admin-editor-help mt-2">
                No webhook events recorded for this transaction yet. Add the Razorpay webhook URL
                <code className="mx-1 font-medium">https://thehiddenmiles.com/webhook/razorpay</code>
                to receive payment, refund and failure events here.
              </p>
            )}
          </section>

          <p className="admin-editor-help">
            This log is read-only. Payment status and refunds are synced automatically from Razorpay webhooks and verified checkout responses.
          </p>
        </>
      ) : <h1 className="admin-page-title">Transaction not found</h1>}
    </div>
  );
}
