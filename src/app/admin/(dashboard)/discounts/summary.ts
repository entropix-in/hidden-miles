import type { AdminDiscount } from "@/lib/types";
import { commaJoin } from "@/lib/text";
import { formatINR } from "@/lib/utils";

const dateFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const formatDate = (value: string) => dateFormat.format(new Date(`${value}T00:00:00Z`));

export function discountState(discount: AdminDiscount, today: string) {
  if (!discount.active) return { label: "Paused", tone: "bg-sand-200 text-(--studio-secondary)" };
  if (discount.endsOn && discount.endsOn < today) return { label: "Expired", tone: "bg-red-50 text-red-700" };
  if (discount.usageLimit && discount.used >= discount.usageLimit) return { label: "Used up", tone: "bg-red-50 text-red-700" };
  if (discount.startsOn && discount.startsOn > today) return { label: "Scheduled", tone: "bg-gold-100 text-gold-700" };
  return { label: "Live", tone: "bg-(--studio-pine-wash) text-(--studio-pine)" };
}

export function discountValueLabel(discount: AdminDiscount) {
  if (discount.kind === "fixed") return `${formatINR(discount.value)} off`;
  return commaJoin([`${discount.value}% off`, discount.maxAmount ? `up to ${formatINR(discount.maxAmount)}` : ""]);
}

export function discountValidity(discount: AdminDiscount) {
  if (!discount.startsOn && !discount.endsOn) return "No end date";
  return `${discount.startsOn ? formatDate(discount.startsOn) : "Now"} – ${discount.endsOn ? formatDate(discount.endsOn) : "no end"}`;
}
