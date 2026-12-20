import "server-only";
import {
  loadAdminBookings,
  loadAdminDepartures,
  loadAdminEnquiries,
  loadAdminPayments,
  loadAdminTours,
} from "@/lib/content";
import { formatINR } from "@/lib/utils";

export const reportRangeOptions = [
  { value: "30d", label: "30 days", days: 30 },
  { value: "90d", label: "90 days", days: 90 },
  { value: "12m", label: "12 months", days: 365 },
  { value: "all", label: "All time", days: 0 },
] as const;

export type ReportRangeValue = (typeof reportRangeOptions)[number]["value"];

export const reportDirectory = [
  { id: "sales-report", summary: "Monthly confirmed bookings, travellers and revenue.", name: "Sales Report" },
  { id: "payments-report", summary: "Razorpay collections by method and status, net of refunds.", name: "Payments Report" },
  { id: "packages-report", summary: "Tours ranked by confirmed revenue and bookings.", name: "Package Performance Report" },
  { id: "destinations-report", summary: "Confirmed sales grouped by destination.", name: "Destination Performance Report" },
  { id: "enquiries-report", summary: "Enquiry volume, sources and pipeline status.", name: "Enquiry Report" },
  { id: "discounts-report", summary: "Savings given through discount codes and offers.", name: "Discount Usage Report" },
  { id: "origins-report", summary: "Where guests are travelling from.", name: "Traveller Origin Report" },
  { id: "departures-report", summary: "Upcoming departures with capacity and seats remaining.", name: "Departure Occupancy Report" },
] as const;

export type ReportId = (typeof reportDirectory)[number]["id"];

export type ReportColumn = {
  label: string;
  align?: "right";
};

export type ReportTable = {
  key: string;
  title?: string;
  columns: ReportColumn[];
  rows: string[][];
};

export type ReportSection = {
  id: ReportId;
  number: number;
  name: string;
  detail: string;
  tables: ReportTable[];
};

export type ReportsBundle = {
  configured: boolean;
  error?: string;
  range: { value: ReportRangeValue; label: string; days: number };
  generatedAt: number;
  stats: {
    confirmedRevenue: number;
    confirmedCount: number;
    cancelledCount: number;
    collectedPaise: number;
    refundedPaise: number;
    successfulPayments: number;
    confirmedTravellers: number;
    pendingCount: number;
    pendingValue: number;
    averageBooking: number;
  };
  /** Equal-width buckets across the selected period, oldest first. */
  trends: {
    labels: string[];
    revenue: number[];
    collected: number[];
    average: number[];
    travellers: number[];
  };
  sections: ReportSection[];
};

const monthLabel = new Intl.DateTimeFormat("en-IN", { month: "short", year: "2-digit", timeZone: "UTC" });
const dateLabel = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

const paymentStatusLabels: Record<string, string> = {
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

const methodLabels: Record<string, string> = {
  upi: "UPI",
  card: "Cards",
  netbanking: "Net banking",
  wallet: "Wallets",
  emi: "EMI",
  paylater: "Pay later",
};

const enquiryStatusLabels: Record<string, string> = {
  new: "New",
  contacted: "Contacted",
  closed: "Closed",
};

const col = (label: string, align?: "right"): ReportColumn => (align === "right" ? { label, align: "right" } : { label });

export function normalizeReportRange(value?: string | string[]) {
  const raw = typeof value === "string" ? value : "";
  return reportRangeOptions.find((option) => option.value === raw)
    ?? reportRangeOptions.find((option) => option.value === "12m")!;
}

export function findReport(id?: string | string[]) {
  const raw = typeof id === "string" ? id : "";
  return reportDirectory.find((report) => report.id === raw);
}

export async function loadReportBundle(rangeParam?: string | string[]): Promise<ReportsBundle> {
  const activeRange = normalizeReportRange(rangeParam);
  const [bookingsResult, paymentsResult, enquiriesResult, departuresResult, toursResult] = await Promise.all([
    loadAdminBookings(),
    loadAdminPayments(),
    loadAdminEnquiries(),
    loadAdminDepartures(),
    loadAdminTours(),
  ]);

  const status = bookingsResult.status;
  const range = { value: activeRange.value as ReportRangeValue, label: activeRange.label, days: activeRange.days };
  const emptyStats = {
    confirmedRevenue: 0,
    confirmedCount: 0,
    cancelledCount: 0,
    collectedPaise: 0,
    refundedPaise: 0,
    successfulPayments: 0,
    confirmedTravellers: 0,
    pendingCount: 0,
    pendingValue: 0,
    averageBooking: 0,
  };
  if (!status.configured) {
    return { configured: false, error: status.error, range, generatedAt: new Date().getTime(), stats: emptyStats, trends: { labels: [], revenue: [], collected: [], average: [], travellers: [] }, sections: [] };
  }

  const now = new Date();
  const cutoff = range.days ? now.getTime() - range.days * 86400000 : 0;
  const inRange = (timestamp: number) => !cutoff || timestamp >= cutoff;

  const periodBookings = bookingsResult.data.filter((booking) => inRange(booking.createdAt));
  const activeBookings = periodBookings.filter((booking) => booking.status !== "cancelled");
  const confirmed = periodBookings.filter((booking) => booking.status === "confirmed");
  const pending = periodBookings.filter((booking) => booking.status === "pending");
  const cancelled = periodBookings.filter((booking) => booking.status === "cancelled");

  const periodPayments = paymentsResult.data.filter((payment) => inRange(payment.createdAt));
  const successfulPayments = periodPayments.filter((payment) =>
    ["captured", "paid", "partially_refunded", "refunded"].includes(payment.status));
  const collectedPaise = successfulPayments.reduce(
    (sum, payment) => sum + Math.max(0, payment.amount - payment.refundedAmount),
    0,
  );
  const refundedPaise = successfulPayments.reduce((sum, payment) => sum + payment.refundedAmount, 0);

  const confirmedRevenue = confirmed.reduce((sum, booking) => sum + (booking.amount ?? 0), 0);
  const confirmedTravellers = confirmed.reduce((sum, booking) => sum + booking.travellers, 0);
  const pendingValue = pending.reduce((sum, booking) => sum + (booking.amount ?? 0), 0);
  const averageBooking = confirmed.length ? Math.round(confirmedRevenue / confirmed.length) : 0;

  const trendBuckets = range.value === "30d" ? 15 : 12;
  const earliest = Math.min(
    now.getTime() - 30 * 86400000,
    ...periodBookings.map((booking) => booking.createdAt),
    ...periodPayments.map((payment) => payment.createdAt),
  );
  const trendStart = cutoff || earliest;
  const trendStep = Math.max(1, (now.getTime() - trendStart) / trendBuckets);
  const trendIndex = (timestamp: number) =>
    Math.min(trendBuckets - 1, Math.max(0, Math.floor((timestamp - trendStart) / trendStep)));
  const trendRevenue = new Array<number>(trendBuckets).fill(0);
  const trendBookings = new Array<number>(trendBuckets).fill(0);
  const trendCollected = new Array<number>(trendBuckets).fill(0);
  const trendTravellers = new Array<number>(trendBuckets).fill(0);
  for (const booking of confirmed) {
    const index = trendIndex(booking.createdAt);
    trendRevenue[index] += booking.amount ?? 0;
    trendBookings[index] += 1;
    trendTravellers[index] += booking.travellers;
  }
  for (const payment of successfulPayments) {
    trendCollected[trendIndex(payment.createdAt)] += Math.max(0, payment.amount - payment.refundedAmount) / 100;
  }
  const trends = {
    labels: Array.from({ length: trendBuckets }, (_, index) =>
      dateLabel.format(new Date(trendStart + index * trendStep))),
    revenue: trendRevenue,
    collected: trendCollected.map(Math.round),
    // Running average so empty buckets hold the line instead of dropping to zero.
    average: trendRevenue.map((_, index) => {
      const revenue = trendRevenue.slice(0, index + 1).reduce((sum, value) => sum + value, 0);
      const bookings = trendBookings.slice(0, index + 1).reduce((sum, value) => sum + value, 0);
      return bookings ? Math.round(revenue / bookings) : 0;
    }),
    travellers: trendTravellers,
  };

  const periodEnquiries = enquiriesResult.data.filter((enquiry) => inRange(enquiry.createdAt));
  const enquiryCounts = { new: 0, contacted: 0, closed: 0 };
  for (const enquiry of periodEnquiries) enquiryCounts[enquiry.status ?? "new"]++;

  const tourMeta = new Map(toursResult.data.map((tour) => [tour.slug, tour]));

  // 1. Sales Report
  const monthCount = range.value === "30d" ? 2 : range.value === "90d" ? 4 : 12;
  const thisMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const monthly = Array.from({ length: monthCount }, (_, index) => {
    const date = new Date(Date.UTC(thisMonth.getUTCFullYear(), thisMonth.getUTCMonth() - (monthCount - 1 - index), 1));
    const key = date.toISOString().slice(0, 7);
    return { key, label: monthLabel.format(date), revenue: 0, bookings: 0 };
  });
  const monthlyByKey = new Map(monthly.map((item) => [item.key, item]));
  for (const booking of confirmed) {
    const key = new Date(booking.createdAt).toISOString().slice(0, 7);
    const bucket = monthlyByKey.get(key);
    if (!bucket) continue;
    bucket.revenue += booking.amount ?? 0;
    bucket.bookings += 1;
  }
  const monthlyRevenueTotal = Math.max(1, monthly.reduce((sum, item) => sum + item.revenue, 0));

  const salesRows = monthly.map((item) => [
    item.label,
    String(item.bookings),
    formatINR(item.revenue),
    item.bookings ? formatINR(Math.round(item.revenue / item.bookings)) : "—",
    `${item.revenue ? Math.round((item.revenue / monthlyRevenueTotal) * 100) : 0}%`,
  ]);

  // 2. Payments Report
  const methodStats = new Map<string, { count: number; amount: number }>();
  for (const payment of successfulPayments) {
    const key = payment.method || "unknown";
    const current = methodStats.get(key) ?? { count: 0, amount: 0 };
    current.count += 1;
    current.amount += Math.max(0, payment.amount - payment.refundedAmount);
    methodStats.set(key, current);
  }
  const methods = [...methodStats.entries()].sort((a, b) => b[1].amount - a[1].amount);
  const totalMethodAmount = Math.max(1, methods.reduce((sum, [, stat]) => sum + stat.amount, 0));
  const methodRows = methods.map(([method, stat]) => [
    methodLabels[method] ?? method,
    String(stat.count),
    formatINR(Math.round(stat.amount / 100)),
    `${Math.round((stat.amount / totalMethodAmount) * 100)}%`,
  ]);

  const paymentStatusStats = new Map<string, { count: number; amount: number }>();
  for (const payment of periodPayments) {
    const current = paymentStatusStats.get(payment.status) ?? { count: 0, amount: 0 };
    current.count += 1;
    current.amount += payment.amount;
    paymentStatusStats.set(payment.status, current);
  }
  const statusRows = [...paymentStatusStats.entries()]
    .sort((a, b) => b[1].count - a[1].count)
    .map(([value, stat]) => [
      paymentStatusLabels[value] ?? value,
      String(stat.count),
      formatINR(Math.round(stat.amount / 100)),
    ]);

  // 3. Packages Report
  const packageStats = new Map<string, { label: string; revenue: number; bookings: number; travellers: number }>();
  for (const booking of confirmed) {
    const meta = tourMeta.get(booking.tourSlug);
    const current = packageStats.get(booking.tourSlug)
      ?? { label: booking.tourTitle || meta?.title || booking.tourSlug, revenue: 0, bookings: 0, travellers: 0 };
    current.revenue += booking.amount ?? 0;
    current.bookings += 1;
    current.travellers += booking.travellers;
    packageStats.set(booking.tourSlug, current);
  }
  const packageRows = [...packageStats.values()]
    .sort((a, b) => b.revenue - a.revenue)
    .map((item, index) => [
      String(index + 1),
      item.label,
      String(item.bookings),
      String(item.travellers),
      formatINR(item.revenue),
      formatINR(Math.round(item.revenue / item.bookings)),
    ]);

  // 4. Destinations Report
  const destinationStats = new Map<string, { label: string; revenue: number; bookings: number; travellers: number }>();
  for (const booking of confirmed) {
    const label = tourMeta.get(booking.tourSlug)?.destinationName || "Other";
    const current = destinationStats.get(label) ?? { label, revenue: 0, bookings: 0, travellers: 0 };
    current.revenue += booking.amount ?? 0;
    current.bookings += 1;
    current.travellers += booking.travellers;
    destinationStats.set(label, current);
  }
  const destinationRows = [...destinationStats.values()]
    .sort((a, b) => b.revenue - a.revenue)
    .map((item, index) => [
      String(index + 1),
      item.label,
      String(item.bookings),
      String(item.travellers),
      formatINR(item.revenue),
      confirmedRevenue ? `${Math.round((item.revenue / confirmedRevenue) * 100)}%` : "0%",
    ]);

  // 5. Enquiry Report
  const enquiryRows = periodEnquiries.length
    ? (["new", "contacted", "closed"] as const).map((value) => [
        enquiryStatusLabels[value],
        String(enquiryCounts[value]),
        `${Math.round((enquiryCounts[value] / periodEnquiries.length) * 100)}%`,
      ])
    : [];

  // 6. Discounts Report
  const discountStats = new Map<string, { label: string; code?: string; bookings: number; discount: number; revenue: number }>();
  for (const booking of activeBookings) {
    if (!booking.discountAmount) continue;
    const code = booking.discountCode;
    const key = code || booking.discountName || "Automatic offer";
    const current = discountStats.get(key) ?? {
      label: booking.discountName || code || "Discount",
      code,
      bookings: 0,
      discount: 0,
      revenue: 0,
    };
    current.bookings += 1;
    current.discount += booking.discountAmount;
    current.revenue += booking.amount ?? 0;
    discountStats.set(key, current);
  }
  const discountRows = [...discountStats.values()]
    .sort((a, b) => b.discount - a.discount)
    .map((item) => [
      item.label,
      item.code || "Automatic",
      String(item.bookings),
      `– ${formatINR(item.discount)}`,
      formatINR(item.revenue),
    ]);

  // 7. Traveller Origin Report
  const originStats = new Map<string, { label: string; bookings: number; travellers: number }>();
  for (const booking of activeBookings) {
    const label = booking.originState?.trim() || "Not provided";
    const current = originStats.get(label) ?? { label, bookings: 0, travellers: 0 };
    current.bookings += 1;
    current.travellers += booking.travellers;
    originStats.set(label, current);
  }
  const originList = [...originStats.values()].sort((a, b) => b.travellers - a.travellers);
  const originTravellersTotal = Math.max(1, originList.reduce((sum, item) => sum + item.travellers, 0));
  const originRows = originList.map((item) => [
    item.label,
    String(item.bookings),
    String(item.travellers),
    `${Math.round((item.travellers / originTravellersTotal) * 100)}%`,
  ]);

  // 8. Departure Occupancy Report
  const today = new Date().toISOString().slice(0, 10);
  const departureRows = departuresResult.data
    .filter((departure) => departure.startDate >= today)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .map((departure) => {
      const tour = tourMeta.get(departure.tourSlug);
      const booked = Math.max(0, departure.capacity - departure.seatsLeft);
      const percent = departure.capacity ? Math.round((booked / departure.capacity) * 100) : 0;
      return [
        dateLabel.format(new Date(`${departure.startDate}T00:00:00Z`)),
        tour?.title || departure.tourSlug,
        String(departure.capacity),
        String(booked),
        String(departure.seatsLeft),
        `${percent}%`,
      ];
    });

  const sections: ReportSection[] = [
    {
      id: "sales-report",
      number: 1,
      name: "Sales Report",
      detail: `Monthly confirmed bookings and revenue, ${range.label.toLowerCase()}`,
      tables: [{
        key: "sales-report",
        columns: [
          col("Month"),
          col("Confirmed bookings", "right"),
          col("Confirmed revenue", "right"),
          col("Average booking value", "right"),
          col("Share of period revenue", "right"),
        ],
        rows: salesRows,
      }],
    },
    {
      id: "payments-report",
      number: 2,
      name: "Payments Report",
      detail: `Razorpay collections, methods and statuses, ${range.label.toLowerCase()}`,
      tables: [
        {
          key: "payments-report-methods",
          title: "Collected by payment method",
          columns: [
            col("Payment method"),
            col("Transactions", "right"),
            col("Net collected", "right"),
            col("Share", "right"),
          ],
          rows: methodRows,
        },
        {
          key: "payments-report-status",
          title: "Transactions by status",
          columns: [
            col("Status"),
            col("Transactions", "right"),
            col("Transaction value", "right"),
          ],
          rows: statusRows,
        },
      ],
    },
    {
      id: "packages-report",
      number: 3,
      name: "Package Performance Report",
      detail: `Packages ranked by confirmed revenue, ${range.label.toLowerCase()}`,
      tables: [{
        key: "packages-report",
        columns: [
          col("Rank"),
          col("Package name"),
          col("Confirmed bookings", "right"),
          col("Travellers", "right"),
          col("Revenue", "right"),
          col("Average booking value", "right"),
        ],
        rows: packageRows,
      }],
    },
    {
      id: "destinations-report",
      number: 4,
      name: "Destination Performance Report",
      detail: `Confirmed sales grouped by destination, ${range.label.toLowerCase()}`,
      tables: [{
        key: "destinations-report",
        columns: [
          col("Rank"),
          col("Destination"),
          col("Confirmed bookings", "right"),
          col("Travellers", "right"),
          col("Revenue", "right"),
          col("Share of revenue", "right"),
        ],
        rows: destinationRows,
      }],
    },
    {
      id: "enquiries-report",
      number: 5,
      name: "Enquiry Report",
      detail: `Enquiry pipeline, ${periodEnquiries.length} total, ${range.label.toLowerCase()}`,
      tables: [{
        key: "enquiries-report",
        columns: [
          col("Enquiry status"),
          col("Enquiries", "right"),
          col("Share of enquiries", "right"),
        ],
        rows: enquiryRows,
      }],
    },
    {
      id: "discounts-report",
      number: 6,
      name: "Discount Usage Report",
      detail: `Savings given by discount code or offer, ${range.label.toLowerCase()}`,
      tables: [{
        key: "discounts-report",
        columns: [
          col("Discount name"),
          col("Code"),
          col("Bookings used", "right"),
          col("Discount given", "right"),
          col("Booking revenue", "right"),
        ],
        rows: discountRows,
      }],
    },
    {
      id: "origins-report",
      number: 7,
      name: "Traveller Origin Report",
      detail: `Where guests are travelling from, ${range.label.toLowerCase()}`,
      tables: [{
        key: "origins-report",
        columns: [
          col("Origin state"),
          col("Bookings", "right"),
          col("Travellers", "right"),
          col("Share of travellers", "right"),
        ],
        rows: originRows,
      }],
    },
    {
      id: "departures-report",
      number: 8,
      name: "Departure Occupancy Report",
      detail: "Upcoming departures — capacity, seats booked and seats remaining",
      tables: [{
        key: "departures-report",
        columns: [
          col("Departure date"),
          col("Package name"),
          col("Capacity", "right"),
          col("Booked seats", "right"),
          col("Seats left", "right"),
          col("Occupancy", "right"),
        ],
        rows: departureRows,
      }],
    },
  ];

  return {
    configured: true,
    error: status.error,
    range,
    generatedAt: now.getTime(),
    stats: {
      confirmedRevenue,
      confirmedCount: confirmed.length,
      cancelledCount: cancelled.length,
      collectedPaise,
      refundedPaise,
      successfulPayments: successfulPayments.length,
      confirmedTravellers,
      pendingCount: pending.length,
      pendingValue,
      averageBooking,
    },
    trends,
    sections,
  };
}
