import { useState, useEffect } from "react";
import axios from "axios";
import {
  getPlans,
  initiatePayment,
  initiateCardPayment,
  getPaymentStatus,
  Plan,
} from "../services/apiService";
import useInterval from "../hooks/useInterval";
import WaitingView from "../components/views/WaitingView";
import SuccessView from "../components/views/SuccessView";
import FailedView from "../components/views/FailedView";
import SelectPlanView from "../components/views/SelectPlanView";
import LoginView from "../components/views/LoginView";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";

type PaymentStatus =
  | "IDLE"
  | "PROCESSING"
  | "WAITING_FOR_PAYMENT" // For Mobile Money polling
  | "REDIRECTING_TO_PAYMENT" // For card payments before redirect
  | "SUCCESSFUL"
  | "FAILED";

type MobileMoneyProvider = "MTN" | "AIRTEL";

const PortalPage = () => {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedPlanId, setSelectedPlanId] = useState<number | null>(null);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<PaymentStatus>("IDLE");
  const [currentTransactionId, setCurrentTransactionId] = useState<
    string | null
  >(null);
  const [finalVoucherCode, setFinalVoucherCode] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"SELECT_PLAN" | "LOGIN_VOUCHER">(
    "SELECT_PLAN"
  );
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoginProcessing, setIsLoginProcessing] = useState(false);

  const navigate = useNavigate();

  useEffect(() => {
    const fetchPlans = async () => {
      setIsLoading(true);
      try {
        const fetchedPlans = await getPlans();
        setPlans(fetchedPlans);
      } catch (err) {
        console.error("Failed to fetch plans:", err);
        setError("Could not load plans. Please try again later.");
      } finally {
        setIsLoading(false);
      }
    };
    fetchPlans();
  }, []);

  const handleInitiateMobileMoneyPayment = async (
    provider: MobileMoneyProvider
  ) => {
    if (!selectedPlanId || !phoneNumber) {
      setError("Please select a plan and enter a valid phone number.");
      return;
    }
    setError(null);
    setStatus("PROCESSING");

    try {
      const data = {
        planId: selectedPlanId,
        phoneNumber,
        provider: provider.toUpperCase() as "MTN" | "AIRTEL",
      };
      const response = await initiatePayment(data);
      if (response.paymentUrl) {
        // Flutterwave's checkout page asks the customer to approve the
        // payment; it sends them back to /payment/success afterwards.
        window.location.href = response.paymentUrl;
        return;
      }
      setCurrentTransactionId(response.transactionId);
      setStatus("WAITING_FOR_PAYMENT");
    } catch (err: any) {
      const errorMessage =
        err.response?.data?.message ||
        "An unexpected error occurred during mobile money payment.";
      setError(errorMessage);
      setStatus("IDLE");
    }
  };

  const handleInitiateCardPayment = async () => {
    if (!selectedPlanId) {
      setError("Please select a plan for card payment.");
      return;
    }
    setError(null);
    setStatus("PROCESSING");

    console.log("Initiating Card Payment for planId:", selectedPlanId);

    try {
      const response = await initiateCardPayment(selectedPlanId);
      if (response.paymentUrl) {
        // Redirect the user to Flutterwave's hosted checkout page
        window.location.href = response.paymentUrl;
      } else {
        setError("Could not retrieve payment URL. Please try again.");
        setStatus("IDLE");
      }
    } catch (err: any) {
      const errorMessage =
        err.response?.data?.message ||
        "An error occurred while setting up card payment.";
      console.error(
        "Card payment creation failed:",
        errorMessage,
        err.response
      );
      setError(errorMessage);
      setStatus("IDLE");
    }
  };

  const pollPaymentStatus = async () => {
    if (!currentTransactionId) return;
    try {
      const response = await getPaymentStatus(currentTransactionId);
      if (response.status === "SUCCESSFUL") {
        setFinalVoucherCode(response.voucherCode ?? null);
        setStatus("SUCCESSFUL");
        setCurrentTransactionId(null);
      } else if (response.status === "FAILED") {
        setStatus("FAILED");
        setCurrentTransactionId(null);
      }
    } catch (error) {
      console.error("Failed to poll payment status:", error);
    }
  };
  

  useInterval(
    pollPaymentStatus,
    status === "WAITING_FOR_PAYMENT" && currentTransactionId ? 3000 : null
  );

  const resetFlow = () => {
    setStatus("IDLE");
    setSelectedPlanId(null);
    setError(null);
    setCurrentTransactionId(null);
    setFinalVoucherCode(null);
  };

  const handleSwitchToLogin = () => {
    console.log("Switch to login/voucher entry view triggered.");
    setViewMode("LOGIN_VOUCHER");
    setLoginError(null);
  };

  const handleSwitchToSelectPlan = () => {
    console.log("Switch to plan selection view triggered.");
    setViewMode("SELECT_PLAN");
  };

  const handleLogin = async (code: string) => {
    setIsLoginProcessing(true);
    setLoginError(null);

    try {
      const response = await axios.post(
        "/api/vouchers/login",
        { voucherCode: code.trim().toUpperCase() },
        { headers: { "Content-Type": "application/json" } }
      );

      if (response.status === 200) {
        navigate("/welcome");
      }
    } catch (err: any) {
      setLoginError(
        err.response?.data?.message || "Login failed. Please try again."
      );
      console.error("Login error:", err);
    } finally {
      setIsLoginProcessing(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-slate-200 flex items-center justify-center">
        <div className="text-xl font-semibold text-gray-700">
          Loading plans...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-slate-200 font-sans flex items-center justify-center md:p-0">
      <AnimatePresence mode="wait">
        {viewMode === "SELECT_PLAN" && status === "IDLE" && (
          <motion.div
            key="selectPlan"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="w-full h-full max-w-screen-xl"
          >
            <SelectPlanView
              isProcessing={
                status === "PROCESSING" || status === "REDIRECTING_TO_PAYMENT"
              }
              plans={plans}
              selectedPlanId={selectedPlanId}
              onSelectPlan={setSelectedPlanId}
              phoneNumber={phoneNumber}
              onPhoneNumberChange={setPhoneNumber}
              error={error}
              onInitiatePayment={handleInitiateMobileMoneyPayment}
              onPayWithCard={handleInitiateCardPayment}
              onSwitchToLogin={handleSwitchToLogin}
            />
          </motion.div>
        )}

        {viewMode === "LOGIN_VOUCHER" && (
          <motion.div
            key="login"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="w-full min-h-screen flex items-center justify-center p-4"
          >
            <LoginView
              error={loginError}
              isProcessing={isLoginProcessing || status === "PROCESSING"}
              onLogin={handleLogin}
              onSwitchToSelectPlan={handleSwitchToSelectPlan}
            />
          </motion.div>
        )}

        {status === "WAITING_FOR_PAYMENT" && (
          <motion.div
            key="waiting"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="w-full max-w-md"
          >
            <WaitingView />
          </motion.div>
        )}

        {status === "SUCCESSFUL" && (
          <motion.div
            key="success"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="w-full max-w-md"
          >
            <SuccessView voucherCode={finalVoucherCode} onDone={resetFlow} />
          </motion.div>
        )}

        {status === "FAILED" && (
          <motion.div
            key="failed"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="w-full max-w-md"
          >
            <FailedView onRetry={resetFlow} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default PortalPage;
