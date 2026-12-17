export type RazorpaySuccessResponse = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayFailureResponse = {
  error?: { description?: string };
};

type RazorpayInstance = {
  open: () => void;
  on: (event: "payment.failed", handler: (response: RazorpayFailureResponse) => void) => void;
};

type RazorpayConstructor = new (options: Record<string, unknown>) => RazorpayInstance;

let scriptPromise: Promise<void> | null = null;

function loadRazorpayCheckout() {
  if (typeof window === "undefined") return Promise.reject(new Error("Payment is only available in the browser."));
  const existing = (window as Window & { Razorpay?: RazorpayConstructor }).Razorpay;
  if (existing) return Promise.resolve();
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptPromise = null;
      script.remove();
      reject(new Error("Could not load Razorpay Checkout. Check your connection and try again."));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

export async function openRazorpayCheckout({
  keyId,
  orderId,
  amount,
  currency,
  name,
  description,
  prefill,
  notes,
}: {
  keyId: string;
  orderId: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  prefill: { name: string; email: string; contact: string };
  notes?: Record<string, string>;
}) {
  await loadRazorpayCheckout();
  const Razorpay = (window as Window & { Razorpay?: RazorpayConstructor }).Razorpay;
  if (!Razorpay) throw new Error("Razorpay Checkout is unavailable right now.");

  return new Promise<RazorpaySuccessResponse>((resolve, reject) => {
    let settled = false;
    const instance = new Razorpay({
      key: keyId,
      amount,
      currency,
      name,
      description,
      order_id: orderId,
      prefill,
      notes,
      theme: { color: "#0b2735" },
      // Hidden Miles offers 25%, 50% or full payment only, so EMI and pay-later are switched off.
      method: { emi: false, cardless_emi: false, paylater: false },
      config: { display: { hide: [{ method: "emi" }, { method: "cardless_emi" }, { method: "paylater" }] } },
      modal: {
        confirm_close: true,
        ondismiss: () => {
          if (settled) return;
          settled = true;
          reject(new Error("Payment was cancelled. You can try again when you're ready."));
        },
      },
      handler: (response: RazorpaySuccessResponse) => {
        if (settled) return;
        settled = true;
        resolve(response);
      },
    });
    instance.on("payment.failed", (response) => {
      if (settled) return;
      settled = true;
      reject(new Error(response.error?.description || "Payment failed. Please try again."));
    });
    instance.open();
  });
}
