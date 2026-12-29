// FlutterwaveGateway.js
const axios = require("axios");
const crypto = require("crypto");
const PaymentGatewayInterface = require("./PaymentGatewayInterface");

class FlutterwaveGateway extends PaymentGatewayInterface {
  constructor() {
    super();
    this.clientId = process.env.FLUTTERWAVE_CLIENT_ID;
    this.clientSecret = process.env.FLUTTERWAVE_CLIENT_SECRET;
    // Use FLUTTERWAVE_SECRET_KEY instead of FLUTTERWAVE_BEARER_TOKEN
    this.secretKey = process.env.FLUTTERWAVE_SECRET_KEY;
    // Overridable so tests can point the gateway at a local fake server.
    this.baseURL =
      process.env.FLUTTERWAVE_BASE_URL || "https://api.flutterwave.com/v3";
    this.gatewayName = "flutterwave";

    // Validate required keys
    if (!this.secretKey) {
      throw new Error("FLUTTERWAVE_SECRET_KEY is required");
    }

    this.axiosInstance = axios.create({
      baseURL: this.baseURL,
      headers: {
        Authorization: `Bearer ${this.secretKey}`, // Use secretKey consistently
        "Content-Type": "application/json",
      },
    });
  }

  getGatewayName() {
    return this.gatewayName;
  }

  // Initialize card payment
  async initiateCardPayment(paymentData) {
    try {
      const payload = {
        tx_ref: paymentData.tx_ref,
        amount: paymentData.amount,
        currency: paymentData.currency || "UGX",
        redirect_url: paymentData.redirect_url,
        customer: {
          email: paymentData.customer.email,
          phonenumber: paymentData.customer.phonenumber,
          name: paymentData.customer.name,
        },
        customizations: {
          title: paymentData.title || "Payment",
          description: paymentData.description || "Payment for items",
          logo: paymentData.logo || "",
        },
        payment_options: "card",
      };

      const response = await this.axiosInstance.post("/payments", payload);
      return {
        success: true,
        data: response.data.data,
        gateway: this.gatewayName,
        reference: response.data.data?.id,
      };
    } catch (error) {
      return {
        success: false,
        error: `Flutterwave card payment error: ${
          error.response?.data?.message || error.message
        }`,
        gateway: this.gatewayName,
      };
    }
  }

  // Initialize mobile money payment - FIXED FALLBACK VERSION
  async initiateMobileMoneyPayment(paymentData) {
    try {
      // Convert phone to proper format (256xxxxxxxxx)
      let formattedPhone = paymentData.customer.phonenumber;
      if (formattedPhone.startsWith("0")) {
        formattedPhone = `256${formattedPhone.substring(1)}`;
      } else if (!formattedPhone.startsWith("256")) {
        formattedPhone = `256${formattedPhone}`;
      }

      // Minimum amount check
      if (paymentData.amount < 500) {
        return {
          success: false,
          error: "Minimum transaction amount for mobile money is 500 UGX",
          gateway: this.gatewayName,
        };
      }

      return await this.tryPaymentsEndpoint(paymentData, formattedPhone);
    } catch (error) {
      console.error("Flutterwave Mobile Money Error:", {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status,
      });

      return {
        success: false,
        error: error.response?.data?.message || error.message,
        gateway: this.gatewayName,
        details: error.response?.data,
      };
    }
  }

  // Alternative: Try the payments endpoint
  async tryPaymentsEndpoint(paymentData, formattedPhone) {
    try {
      const payload = {
        tx_ref: paymentData.tx_ref,
        amount: paymentData.amount,
        currency: paymentData.currency || "UGX",
        redirect_url: paymentData.redirect_url,
        payment_options: "mobilemoneyuganda",
        customer: {
          email:
            paymentData.customer.email || `${formattedPhone}@placeholder.com`,
          phonenumber: formattedPhone,
          name: paymentData.customer.name || "Customer",
        },
        customizations: {
          title: "Mobile Money Payment",
          description: `${paymentData.network} Mobile Money Payment`,
        },
        meta: {
          network: paymentData.network,
        },
      };

      const response = await this.axiosInstance.post("/payments", payload, {
        timeout: 15000,
      });

      if (!response.data || typeof response.data === "string") {
        throw new Error("Invalid response from payments endpoint");
      }

      return {
        success: true,
        data: response.data.data,
        gateway: this.gatewayName,
        reference: response.data.data?.tx_ref || response.data.data?.id,
        status: response.data.status,
      };
    } catch (error) {
      console.error("Payments endpoint error:", {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status,
      });

      return {
        success: false,
        error: error.response?.data?.message || error.message,
        gateway: this.gatewayName,
        details: error.response?.data,
      };
    }
  }

  // Verify payment
  async verifyPayment(transactionId) {
    try {
      const response = await this.axiosInstance.get(
        `/transactions/${transactionId}/verify`
      );
      return {
        success: response.data.status === "success",
        status: response.data.status,
        data: response.data.data,
        gateway: this.gatewayName,
      };
    } catch (error) {
      return {
        success: false,
        error: `Payment verification error: ${
          error.response?.data?.message || error.message
        }`,
        gateway: this.gatewayName,
      };
    }
  }

  // Verify payment using our own tx_ref (used when we don't have Flutterwave's id)
  async verifyPaymentByReference(txRef) {
    try {
      const response = await this.axiosInstance.get(
        "/transactions/verify_by_reference",
        { params: { tx_ref: txRef } }
      );
      return {
        success: response.data.status === "success",
        status: response.data.status,
        data: response.data.data,
        gateway: this.gatewayName,
      };
    } catch (error) {
      return {
        success: false,
        error: `Payment verification error: ${
          error.response?.data?.message || error.message
        }`,
        gateway: this.gatewayName,
      };
    }
  }

  // Get transaction status
  async getTransactionStatus(transactionId) {
    try {
      const response = await this.axiosInstance.get(
        `/transactions/${transactionId}/verify`
      );
      return {
        success: true,
        status: response.data.data.status,
        data: response.data.data,
        gateway: this.gatewayName,
      };
    } catch (error) {
      return {
        success: false,
        error: `Transaction status error: ${
          error.response?.data?.message || error.message
        }`,
        gateway: this.gatewayName,
      };
    }
  }

  // Flutterwave v3 sends the secret hash you set in the dashboard, unchanged,
  // in the `verif-hash` header. It is not an HMAC of the body.
  verifyWebhookSignature(signature) {
    return FlutterwaveGateway.isValidWebhookHash(signature);
  }

  static isValidWebhookHash(signature) {
    const secretHash = process.env.FLUTTERWAVE_WEBHOOK_HASH;
    if (!secretHash || typeof signature !== "string" || !signature) {
      return false;
    }
    const expected = Buffer.from(secretHash);
    const received = Buffer.from(signature);
    return (
      expected.length === received.length &&
      crypto.timingSafeEqual(expected, received)
    );
  }

  // Refund payment
  async refundPayment(transactionId, amount = null) {
    try {
      const payload = {
        id: transactionId,
      };

      if (amount) {
        payload.amount = amount;
      }

      const response = await this.axiosInstance.post(
        "/transactions/refund",
        payload
      );
      return {
        success: true,
        data: response.data.data,
        gateway: this.gatewayName,
      };
    } catch (error) {
      return {
        success: false,
        error: `Refund error: ${
          error.response?.data?.message || error.message
        }`,
        gateway: this.gatewayName,
      };
    }
  }

  // Get payment methods available
  getPaymentMethods() {
    return {
      gateway: this.gatewayName,
      methods: {
        card: {
          name: "Credit/Debit Card",
          currencies: ["UGX", "USD", "EUR", "GBP"],
          description: "Pay with Visa, Mastercard, etc.",
          type: "card",
        },
        mobile_money: {
          uganda: {
            mtn: {
              name: "MTN Mobile Money",
              currency: "UGX",
              network: "MTN",
              type: "mobile_money",
            },
            airtel: {
              name: "Airtel Money",
              currency: "UGX",
              network: "AIRTEL",
              type: "mobile_money",
            },
          },
        },
      },
    };
  }

  // Generate transaction reference
  generateTransactionRef(prefix = "FLW") {
    return super.generateTransactionRef(prefix);
  }

  // Map Flutterwave status to your system status
  mapStatusToSystem(flutterwaveStatus) {
    switch (flutterwaveStatus?.toLowerCase()) {
      case "successful":
        return "SUCCESSFUL";
      case "failed":
        return "FAILED";
      case "pending":
      default:
        return "PENDING";
    }
  }

  // Get provider-specific transaction reference
  getProviderReference(responseData) {
    return responseData?.id || responseData?.flw_ref || null;
  }
}

module.exports = FlutterwaveGateway;
