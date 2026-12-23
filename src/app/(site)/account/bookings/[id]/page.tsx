import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  Mail,
  MapPin,
  Phone,
  UserRound,
} from "lucide-react";
import { Breadcrumbs } from "@/components/site/breadcrumbs";
import { WhatsAppIcon } from "@/components/site/whatsapp-icon";
import { loadTours, loadUserBooking } from "@/lib/content";
import { bookingStatusLabels } from "@/lib/booking-status";
import { planLabel } from "@/lib/payment-plans";
import { tierLabels, type TierKey } from "@/lib/tour-tiers";
import type { BookingStatus } from "@/lib/types";
import { loadSiteOptions } from "@/lib/site-options";
import { whatsappLink } from "@/lib/site-text";
import { requireUser } from "@/lib/user-auth";
import { formatINR, imageUrl } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Booking Details",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const bookedFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});

const statusStyles: Record<BookingStatus, string> = {
  pending: "badge badge-gold",
  confirmed: "badge badge-success",
  cancelled: "badge badge-danger",
};

function formatDate(value?: string) {
  if (!value) return "Date to be confirmed";
  return dateFormatter.format(new Date(`${value}T00:00:00Z`));
}

function formatTier(tier?: string) {
  if (!tier) return "";
  return tierLabels[tier as TierKey] ?? tier;
}

export default async function AccountBookingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser(`/account/bookings/${id}`);
  const booking = await loadUserBooking(user.id, id);
  if (!booking) notFound();

  const [tours, options] = await Promise.all([
    loadTours({ includeUnlisted: true }),
    loadSiteOptions(),
  ]);
  const tour = tours.find((item) => item.slug === booking.tourSlug);
  const image = tour?.image;
  // Deleted, archived or draft packages have no public page; the booking still shows.
  const offered = tour?.status === "published" && !tour.deletedAt;

  const bookingRef = `HM-${booking._id.padStart(5, "0")}`;
  const title = booking.tourTitle || tour?.title || booking.tourSlug;
  const travellers = `${booking.travellers} ${
    booking.travellers === 1 ? "traveller" : "travellers"
  }`;
  const balance = booking.paymentPlan === "full"
    ? 0
    : Math.max(0, booking.amount - (booking.paidAmount ?? 0));
  const origin = [booking.originCity, booking.originState].filter(Boolean).join(", ");

  return (
    <div className="bg-sand-100">
      <div className="container-page pt-6 md:pt-8">
        <Breadcrumbs
          items={[
            { label: "My account", href: "/account" },
            { label: `Booking ${bookingRef}` },
          ]}
        />
      </div>

      <div className="container-page py-8 md:py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h1 className="type-h1 text-ink">Booking Details</h1>
          <Link href="/account" className="btn btn-outline btn-sm">
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Back to my trips
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[1fr_340px] lg:items-start">
          <div className="space-y-4">
            <section
              aria-labelledby="booking-summary"
              className="overflow-hidden rounded-[20px] border border-sand-300 bg-paper"
            >
              <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
                <div className="relative h-[92px] w-full shrink-0 overflow-hidden rounded-[14px] bg-ink sm:h-[92px] sm:w-[132px]">
                  {image ? (
                    <Image
                      src={imageUrl(image, 500)}
                      alt={title}
                      fill
                      sizes="132px"
                      className="object-cover"
                    />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={statusStyles[booking.status]}>
                      {bookingStatusLabels[booking.status]}
                    </span>
                    {!offered ? <span className="badge">No longer offered</span> : null}
                    <span className="text-[12px] font-semibold text-stone-500">
                      Ref {bookingRef}
                    </span>
                  </div>
                  <h2 id="booking-summary" className="type-h4 mt-2 text-ink">
                    {title}
                  </h2>
                  <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[13px] font-medium text-stone-600">
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays className="h-3.5 w-3.5 text-stone-500" />
                      {formatDate(booking.startDate)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <UserRound className="h-3.5 w-3.5 text-stone-500" />
                      {travellers}
                    </span>
                    <span className="font-semibold text-ink">
                      {formatINR(booking.amount)}
                    </span>
                  </div>
                </div>
                {offered ? (
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <Link
                      href={`/tours/${booking.tourSlug}`}
                      className="btn btn-outline btn-sm"
                    >
                      View tour
                      <span className="btn-dot">→</span>
                    </Link>
                  </div>
                ) : null}
              </div>
            </section>

            <section
              aria-labelledby="booking-payment"
              className="rounded-[20px] border border-sand-300 bg-paper p-6"
            >
              <h2 id="booking-payment" className="type-h4 text-ink">
                Payment
              </h2>
              <dl className="mt-4 space-y-3">
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-[13px] font-medium text-stone-500">
                    Total amount
                  </dt>
                  <dd className="text-sm font-semibold text-ink">
                    {formatINR(booking.amount)}
                  </dd>
                </div>
                {booking.discountAmount > 0 ? (
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-[13px] font-medium text-stone-500">
                      Discount
                      {booking.discountName
                        ? ` (${booking.discountName}${booking.discountCode ? `, ${booking.discountCode}` : ""})`
                        : ""}
                    </dt>
                    <dd className="text-sm font-semibold text-ink">
                      − {formatINR(booking.discountAmount)}
                    </dd>
                  </div>
                ) : null}
                {booking.addons?.length ? (
                  booking.addons.map((addon) => (
                    <div
                      key={addon.id}
                      className="flex items-center justify-between gap-4"
                    >
                      <dt className="text-[13px] font-medium text-stone-500">
                        {addon.title}
                        {addon.quantity > 1 ? ` × ${addon.quantity}` : ""}
                      </dt>
                      <dd className="text-sm font-semibold text-ink">
                        {addon.total ? formatINR(addon.total) : "Free"}
                      </dd>
                    </div>
                  ))
                ) : null}
                {booking.paidAmount ? (
                  <>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-[13px] font-medium text-stone-500">
                        Paid
                        {booking.paymentPlan
                          ? ` (${planLabel(booking.paymentPlan)})`
                          : ""}
                      </dt>
                      <dd className="text-sm font-semibold text-ink">
                        {formatINR(booking.paidAmount)}
                      </dd>
                    </div>
                    {balance > 0 && booking.status !== "cancelled" ? (
                      <div className="flex items-center justify-between gap-4 border-t border-sand-300 pt-3">
                        <dt className="text-[13px] font-medium text-stone-500">
                          Balance due
                        </dt>
                        <dd className="text-sm font-semibold text-ink">
                          {formatINR(balance)}
                        </dd>
                      </div>
                    ) : null}
                  </>
                ) : null}
              </dl>
            </section>

            <section
              aria-labelledby="lead-traveller"
              className="rounded-[20px] border border-sand-300 bg-paper p-6"
            >
              <h2 id="lead-traveller" className="type-h4 text-ink">
                Lead traveller
              </h2>
              <dl className="mt-4 space-y-3">
                <div className="flex items-center gap-2.5">
                  <UserRound className="h-4 w-4 shrink-0 text-stone-500" />
                  <div>
                    <dt className="text-[11px] font-semibold text-stone-500">
                      Name
                    </dt>
                    <dd className="text-sm font-semibold text-ink">
                      {booking.name}
                    </dd>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 shrink-0 text-stone-500" />
                  <div className="min-w-0">
                    <dt className="text-[11px] font-semibold text-stone-500">
                      Email
                    </dt>
                    <dd className="break-all text-sm font-semibold text-ink">
                      {booking.email}
                    </dd>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <Phone className="h-4 w-4 shrink-0 text-stone-500" />
                  <div>
                    <dt className="text-[11px] font-semibold text-stone-500">
                      WhatsApp no.
                    </dt>
                    <dd className="text-sm font-semibold text-ink">
                      {booking.phone || "Not added"}
                    </dd>
                  </div>
                </div>
              </dl>
            </section>
          </div>

          <aside className="space-y-4">
            <section
              aria-labelledby="trip-details"
              className="rounded-[20px] border border-sand-300 bg-paper p-6"
            >
              <h2 id="trip-details" className="type-h4 text-ink">
                Trip details
              </h2>
              <dl className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2">
                <div>
                  <dt className="text-[12px] font-semibold text-stone-500">
                    {booking.tier ? "Travel date" : "Departure"}
                  </dt>
                  <dd className="mt-0.5 text-sm font-semibold text-ink">
                    {formatDate(booking.startDate)}
                  </dd>
                </div>
                {booking.tier ? (
                  <div>
                    <dt className="text-[12px] font-semibold text-stone-500">
                      Category
                    </dt>
                    <dd className="mt-0.5 text-sm font-semibold text-ink">
                      {formatTier(booking.tier)}
                    </dd>
                  </div>
                ) : null}
                <div>
                  <dt className="text-[12px] font-semibold text-stone-500">
                    Travellers
                  </dt>
                  <dd className="mt-0.5 text-sm font-semibold text-ink">
                    {travellers}
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] font-semibold text-stone-500">
                    Booked on
                  </dt>
                  <dd className="mt-0.5 text-sm font-semibold text-ink">
                    {bookedFormatter.format(new Date(booking.createdAt))}
                  </dd>
                </div>
                {booking.city ? (
                  <div>
                    <dt className="text-[12px] font-semibold text-stone-500">
                      Joining from
                    </dt>
                    <dd className="mt-0.5 text-sm font-semibold text-ink">
                      {booking.city}
                    </dd>
                  </div>
                ) : null}
                {origin ? (
                  <div>
                    <dt className="text-[12px] font-semibold text-stone-500">
                      Travelling from
                    </dt>
                    <dd className="mt-0.5 text-sm font-semibold text-ink">
                      {origin}
                    </dd>
                  </div>
                ) : null}
              </dl>

              {booking.notes ? (
                <div className="mt-5 border-t border-sand-300 pt-5">
                  <p className="flex items-center gap-1.5 text-[12px] font-semibold text-stone-500">
                    <MapPin className="h-3.5 w-3.5" aria-hidden />
                    Special requests
                  </p>
                  <p className="mt-1 whitespace-pre-wrap break-words text-sm font-medium text-stone-600">
                    {booking.notes}
                  </p>
                </div>
              ) : null}
            </section>

            <div className="rounded-[20px] border border-sand-300 bg-paper p-6">
              <p className="type-label text-gold-600">Need a hand?</p>
              <p className="type-small mt-2 text-stone-600">
                Plans changed or have a question about this booking? Talk to a
                real traveller, not a bot.
              </p>
              <Link href="/contact" className="btn btn-ink mt-4 w-full">
                Contact the team
                <span className="btn-dot">→</span>
              </Link>
              <a
                href={whatsappLink(
                  options.whatsappNumber,
                  `Hi Hidden Miles! I have a question about my booking ${bookingRef} (${title}).`,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline mt-2 w-full"
              >
                <WhatsAppIcon className="h-4 w-4" />
                Ask a question on WhatsApp
              </a>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
