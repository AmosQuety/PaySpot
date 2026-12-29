import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { verifyPaymentCallback } from "../services/apiService";
import SuccessView from "../components/views/SuccessView";
import FailedView from "../components/views/FailedView";
import { motion } from "framer-motion";

type VerificationStatus = "VERIFYING" | "SUCCESSFUL" | "FAILED";

const PaymentSuccess = () => {
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState<VerificationStatus>("VERIFYING");
  const [voucherCode, setVoucherCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const transactionId = searchParams.get("transaction_id");
    const txRef = searchParams.get("tx_ref");
    const flwRef = searchParams.get("flw_ref");

    // Check if we have any of the expected callback parameters
    if (!transactionId && !txRef && !flwRef) {
      setError("No payment reference found. Cannot verify payment.");
      setStatus("FAILED");
      return;
    }

    const verifyPayment = async () => {
      try {
        // Use the callback verification endpoint
        const callbackParams = Object.fromEntries(searchParams.entries());
        // Mobile money can take a little while to settle, so keep asking
        // while the backend says the payment is still pending.
        let response = await verifyPaymentCallback(callbackParams);
        for (let attempt = 0; response.status === "PENDING" && attempt < 20; attempt++) {
          await new Promise((resolve) => setTimeout(resolve, 3000));
          response = await verifyPaymentCallback(callbackParams);
        }

        if (response.status === "SUCCESSFUL" && response.voucherCode) {
          setVoucherCode(response.voucherCode);
          setStatus("SUCCESSFUL");
        } else {
          setError(response.message || "Payment verification failed.");
          setStatus("FAILED");
        }
      } catch (err: any) {
        const errorMessage =
          err.response?.data?.message ||
          "An unexpected error occurred during verification.";
        setError(errorMessage);
        setStatus("FAILED");
      }
    };

    verifyPayment();
  }, [searchParams]);

  const handleDone = () => {
    navigate("/"); // Navigate back to the main portal page
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-slate-200 font-sans flex items-center justify-center p-4">
      {status === "VERIFYING" && (
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-xl font-semibold text-gray-700">
            Verifying your payment, please wait...
          </p>
        </div>
      )}
      {status === "SUCCESSFUL" && (
        <motion.div
          key="success"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="w-full max-w-md"
        >
          <SuccessView voucherCode={voucherCode} onDone={handleDone} />
        </motion.div>
      )}
      {status === "FAILED" && (
        <motion.div
          key="failed"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="w-full max-w-md"
        >
          <h3 className="text-2xl font-bold text-red-600 text-center mb-4">
            Payment Verification Failed
          </h3>
          <p className="text-center text-red-700 bg-red-100 p-4 rounded-lg mb-4">
            {error}
          </p>
          <FailedView onRetry={handleDone} />
        </motion.div>
      )}
    </div>
  );
};

export default PaymentSuccess;
