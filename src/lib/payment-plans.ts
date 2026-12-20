/**
 * Per-package payment options. Paying in full is always offered and is the default; a package can
 * also let travellers reserve with a part payment (a deposit), with the balance due before travel.
 * With no deposits configured the checkout skips the choice entirely and takes the full amount.
 */
export type Deposit = {
  /** A share of the booking total, or a fixed rupee amount for each traveller. */
  type: "percent" | "fixed";
  value: number;
  /** Optional checkout title, e.g. "Hold my seats". Defaults to "Reserve with 25%". */
  label?: string;
};

export type PaymentPlans = {
  /** Part payments travellers can reserve with. Empty = full payment only. */
  deposits: Deposit[];
  /** Off for paying in full. Only applied when deposits are offered (it is the reward for not splitting). */
  fullDiscount: number;
  /** Percent of the total, or a fixed rupee amount off the whole booking. Defaults to percent. */
  fullDiscountType?: "percent" | "fixed";
};

export const STANDARD_PAYMENT_PLANS: PaymentPlans = { deposits: [], fullDiscount: 0, fullDiscountType: "percent" };

/** The common setup: reserve with 25% or 50%, or pay in full for 2% off. */
export const DEPOSIT_TEMPLATE: PaymentPlans = {
  deposits: [{ type: "percent", value: 25 }, { type: "percent", value: 50 }],
  fullDiscount: 2,
  fullDiscountType: "percent",
};

export const MAX_DEPOSITS = 4;

const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

/** Stable, readable plan id stored on bookings: "25" for 25%, "f5000" for ₹5,000 per traveller. */
export function depositId(deposit: Deposit) {
  return deposit.type === "fixed" ? `f${deposit.value}` : String(deposit.value);
}

/** "25%" or "₹5,000 per traveller". */
export function depositAmountText(deposit: Pick<Deposit, "type" | "value">) {
  return deposit.type === "fixed" ? `${rupees.format(deposit.value)} per traveller` : `${deposit.value}%`;
}

export function depositTitle(deposit: Deposit) {
  return deposit.label?.trim() || `Reserve with ${depositAmountText(deposit)}`;
}

function normalizeDeposit(raw: unknown): Deposit | null {
  // Packages saved before fixed amounts stored bare percentages: [25, 50].
  const candidate = typeof raw === "number" || typeof raw === "string"
    ? { type: "percent", value: raw }
    : raw && typeof raw === "object" ? raw as Record<string, unknown> : null;
  if (!candidate) return null;
  const type = candidate.type === "fixed" ? "fixed" : "percent";
  const value = Math.round(Number(candidate.value));
  if (!Number.isFinite(value) || value < 1 || (type === "percent" ? value > 99 : value > 10_000_000)) return null;
  const label = typeof candidate.label === "string" ? candidate.label.trim().slice(0, 60) : "";
  return label ? { type, value, label } : { type, value };
}

/** Accepts anything (stored JSON, form input) and returns clean, sorted, de-duplicated plans. */
export function normalizePaymentPlans(raw: unknown): PaymentPlans {
  if (!raw || typeof raw !== "object") return STANDARD_PAYMENT_PLANS;
  const candidate = raw as Record<string, unknown>;
  const deposits: Deposit[] = [];
  for (const item of Array.isArray(candidate.deposits) ? candidate.deposits : []) {
    const deposit = normalizeDeposit(item);
    if (deposit && !deposits.some((existing) => depositId(existing) === depositId(deposit))) deposits.push(deposit);
    if (deposits.length === MAX_DEPOSITS) break;
  }
  // Percentages first, then fixed amounts, each smallest first.
  deposits.sort((a, b) => (a.type === b.type ? a.value - b.value : a.type === "percent" ? -1 : 1));
  const fullDiscountType = candidate.fullDiscountType === "fixed" ? "fixed" : "percent";
  const discount = Number(candidate.fullDiscount);
  const fullDiscount = !deposits.length || !Number.isFinite(discount) ? 0
    : fullDiscountType === "fixed"
      ? Math.min(10_000_000, Math.max(0, Math.round(discount)))
      : Math.min(20, Math.max(0, Math.round(discount * 10) / 10));
  return { deposits, fullDiscount, fullDiscountType };
}

/** Parses the JSON posted by the admin payment options editor. */
export function parsePaymentPlans(raw: string): PaymentPlans {
  if (!raw) return STANDARD_PAYMENT_PLANS;
  try {
    return normalizePaymentPlans(JSON.parse(raw));
  } catch {
    return STANDARD_PAYMENT_PLANS;
  }
}

export function fullPaymentAmount(total: number, plans: PaymentPlans) {
  const off = plans.fullDiscountType === "fixed" ? plans.fullDiscount : (total * plans.fullDiscount) / 100;
  return Math.max(0, Math.round(total - off));
}

/** "2%" or "₹1,000"; empty when there is no discount. */
export function fullDiscountText(plans: PaymentPlans) {
  if (!plans.fullDiscount) return "";
  return plans.fullDiscountType === "fixed" ? rupees.format(plans.fullDiscount) : `${plans.fullDiscount}%`;
}

function depositAmount(deposit: Deposit, total: number, travellers: number) {
  const amount = deposit.type === "fixed" ? deposit.value * Math.max(1, travellers) : (total * deposit.value) / 100;
  return Math.max(0, Math.round(amount));
}

/** Deposits that are actually a part payment for this booking (a fixed amount at or above the total is not). */
function usableDeposits(total: number, travellers: number, plans: PaymentPlans) {
  return plans.deposits.filter((deposit) => depositAmount(deposit, total, travellers) < total);
}

/** "full", or the id of a deposit this booking can use. Anything else falls back to "full". */
export function resolvePlan(raw: unknown, plans: PaymentPlans, total: number, travellers: number): string {
  const match = usableDeposits(total, travellers, plans).find((deposit) => depositId(deposit) === raw);
  return match ? depositId(match) : "full";
}

/** What the traveller pays today for a plan. */
export function payNowFor(total: number, plan: string, plans: PaymentPlans, travellers: number) {
  const deposit = plan === "full" ? undefined : plans.deposits.find((item) => depositId(item) === plan);
  return deposit ? Math.min(total, depositAmount(deposit, total, travellers)) : fullPaymentAmount(total, plans);
}

export type PaymentOption = { id: string; title: string; payNow: number; later: number; discount: string };

/** The choices shown at checkout: each usable deposit, then paying in full. */
export function paymentOptions(total: number, plans: PaymentPlans, travellers: number): PaymentOption[] {
  return [
    ...usableDeposits(total, travellers, plans).map((deposit) => {
      const payNow = depositAmount(deposit, total, travellers);
      return { id: depositId(deposit), title: depositTitle(deposit), payNow, later: total - payNow, discount: "" };
    }),
    { id: "full", title: "Pay in full", payNow: fullPaymentAmount(total, plans), later: 0, discount: fullDiscountText(plans) },
  ];
}

/** Label for a stored booking plan id. */
export function planLabel(plan: string | null | undefined) {
  // Bookings from before plans were stored were always 25% deposits.
  if (!plan) return "25% deposit";
  if (plan === "full") return "Full payment";
  if (plan === "emi") return "EMI";
  const fixed = /^f(\d+)$/.exec(plan);
  if (fixed) return `${depositAmountText({ type: "fixed", value: Number(fixed[1]) })} deposit`;
  return Number.isFinite(Number(plan)) ? `${plan}% deposit` : plan;
}

function joinOr(items: string[]) {
  return items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} or ${items.at(-1)}`;
}

/** "25% or 50%", "₹5,000 per traveller". */
export function depositsText(plans: PaymentPlans) {
  return joinOr(plans.deposits.map(depositAmountText));
}

/** One sentence describing how this tour is paid for, for FAQs. */
export function paymentPlansSentence(plans: PaymentPlans) {
  if (!plans.deposits.length) return "Pay the full tour price when you book.";
  const full = plans.fullDiscount ? `, or pay in full and save ${fullDiscountText(plans)}` : ", or pay in full";
  return `Reserve with ${depositsText(plans)} today and pay the balance 30 days before you travel${full}.`;
}

/** Short line for the booking card's reassurance list. */
export function paymentPlansShort(plans: PaymentPlans) {
  if (!plans.deposits.length) return "Pay in full today";
  if (plans.deposits.some((deposit) => deposit.type === "fixed")) return "Reserve with a part payment or pay in full";
  return `Pay ${joinOr(plans.deposits.map(depositAmountText).concat("in full"))} today`;
}
