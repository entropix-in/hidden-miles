"use client";

import { useId, useState } from "react";
import { Plus, Sparkles, Trash2 } from "lucide-react";
import {
  DEPOSIT_TEMPLATE,
  depositTitle,
  MAX_DEPOSITS,
  type Deposit,
  normalizePaymentPlans,
  STANDARD_PAYMENT_PLANS,
  type PaymentPlans,
} from "@/lib/payment-plans";

/**
 * Pay in full is always offered. Part payments (deposits) are optional; with none, checkout skips the
 * "How much would you like to pay?" step. Values are cleaned again on save (normalizePaymentPlans).
 */
export function AdminTourPayments({ initial }: { initial?: PaymentPlans }) {
  const [deposits, setDeposits] = useState<Deposit[]>(initial?.deposits ?? []);
  const baseId = useId();
  const [fullDiscount, setFullDiscount] = useState(initial?.fullDiscount ?? 0);
  // "none" is UI-only: it saves as a 0 discount.
  const [fullDiscountType, setFullDiscountType] = useState<"none" | "percent" | "fixed">(
    initial?.fullDiscount ? initial.fullDiscountType ?? "percent" : "none",
  );
  const saved = deposits.length
    ? normalizePaymentPlans(fullDiscountType === "none"
      ? { deposits, fullDiscount: 0 }
      : { deposits, fullDiscount, fullDiscountType })
    : STANDARD_PAYMENT_PLANS;

  function addDeposit() {
    if (deposits.length >= MAX_DEPOSITS) return;
    const used = deposits.filter((deposit) => deposit.type === "percent").map((deposit) => deposit.value);
    const value = [25, 50, 10, 30, 40, 75].find((percent) => !used.includes(percent)) ?? 20;
    setDeposits((current) => [...current, { type: "percent", value }]);
  }

  function update(index: number, patch: Partial<Deposit>) {
    setDeposits((current) => current.map((deposit, i) => (i === index ? { ...deposit, ...patch } : deposit)));
  }

  return (
    <section className="admin-form-panel" data-field="paymentPlans">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-medium text-(--studio-text)">Payment options</h2>
          <p className="admin-editor-help mt-1">
            Travellers can always pay in full. Add part payments (a share of the total or a fixed amount per
            traveller) to let them reserve now and pay the balance 30 days before travel. Leave the title empty
            to use the default.
          </p>
        </div>
        {deposits.length ? (
          <button type="button" className="btn-outline" onClick={() => { setDeposits([]); setFullDiscount(0); setFullDiscountType("none"); }}>
            Full payment only
          </button>
        ) : null}
      </div>
      <input type="hidden" name="paymentPlans" value={JSON.stringify(saved)} />

      {deposits.length ? (
        <div className="mt-4 grid gap-4">
          <div>
            <p className="field-label">Part payments</p>
            <ul className="grid gap-3">
              {deposits.map((deposit, index) => {
                const id = `${baseId}-${index}`;
                return (
                  <li key={index} className="grid gap-3 rounded-2xl border border-stone-200 bg-sand-50 p-4 sm:grid-cols-[auto_minmax(0,0.8fr)_minmax(0,1.2fr)_auto] sm:items-end">
                    <div>
                      <span className="field-label" id={`${id}-type`}>Amount</span>
                      <div className="admin-choice" role="radiogroup" aria-labelledby={`${id}-type`}>
                        {([["percent", "%"], ["fixed", "₹ Fixed"]] as const).map(([type, text]) => (
                          <button key={type} type="button" role="radio" aria-checked={deposit.type === type}
                            onClick={() => {
                              if (deposit.type === type) return;
                              // Switching unit keeps a sensible starting value instead of ₹25 or 5000%.
                              update(index, { type, value: type === "fixed" ? 5000 : 25 });
                            }}>{text}</button>
                        ))}
                      </div>
                    </div>
                    <label className="relative block">
                      <span className="field-label">{deposit.type === "fixed" ? "Per traveller (₹)" : "Share of total (%)"}</span>
                      <input type="number" required min="1" max={deposit.type === "fixed" ? 10000000 : 99}
                        step={deposit.type === "fixed" ? 500 : 1} value={deposit.value} className="field h-10"
                        onChange={(event) => update(index, { value: Math.round(Number(event.target.value) || 0) })} />
                    </label>
                    <label className="block">
                      <span className="field-label">Checkout title</span>
                      <input value={deposit.label ?? ""} maxLength={60} className="field h-10"
                        placeholder={depositTitle({ ...deposit, label: "" })}
                        onChange={(event) => update(index, { label: event.target.value })} />
                    </label>
                    <button type="button" className="btn-outline admin-icon-button admin-button-danger"
                      aria-label={`Remove ${depositTitle(deposit)}`}
                      onClick={() => setDeposits((current) => current.filter((_, i) => i !== index))}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
            <button type="button" onClick={addDeposit} disabled={deposits.length >= MAX_DEPOSITS} className="btn-outline mt-2">
              <Plus className="h-3.5 w-3.5" /> Add part payment
            </button>
          </div>

          <div className="grid max-w-md gap-3 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-end">
            <div>
              <span className="field-label" id={`${baseId}-discount-type`}>Discount for paying in full</span>
              <div className="admin-choice" role="radiogroup" aria-labelledby={`${baseId}-discount-type`}>
                {([["none", "No discount"], ["percent", "%"], ["fixed", "₹ Fixed"]] as const).map(([type, text]) => (
                  <button key={type} type="button" role="radio" aria-checked={fullDiscountType === type}
                    onClick={() => {
                      if (fullDiscountType === type) return;
                      setFullDiscountType(type);
                      // Switching unit keeps a sensible starting value instead of ₹2 or 1000%.
                      setFullDiscount(type === "fixed" ? 1000 : type === "percent" ? 2 : 0);
                    }}>{text}</button>
                ))}
              </div>
            </div>
            {fullDiscountType === "none" ? null : (
            <label className="block">
              <span className="field-label">{fullDiscountType === "fixed" ? "Off the booking (₹)" : "Off the total (%)"}</span>
              <input type="number" min="0" max={fullDiscountType === "fixed" ? 10000000 : 20}
                step={fullDiscountType === "fixed" ? 100 : 0.5} value={fullDiscount} className="field h-10"
                onChange={(event) => setFullDiscount(Math.max(0, Number(event.target.value) || 0))} />
            </label>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-stone-300 px-4 py-3">
          <p className="admin-editor-help">Full payment only. Checkout skips the payment choice.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-outline" onClick={addDeposit}>
              <Plus className="h-3.5 w-3.5" /> Add part payment
            </button>
            <button type="button" className="btn-outline"
              onClick={() => { setDeposits(DEPOSIT_TEMPLATE.deposits.map((deposit) => ({ ...deposit }))); setFullDiscount(DEPOSIT_TEMPLATE.fullDiscount); setFullDiscountType("percent"); }}>
              <Sparkles className="h-3.5 w-3.5" /> Use 25% / 50% template
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
