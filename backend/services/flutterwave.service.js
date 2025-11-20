const axios = require("axios");
const PaymentGatewayInterface = require("./gateways/PaymentGatewayInterface");

class FlutterwaveGateway extends PaymentGatewayInterface {
  constructor() {
    super();
    this.secretKey = process.env.FLUTTERWAVE_SECRET_KEY;
    // this.publicKey = process.env.FLUTTERWAVE_PUBLIC_KEY;
    this.baseURL = "https://api.flutterwave.com/v3";
    this.gatewayName = "flutterwave";

    this.axiosInstance = axios.create({
      baseURL: this.baseURL,
      headers: {
        Authorization: `Bearer ${this.secretKey}`,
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

  // Initialize mobile money payment
  async initiateMobileMoneyPayment(paymentData) {
    try {
      const payload = {
        tx_ref: paymentData.tx_ref,
        amount: paymentData.amount,
        currency: paymentData.currency || "UGX",
        email: paymentData.customer.email,
        phone_number: paymentData.customer.phonenumber,
        fullname: paymentData.customer.name,
        network: paymentData.network, // 'MTN' or 'AIRTEL'
        redirect_url: paymentData.redirect_url,
        meta: {
          consumer_id: paymentData.customer.id || "",
          consumer_mac: paymentData.consumer_mac || "",
        },
      };

      const response = await this.axiosInstance.post(
        "/charges?type=mobile_money_uganda",
        payload
      );
      return {
        success: true,
        data: response.data.data,
        gateway: this.gatewayName,
        reference: response.data.data?.id,
      };
    } catch (error) {
      return {
        success: false,
        error: `Flutterwave mobile money error: ${
          error.response?.data?.message || error.message
        }`,
        gateway: this.gatewayName,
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

  // Handle webhook verification
  verifyWebhookSignature(signature, payload) {
    const crypto = require("crypto");
    const hash = crypto
      .createHmac("sha256", process.env.FLUTTERWAVE_WEBHOOK_HASH)
      .update(JSON.stringify(payload))
      .digest("hex");

    return hash === signature;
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
