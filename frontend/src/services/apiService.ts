// src/services/apiService.ts
import axios from "axios";

// Define the structure of a Plan object for TypeScript
export interface Plan {
  id: number;
  name: string;
  duration_hours: number;
  price: number;
  currency: string;
}

// Function to fetch all WiFi plans from the backend
export const getPlans = async (): Promise<Plan[]> => {
  try {
    const response = await axios.get("/api/plans");
    return response.data;
  } catch (error) {
    console.error("Failed to fetch plans:", error);
    return [];
  }
};

// --- Mobile Money Related ---
export interface InitiatePaymentData {
  planId: number;
  phoneNumber: string;
  provider: "MTN" | "AIRTEL";
}

export interface InitiatePaymentResponse {
  message: string;
  // Random payment reference, used to poll the payment status.
  transactionId: string;
  // Flutterwave checkout page where the customer approves the payment.
  paymentUrl?: string | null;
  status?: string;
}

export const initiatePayment = async (
  data: InitiatePaymentData
): Promise<InitiatePaymentResponse> => {
  const response = await axios.post("/api/payment/initiate", data);
  return response.data;
};

export interface PaymentStatusResponse {
  status: "PENDING" | "SUCCESSFUL" | "FAILED";
  voucherCode?: string;
  message?: string;
}

export const getPaymentStatus = async (
  transactionId: string
): Promise<PaymentStatusResponse> => {
  const response = await axios.get(`/api/payment/status/${transactionId}`);
  return response.data;
};

// --- Card Payment Related ---
export interface InitiateCardPaymentResponse {
  paymentUrl: string;
  transactionId: string;
  message?: string;
}

/**
 * Calls the backend to create a Flutterwave card payment session.
 * @param planId The ID of the selected plan.
 * @returns An object containing the URL to Flutterwave's checkout.
 */
export const initiateCardPayment = async (
  planId: number
): Promise<InitiateCardPaymentResponse> => {
  const response = await axios.post("/api/payment/card/initiate", {
    planId,
  });
  return response.data;
};

// --- Payment Callback Verification ---
export interface VerifyCallbackResponse {
  status: "SUCCESSFUL" | "FAILED" | "PENDING";
  voucherCode?: string;
  message?: string;
  transactionDetails?: any;
}

export const verifyPaymentCallback = async (
  callbackParams: Record<string, string>
): Promise<VerifyCallbackResponse> => {
  const response = await axios.get("/api/payment/callback", {
    params: callbackParams,
  });
  return response.data;
};

// --- Payment Methods ---
export interface PaymentMethodsResponse {
  methods: {
    card: {
      name: string;
      currencies: string[];
      description: string;
      type: string;
    };
    mobile_money: {
      uganda: {
        mtn: {
          name: string;
          currency: string;
          network: string;
          type: string;
        };
        airtel: {
          name: string;
          currency: string;
          network: string;
          type: string;
        };
      };
    };
  };
}

export const getPaymentMethods = async (): Promise<PaymentMethodsResponse> => {
  const response = await axios.get("/api/payment/methods");
  return response.data;
};

// --- Voucher Login ---
export const loginWithVoucher = async (
  voucherCode: string
): Promise<{ message: string }> => {
  try {
    const response = await axios.post("/api/vouchers/login", { voucherCode });
    return response.data;
  } catch (error) {
    console.error("Voucher Login Failed:", error);
    throw error;
  }
};
