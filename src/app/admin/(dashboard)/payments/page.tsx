import Link from "next/link";
import { ArrowUpRight, CreditCard, Search } from "lucide-react";
import { AdminListPagination, adminPageNumber } from "@/components/admin/admin-list-pagination";
import { AdminPageHeader, AdminNotice, DatabaseSetupNotice } from "@/components/admin/admin-ui";
import { loadAdminPayments } from "@/lib/content";
import type { AdminPaymentTransaction } from "@/lib/types";
import { formatINR } from "@/lib/utils";

export const dynamic = "force-dynamic";

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});
const pageSize = 15;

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

const statusTones: Record<string, string> = {
  captured: "bg-success-soft text-success",
  paid: "bg-success-soft text-success",
  authorized: "bg-gold-100 text-gold-700",
  created: "bg-sand-200 text-navy-700",
  attempted: "bg-sand-200 text-navy-700",
  failed: "bg-danger-soft text-danger",
  refunded: "bg-blue-50 text-blue-700",
  partially_refunded: "bg-blue-50 text-blue-700",
  refund_created: "bg-blue-50 text-blue-700",
};

function paise(value: number) {
  return formatINR(Math.round(value / 100));
}

function paymentSearchText(payment: AdminPaymentTransaction) {
  return [
    payment.paymentId,
    payment.orderId,
    payment.email,
    payment.phone,
    payment.method,
    payment.description,
    payment.bookingId ? `#${payment.bookingId}` : "",
  ].filter(Boolean).join(" ").toLowerCase();
}

export default async function AdminPaymentsPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [result, params] = await Promise.all([loadAdminPayments(), searchParams]);
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const status = typeof params.status === "string" ? params.status : "";
  const term = query.toLowerCase();
  const matched = result.data.filter((payment) =>
    (!term || paymentSearchText(payment).includes(term)) &&
    (!status || payment.status === status));
  const statuses = [...new Set(result.data.map((payment) => payment.status))].sort();
  const page = adminPageNumber(params.page, Math.max(1, Math.ceil(matched.length / pageSize)));
  const filters = new URLSearchParams();
  if (query) filters.set("q", query);
  if (status) filters.set("status", status);
  const returnTo = `/admin/payments${filters.size ? `?${filters}` : ""}`;

  return (
    <div className="admin-departure-workspace">
      <AdminPageHeader
        title="Payments"
        description="Every Razorpay order, payment, refund and webhook event, logged for the team."
      />

      {!result.status.configured ? (
        <DatabaseSetupNotice configured={false} error={result.status.error} />
      ) : (
        <>
          {result.status.error && <AdminNotice error={result.status.error} />}

          <section className="admin-data-panel" aria-labelledby="payments-list-title">
            <header className="admin-data-header admin-enquiry-header">
              <div>
                <h2 id="payments-list-title">Transactions <span className="admin-count">{matched.length}</span></h2>
              </div>
              <search>
                <form method="get" action="/admin/payments" className="admin-enquiry-search">
                  <label className="admin-search-field">
                    <span className="sr-only">Search transactions</span>
                    <Search size={16} aria-hidden />
                    <input
                      type="search"
                      className="field"
                      name="q"
                      defaultValue={query}
                      placeholder="Payment, order, email or phone"
                    />
                  </label>
                  <select name="status" defaultValue={status} className="field w-auto" aria-label="Filter by status">
                    <option value="">All statuses</option>
                    {statuses.map((value) => (
                      <option key={value} value={value}>{statusLabels[value] ?? value}</option>
                    ))}
                  </select>
                  <button className="btn-outline" type="submit">Filter</button>
                  {query || status ? <Link className="admin-data-link" href="/admin/payments">Clear</Link> : null}
                </form>
              </search>
            </header>

            {matched.length ? (
              <div className="admin-enquiry-table-wrap" tabIndex={0} role="region" aria-labelledby="payments-list-title">
                <table className="admin-data-table admin-enquiry-table" role="table">
                  <thead role="rowgroup">
                    <tr role="row">
                      <th scope="col" role="columnheader">Transaction</th>
                      <th scope="col" role="columnheader">Customer</th>
                      <th scope="col" role="columnheader">Amount</th>
                      <th scope="col" role="columnheader" className="admin-enquiry-status">Status</th>
                      <th scope="col" role="columnheader">Received</th>
                      <th scope="col" role="columnheader" className="admin-request-details-cell"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody role="rowgroup">
                    {matched.slice((page - 1) * pageSize, page * pageSize).map((payment) => {
                      const detailHref = `/admin/payments/${payment._id}?from=${encodeURIComponent(returnTo)}`;
                      const tone = statusTones[payment.status] ?? "bg-sand-200 text-navy-700";
                      return (
                        <tr key={payment._id} role="row" className="admin-clickable-row">
                          <th scope="row" role="rowheader" className="admin-enquiry-traveller">
                            <div className="admin-request-lines">
                              <Link className="admin-booking-detail-link admin-row-link" href={detailHref}>
                                {payment.paymentId || `Order ${payment.orderId || `#${payment._id}`}`}
                              </Link>
                              {payment.paymentId && payment.orderId ? <span className="admin-enquiry-contact">Order {payment.orderId}</span> : null}
                              {payment.method ? <span className="admin-enquiry-contact">{payment.method.toUpperCase()}</span> : null}
                            </div>
                          </th>
                          <td role="cell" className="admin-enquiry-message">
                            <div className="admin-request-lines">
                              {payment.email ? <a className="admin-enquiry-contact" href={`mailto:${payment.email}`}>{payment.email}</a> : <span className="admin-editor-help">No email</span>}
                              {payment.phone ? <a className="admin-enquiry-contact" href={`tel:${payment.phone.replace(/\s/g, "")}`}>{payment.phone}</a> : null}
                              {payment.bookingId ? (
                                <p>Booking <Link className="admin-data-link" href={`/admin/bookings/${payment.bookingId}`}>#{payment.bookingId}</Link></p>
                              ) : null}
                            </div>
                          </td>
                          <td role="cell" data-label="Amount">
                            <strong>{paise(payment.amount)}</strong>
                            {payment.refundedAmount > 0 ? (
                              <p className="text-danger">Refunded {paise(payment.refundedAmount)}</p>
                            ) : null}
                          </td>
                          <td role="cell" className="admin-enquiry-status">
                            <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>
                              {statusLabels[payment.status] ?? payment.status}
                            </span>
                          </td>
                          <td role="cell" data-label="Received" className="admin-enquiry-received">
                            <time dateTime={new Date(payment.createdAt).toISOString()}>
                              {dateFormatter.format(new Date(payment.createdAt))}
                            </time>
                            {payment.lastEvent ? <p>{payment.lastEvent}</p> : null}
                          </td>
                          <td role="cell" className="admin-request-details-cell">
                            <div className="admin-request-row-actions">
                              <Link href={detailHref} className="btn-outline admin-icon-button" aria-label="View transaction details">
                                <ArrowUpRight size={15} aria-hidden />
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="admin-list-empty">
                <CreditCard size={24} aria-hidden />
                <strong>{query || status ? "No transactions match your filters" : "No transactions yet"}</strong>
              </div>
            )}
            <AdminListPagination path="/admin/payments" filters={filters} page={page} total={matched.length} pageSize={pageSize} />
          </section>
        </>
      )}
    </div>
  );
}
