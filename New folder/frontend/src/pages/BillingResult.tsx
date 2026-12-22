import { useNavigate, useSearchParams } from "react-router-dom";

export default function BillingResult() {
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const payment = params.get("payment");

  const content = {
    success: {
      title: "Payment Successful",
      message: "Your subscription has been activated successfully.",
    },
    pending: {
      title: "Payment Processing",
      message:
        "Your payment is being verified. Please check your subscription status again shortly.",
    },
    cancelled: {
      title: "Payment Cancelled",
      message: "You closed the payment window before completing the process.",
    },
    failed: {
      title: "Payment Failed",
      message: "We could not complete your payment. Please try again.",
    },
  };

  const current = content[payment as keyof typeof content] || content.pending;

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-lg">
        <h1 className="text-2xl font-bold text-gray-900">{current.title}</h1>

        <p className="mt-3 text-gray-600">{current.message}</p>

        <button
          onClick={() => navigate("/dashboard", { replace: true })}
          className="mt-8 w-full rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700"
        >
          Go to Dashboard
        </button>
      </div>
    </div>
  );
}
