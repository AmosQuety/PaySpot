// src/components/views/SelectPlanView.tsx

import { Plan } from "../../services/apiService";
import { CheckCircleIcon } from "../svg_icons";
import { useMemo, useState, useEffect } from "react";

type MobileMoneyProvider = "MTN" | "AIRTEL";

interface SelectPlanViewProps {
  plans: Plan[];
  selectedPlanId: number | null;
  onSelectPlan: (id: number) => void;
  phoneNumber: string;
  onPhoneNumberChange: (value: string) => void;
  error: string | null;
  isProcessing: boolean;
  onInitiatePayment: (provider: MobileMoneyProvider) => void;
  onPayWithCard: () => void;
  onSwitchToLogin: () => void;
}

// Credit card eligibility: Weekly Pass (6400 UGX) or higher
const MIN_PRICE_FOR_CARD_PAYMENT = 6400;

const SelectPlanView = (props: SelectPlanViewProps) => {
  const {
    plans,
    selectedPlanId,
    onSelectPlan,
    phoneNumber,
    onPhoneNumberChange,
    error,
    isProcessing,
    onInitiatePayment,
    onPayWithCard,
    onSwitchToLogin,
  } = props;

  const [paymentMethod, setPaymentMethod] = useState<"mobileMoney" | "card">(
    "mobileMoney"
  );
  const [mobileMoneyProvider, setMobileMoneyProvider] =
    useState<MobileMoneyProvider>("MTN");

  const selectedPlan = useMemo(
    () => plans.find((plan) => plan.id === selectedPlanId),
    [plans, selectedPlanId]
  );

  const isCardPaymentEligible = useMemo(() => {
    if (!selectedPlan) return false;
    return selectedPlan.price >= MIN_PRICE_FOR_CARD_PAYMENT;
  }, [selectedPlan]);

  useEffect(() => {
    // If card payment was selected, but then a plan is chosen that's not eligible,
    // switch back to mobile money.
    if (
      paymentMethod === "card" &&
      !isCardPaymentEligible &&
      selectedPlanId !== null
    ) {
      setPaymentMethod("mobileMoney");
    }
  }, [selectedPlanId, isCardPaymentEligible, paymentMethod]);

  const handlePaymentAction = () => {
    if (isProcessing) return;

    if (paymentMethod === "mobileMoney") {
      onInitiatePayment(mobileMoneyProvider);
    } else if (paymentMethod === "card" && isCardPaymentEligible) {
      onPayWithCard();
    }
  };

  return (
    <div className="flex flex-col lg:flex-row min-h-screen">
      {/* === Left Panel - Branding/Info === */}
      <div className="w-full lg:w-2/5 bg-gradient-to-br from-blue-600 to-cyan-500 text-white p-8 flex flex-col justify-center items-center lg:items-start">
        <div className="max-w-md text-center lg:text-left">
          <h1 className="text-4xl sm:text-5xl font-bold mb-6 sm:mb-8 leading-tight">
            PaySpot WiFi Access
          </h1>
          <p className="text-lg text-blue-100 mb-6 sm:mb-8">
            Get connected in minutes. Choose a plan, pay securely, and enjoy
            high-speed internet.
          </p>
          <ul className="space-y-3 text-md text-blue-100 hidden sm:block">
            <li className="flex items-center">
              <CheckCircleIcon className="w-5 h-5 mr-3 flex-shrink-0 text-cyan-300" />
              <span>High-speed, reliable internet</span>
            </li>
            <li className="flex items-center">
              <CheckCircleIcon className="w-5 h-5 mr-3 flex-shrink-0 text-cyan-300" />
              <span>Secure and private connection</span>
            </li>
            <li className="flex items-center">
              <CheckCircleIcon className="w-5 h-5 mr-3 flex-shrink-0 text-cyan-300" />
              <span>Easy payment: Mobile Money & Card</span>
            </li>
          </ul>
        </div>
      </div>

      {/* === Right Panel - Main Content === */}
      <div className="w-full lg:w-3/5 bg-gray-50 p-6 sm:p-8 md:p-12 flex flex-col justify-center">
        <div className="max-w-md mx-auto w-full">
          <div>
            <h2 className="text-xl font-semibold text-gray-800 mb-1">
              1. Select Your Plan
            </h2>
            <p className="text-sm text-gray-500 mb-4">
              Choose the perfect pass for your needs.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              {plans.map((plan) => (
                <button
                  key={plan.id}
                  onClick={() => onSelectPlan(plan.id)}
                  className={`p-4 rounded-xl border-2 text-left transition-all duration-200 ease-in-out transform focus:outline-none focus:ring-2 focus:ring-blue-400 relative
                    ${
                      selectedPlanId === plan.id
                        ? "border-blue-500 bg-blue-50 shadow-lg scale-[1.03]"
                        : "border-gray-200 bg-white hover:border-blue-300 hover:shadow-md"
                    }`}
                >
                  <h3 className="font-bold text-md text-gray-900">
                    {plan.name}
                  </h3>
                  <p className="text-gray-500 text-xs mt-0.5">
                    {plan.duration_hours} Hours
                  </p>
                  <p className="mt-2 text-xl font-extrabold text-gray-900">
                    {plan.price}{" "}
                    <span className="text-xs font-medium text-gray-600">
                      {plan.currency}
                    </span>
                  </p>
                  {selectedPlanId === plan.id && (
                    <div className="absolute top-2 right-2 w-5 h-5 bg-blue-500 rounded-full flex items-center justify-center">
                      <svg
                        className="w-3 h-3 text-white"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                        xmlns="http://www.w3.org/2000/svg"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="3"
                          d="M5 13l4 4L19 7"
                        ></path>
                      </svg>
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>

          {selectedPlanId !== null && (
            <div className="bg-white p-5 sm:p-6 rounded-xl shadow-sm border border-gray-100 mt-6 sm:mt-8">
              <h2 className="text-xl font-semibold text-gray-800 mb-1">
                2. Payment Method
              </h2>
              <p className="text-sm text-gray-500 mb-4">
                How would you like to pay?
              </p>

              <div className="flex border-b border-gray-200 mb-5 sm:mb-6">
                <button
                  onClick={() => setPaymentMethod("mobileMoney")}
                  className={`py-2.5 px-3 sm:px-4 text-sm sm:text-base font-semibold border-b-2 transition-colors -mb-px focus:outline-none
                    ${
                      paymentMethod === "mobileMoney"
                        ? "border-blue-500 text-blue-600"
                        : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                    }`}
                >
                  Mobile Money
                </button>
                <button
                  onClick={() => setPaymentMethod("card")}
                  disabled={!isCardPaymentEligible}
                  className={`py-2.5 px-3 sm:px-4 text-sm sm:text-base font-semibold border-b-2 transition-colors -mb-px focus:outline-none
                    ${
                      paymentMethod === "card" && isCardPaymentEligible
                        ? "border-purple-500 text-purple-600"
                        : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 disabled:opacity-50 disabled:hover:border-transparent"
                    }`}
                >
                  Credit Card
                  {!isCardPaymentEligible && (
                    <span className="ml-1 text-xs">(Weekly+)</span>
                  )}
                </button>
              </div>

              {paymentMethod === "mobileMoney" && (
                <div className="space-y-4 animate-fadeIn">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1.5">
                      Select Provider:
                    </label>
                    <div className="flex space-x-2">
                      {(["MTN", "AIRTEL"] as MobileMoneyProvider[]).map(
                        (provider) => (
                          <button
                            key={provider}
                            onClick={() => setMobileMoneyProvider(provider)}
                            className={`flex-1 px-3 py-2.5 rounded-md text-sm font-medium border transition-all
                            ${
                              mobileMoneyProvider === provider
                                ? "bg-blue-500 text-white border-blue-500 shadow-sm"
                                : "bg-white text-gray-700 border-gray-300 hover:border-blue-400 hover:bg-blue-50"
                            }`}
                          >
                            {provider}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor="phone"
                      className="block text-xs font-medium text-gray-600 mb-1.5"
                    >
                      Enter your {mobileMoneyProvider} phone number:
                    </label>
                    <input
                      type="tel"
                      id="phone"
                      value={phoneNumber}
                      onChange={(e) => onPhoneNumberChange(e.target.value)}
                      placeholder="e.g., 256772123456"
                      className="w-full px-3 py-2.5 rounded-md border border-gray-300 focus:ring-1 focus:ring-blue-500 focus:border-blue-500 shadow-sm text-sm sm:text-base"
                      required
                    />
                  </div>
                </div>
              )}

              {paymentMethod === "card" && isCardPaymentEligible && (
                <div className="text-center py-4 animate-fadeIn">
                  <p className="text-gray-600 text-sm">
                    You'll be redirected to our secure payment processor to
                    complete your purchase with Credit Card.
                  </p>
                </div>
              )}
              {paymentMethod === "card" && !isCardPaymentEligible && (
                <div className="text-center py-4 animate-fadeIn">
                  <p className="text-orange-600 bg-orange-50 p-3 rounded-md text-sm">
                    Credit Card payment is only available for Weekly Pass or
                    higher. Please select Mobile Money or choose a different
                    plan.
                  </p>
                </div>
              )}

              {error && (
                <div className="bg-red-50 border border-red-200 text-red-600 px-3 py-2.5 rounded-lg mt-4 text-sm">
                  {error}
                </div>
              )}

              <button
                onClick={handlePaymentAction}
                disabled={
                  isProcessing ||
                  !selectedPlanId ||
                  (paymentMethod === "mobileMoney" && !phoneNumber) ||
                  (paymentMethod === "card" && !isCardPaymentEligible)
                }
                className={`mt-6 w-full py-3.5 px-4 rounded-lg font-bold text-white transition-all shadow-md hover:shadow-lg transform hover:-translate-y-px
                  ${
                    paymentMethod === "mobileMoney"
                      ? "bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600"
                      : "bg-gradient-to-r from-purple-600 to-indigo-500 hover:from-purple-700 hover:to-indigo-600"
                  } disabled:opacity-60 disabled:cursor-not-allowed disabled:transform-none disabled:shadow-md disabled:hover:from-gray-500`}
              >
                {isProcessing
                  ? "Processing..."
                  : `Pay with ${
                      paymentMethod === "mobileMoney"
                        ? mobileMoneyProvider
                        : "Card"
                    }`}
              </button>
            </div>
          )}

          <div className="mt-6 text-center">
            <button
              onClick={onSwitchToLogin}
              className="text-blue-600 hover:text-blue-700 text-sm font-medium hover:underline"
            >
              Already have a voucher? Login here
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SelectPlanView;
