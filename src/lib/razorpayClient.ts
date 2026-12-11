export interface RazorpaySuccessResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export interface StartRazorpayCheckoutOptions {
  amountInRupees: number;
  description: string;
  receipt?: string;
  notes?: Record<string, string>;
  prefill?: {
    name?: string;
    contact?: string;
    email?: string;
  };
  onSuccess: (response: RazorpaySuccessResponse) => void | Promise<void>;
  onFallback: () => void | Promise<void>;
  onDismiss?: () => void;
  onError?: (message: string) => void;
}

interface RazorpayCheckoutInstance {
  open: () => void;
  on?: (event: string, cb: (payload: { error?: { description?: string } }) => void) => void;
}

type RazorpayConstructor = new (options: Record<string, unknown>) => RazorpayCheckoutInstance;

interface WindowWithRazorpay extends Window {
  Razorpay?: RazorpayConstructor;
}

const RAZORPAY_SCRIPT_URL = "https://checkout.razorpay.com/v1/checkout.js";

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  const win = window as WindowWithRazorpay;
  if (win.Razorpay) return Promise.resolve(true);

  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${RAZORPAY_SCRIPT_URL}"]`
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(Boolean(win.Razorpay)), {
        once: true,
      });
      existing.addEventListener("error", () => resolve(false), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = RAZORPAY_SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve(Boolean(win.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export async function startRazorpayCheckout({
  amountInRupees,
  description,
  receipt,
  notes,
  prefill,
  onSuccess,
  onFallback,
  onDismiss,
  onError,
}: StartRazorpayCheckoutOptions): Promise<void> {
  try {
    const orderRes = await fetch("/api/razorpay", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amountInRupees, receipt, notes }),
    });

    const orderData = (await orderRes.json()) as {
      orderId?: string;
      amount?: number;
      currency?: string;
      keyId?: string;
      error?: string;
    };

    if (
      orderRes.status === 500 &&
      orderData.error === "Razorpay keys not configured"
    ) {
      await onFallback();
      return;
    }

    if (!orderRes.ok || !orderData.orderId || !orderData.keyId) {
      onError?.(orderData.error || "Unable to initiate Razorpay checkout.");
      return;
    }

    const loaded = await loadRazorpayScript();
    const RazorpayCtor = (window as WindowWithRazorpay).Razorpay;
    if (!loaded || !RazorpayCtor) {
      onError?.("Unable to load Razorpay Checkout script.");
      return;
    }

    const rzp = new RazorpayCtor({
      key: orderData.keyId,
      amount: orderData.amount,
      currency: orderData.currency || "INR",
      name: "Seva Bot — GreenTech Innovations",
      description,
      order_id: orderData.orderId,
      prefill,
      notes,
      theme: { color: "#1B4332" },
      modal: {
        ondismiss: () => {
          onDismiss?.();
        },
      },
      handler: async (paymentResponse: RazorpaySuccessResponse) => {
        try {
          const verifyRes = await fetch("/api/razorpay", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(paymentResponse),
          });
          const verifyData = (await verifyRes.json()) as {
            verified?: boolean;
          };
          if (!verifyRes.ok || !verifyData.verified) {
            onError?.("Payment signature verification failed.");
            return;
          }
          await onSuccess(paymentResponse);
        } catch {
          onError?.("Unable to verify payment signature.");
        }
      },
    });

    rzp.on?.("payment.failed", (evt) => {
      onError?.(evt?.error?.description || "Payment failed. Please try again.");
    });

    rzp.open();
  } catch {
    onError?.("Network error while starting Razorpay checkout.");
  }
}
