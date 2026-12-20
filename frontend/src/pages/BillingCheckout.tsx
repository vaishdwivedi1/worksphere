import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, CreditCard, Loader2, ShieldCheck } from "lucide-react";
import { api } from "../services/api";
import APIPATHS from "../utils/APIPATHS";

declare global {
  interface Window {
    Razorpay?: new (options: any) => {
      open: () => void;
      on: (event: string, callback: (response: any) => void) => void;
    };
  }
}

const API_BASE_URL = (
  import.meta as ImportMeta & {
    env: { VITE_API_URL: string };
  }
).env.VITE_API_URL;

const PAYMENT_BASE_URL = `${API_BASE_URL}/worksphere/api/v1/payments`;

let razorpayScriptPromise: Promise<boolean> | null = null;

const loadRazorpayScript = (): Promise<boolean> => {
  if (window.Razorpay) return Promise.resolve(true);

  if (razorpayScriptPromise) return razorpayScriptPromise;

  razorpayScriptPromise = new Promise((resolve) => {
    const existingScript = document.querySelector(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
    ) as HTMLScriptElement | null;

    const script = existingScript || document.createElement("script");

    const cleanup = () => {
      script.removeEventListener("load", onLoad);
      script.removeEventListener("error", onError);
      razorpayScriptPromise = null;
    };

    const onLoad = () => {
      cleanup();
      resolve(Boolean(window.Razorpay));
    };

    const onError = () => {
      cleanup();
      resolve(false);
    };

    script.addEventListener("load", onLoad, { once: true });
    script.addEventListener("error", onError, { once: true });

    if (!existingScript) {
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      document.body.appendChild(script);
    }
  });

  return razorpayScriptPromise;
};

const BillingCheckout = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const [provider, setProvider] = useState<"razorpay" | "stripe">("razorpay");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [subscription, setSubscription] = useState<any>(null);
  const [currentPlan, setCurrentPlan] = useState("FREE");

  const plan = String(
    localStorage.getItem("pendingPlan") || "PRO",
  ).toUpperCase();

  const paymentResult = params.get("payment");

  const refreshStatus = async () => {
    try {
      const response = await api.get(APIPATHS.getSubscriptionStatus);

      setSubscription(response.data?.subscription || null);
      setCurrentPlan(response.data?.currentPlan || "FREE");
    } catch (e: any) {
      setError(
        e.response?.data?.message ||
          e.message ||
          "Unable to load subscription status.",
      );
    }
  };

  useEffect(() => {
    refreshStatus();
  }, []);

  // --------------------------------------------------
  // VERIFY RAZORPAY PAYMENT
  // --------------------------------------------------

  const verifyRazorpayPayment = async (paymentResponse: any) => {
    try {
      setLoading(true);
      setError("");

      const paymentId = paymentResponse?.razorpay_payment_id;
      const subscriptionId = paymentResponse?.razorpay_subscription_id;
      const signature = paymentResponse?.razorpay_signature;

      if (!paymentId || !subscriptionId || !signature) {
        throw new Error(
          "Razorpay returned incomplete payment verification details.",
        );
      }

      if (!/^[a-fA-F0-9]{64}$/.test(signature)) {
        throw new Error("Invalid payment signature received from Razorpay.");
      }

      const token = localStorage.getItem("authToken");

      if (!token) {
        throw new Error("Session expired. Please login again.");
      }

      const response = await fetch(`${PAYMENT_BASE_URL}/razorpay/verify`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          razorpay_payment_id: paymentId,
          razorpay_subscription_id: subscriptionId,
          razorpay_signature: signature,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success || !result.data?.verified) {
        throw new Error(result.message || "Payment verification failed.");
      }

      if (result.data.activated) {
        const userData = localStorage.getItem("user");

        if (userData) {
          try {
            const parsedUser = JSON.parse(userData);
            parsedUser.plan = result.data.plan;

            localStorage.setItem("user", JSON.stringify(parsedUser));
          } catch (e) {
            console.error("Unable to update local user:", e);
          }
        }

        localStorage.removeItem("pendingPlan");

        await refreshStatus();

        navigate("/billing?payment=success", {
          replace: true,
        });
      } else {
        await refreshStatus();

        navigate("/billing?payment=pending", {
          replace: true,
        });
      }
    } catch (e: any) {
      console.error("Razorpay verification failed:", e);

      setError(
        e.message ||
          "Payment verification is pending. Please refresh your subscription status.",
      );

      await refreshStatus();
    } finally {
      setLoading(false);
    }
  };

  // --------------------------------------------------
  // OPEN RAZORPAY CHECKOUT
  // --------------------------------------------------

  const openRazorpayCheckout = async (data: {
    subscriptionId: string;
    keyId: string;
  }) => {
    const loaded = await loadRazorpayScript();

    if (!loaded || !window.Razorpay) {
      throw new Error("Unable to load Razorpay Checkout.");
    }

    const options = {
      key: data.keyId,
      subscription_id: data.subscriptionId,
      name: "WorkSphere",
      description: `WorkSphere ${plan} Subscription`,

      handler: async (response: any) => {
        console.log("[RAZORPAY CHECKOUT DIAGNOSTICS]", {
          checkoutKeyId: data.keyId,
          checkoutSubscriptionId: data.subscriptionId,
          callbackPaymentId: response.razorpay_payment_id,
          callbackSubscriptionId: response.razorpay_subscription_id,
          callbackHasSignature: Boolean(response.razorpay_signature),
          callbackSignatureLength: response.razorpay_signature?.length,
          subscriptionMatches:
            data.subscriptionId === response.razorpay_subscription_id,
        });

        await verifyRazorpayPayment(response);
      },

      modal: {
        ondismiss: () => {
          setLoading(false);
        },
      },

      theme: {
        color: "#2563EB",
      },
    };

    const razorpay = new window.Razorpay(options);

    razorpay.on("payment.failed", (response: any) => {
      console.error("Razorpay payment failed:", {
        code: response.error?.code,
        description: response.error?.description,
      });

      setError(
        response.error?.description || "Payment failed. Please try again.",
      );

      setLoading(false);
    });

    razorpay.open();
  };

  // --------------------------------------------------
  // CREATE CHECKOUT
  // --------------------------------------------------

  const startCheckout = async () => {
    if (loading) return;

    setLoading(true);
    setError("");

    try {
      const response = await api.post(APIPATHS.createPaymentCheckout, {
        provider,
        plan,
      });

      const result = response.data?.data || response.data;

      if (provider === "razorpay") {
        const subscriptionId = result?.subscriptionId;
        const keyId = result?.keyId;

        if (!subscriptionId || !keyId) {
          throw new Error("Razorpay subscription ID or Key ID is missing.");
        }

        await openRazorpayCheckout({
          subscriptionId,
          keyId,
        });

        return;
      }

      const checkoutUrl = result?.checkoutUrl;

      if (!checkoutUrl) {
        throw new Error("Stripe checkout URL is missing.");
      }

      window.location.assign(checkoutUrl);
    } catch (e: any) {
      console.error("Checkout error:", e);

      setError(
        e.response?.data?.message ||
          e.message ||
          "Unable to start payment checkout.",
      );

      setLoading(false);
    }
  };

  // --------------------------------------------------
  // UI
  // --------------------------------------------------

  const amount =
    provider === "stripe"
      ? plan === "PREMIUM"
        ? "$79"
        : "$29"
      : plan === "PREMIUM"
        ? "₹4,999"
        : "₹1,999";

  const trialMessage =
    provider === "stripe"
      ? "14-day free trial, then monthly billing. Cancel anytime."
      : "Monthly subscription billed through Razorpay.";

  return (
    <main className="min-h-screen bg-bg-primary px-4 py-12">
      <div className="mx-auto max-w-2xl">
        <button
          onClick={() => navigate("/")}
          className="mb-8 inline-flex items-center gap-2 text-sm text-text-secondary"
        >
          <ArrowLeft size={16} />
          Back to home
        </button>

        <section className="rounded-2xl border border-border-primary bg-bg-card p-6 shadow-card md:p-8">
          <div className="mb-6 flex items-center gap-3">
            <div className="rounded-xl bg-chip-bg p-3">
              <CreditCard size={22} />
            </div>

            <div>
              <h1 className="text-2xl font-bold text-text-heading">
                Complete your {plan} subscription
              </h1>

              <p className="text-sm text-text-tertiary">{trialMessage}</p>
            </div>
          </div>

          {paymentResult === "success" && (
            <div className="mb-5 rounded-lg bg-green-50 p-3 text-sm text-green-800">
              Payment verified successfully. Your subscription is active.
            </div>
          )}

          {paymentResult === "pending" && (
            <div className="mb-5 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
              Payment authentication received. Your subscription is awaiting
              activation.
            </div>
          )}

          {paymentResult === "cancelled" && (
            <div className="mb-5 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
              Checkout was cancelled. Your current plan has not been changed.
            </div>
          )}

          {paymentResult === "failed" && (
            <div className="mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              Payment failed. Please try again.
            </div>
          )}

          <div className="mb-6 rounded-xl border border-border-primary p-5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-text-heading">
                WorkSphere {plan}
              </span>

              <span className="text-xl font-bold">
                {amount}
                <span className="ml-1 text-sm font-normal text-text-tertiary">
                  /month
                </span>
              </span>
            </div>

            <p className="mt-2 text-sm text-text-tertiary">
              {provider === "stripe"
                ? "Your first payment is scheduled after the 14-day trial."
                : "Your subscription billing is handled by Razorpay. Review the amount and billing details in the payment window."}
            </p>
          </div>

          <h2 className="mb-3 font-semibold text-text-heading">
            Choose payment provider
          </h2>

          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => setProvider("razorpay")}
              className={`rounded-xl border p-4 text-left ${
                provider === "razorpay"
                  ? "border-text-link bg-chip-bg"
                  : "border-border-primary"
              }`}
            >
              <strong>Razorpay</strong>
              <p className="mt-1 text-sm text-text-tertiary">
                Pay in Indian Rupees (INR)
              </p>
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => setProvider("stripe")}
              className={`rounded-xl border p-4 text-left ${
                provider === "stripe"
                  ? "border-text-link bg-chip-bg"
                  : "border-border-primary"
              }`}
            >
              <strong>Stripe</strong>
              <p className="mt-1 text-sm text-text-tertiary">
                Pay in US Dollars (USD)
              </p>
            </button>
          </div>

          {error && (
            <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}

          <button
            disabled={loading}
            onClick={startCheckout}
            className="btn-primary mt-6 flex w-full items-center justify-center gap-2 rounded-xl py-3 font-semibold disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="animate-spin" size={18} />
            ) : (
              <ShieldCheck size={18} />
            )}

            {loading
              ? "Processing..."
              : `Continue with ${
                  provider === "stripe" ? "Stripe" : "Razorpay"
                }`}
          </button>

          <div className="mt-6 border-t border-border-primary pt-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-medium text-text-heading">
                  Subscription status
                </p>

                <p className="text-sm text-text-tertiary">
                  Current plan: {currentPlan}
                </p>
              </div>

              <button
                onClick={refreshStatus}
                className="text-sm font-medium text-text-link"
              >
                Refresh status
              </button>
            </div>

            {subscription && (
              <p className="mt-2 text-sm text-text-tertiary">
                {subscription.provider} · {subscription.status}
                {subscription.trial_ends_at
                  ? ` · Trial ends ${new Date(
                      subscription.trial_ends_at,
                    ).toLocaleDateString()}`
                  : ""}
              </p>
            )}
          </div>

          <p className="mt-5 text-center text-xs text-text-tertiary">
            Payments are processed securely by the selected provider. WorkSphere
            never stores your card details.
          </p>
        </section>
      </div>
    </main>
  );
};

export default BillingCheckout;
