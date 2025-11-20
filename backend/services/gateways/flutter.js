// FlutterwaveGateway.js
const axios = require("axios");
const { sequelize } = require("../../config/db");
const PaymentGatewayInterface = require("./PaymentGatewayInterface");

class FlutterwaveGateway extends PaymentGatewayInterface {
  constructor() {
    super();
    this.clientId = process.env.FLUTTERWAVE_CLIENT_ID;
    this.clientSecret = process.env.FLUTTERWAVE_CLIENT_SECRET;
    // Use FLUTTERWAVE_SECRET_KEY instead of FLUTTERWAVE_BEARER_TOKEN
    this.secretKey = process.env.FLUTTERWAVE_SECRET_KEY;
    this.baseURL = "https://api.flutterwave.com/v3";
    this.gatewayName = "flutterwave";

    // Validate required keys
    if (!this.secretKey) {
      throw new Error("FLUTTERWAVE_SECRET_KEY is required");
    }

    // Log to help debug (remove in production)
    console.log("Flutterwave Config:", {
      hasClientId: !!this.clientId,
      hasSecretKey: !!this.secretKey,
      secretKeyPrefix: this.secretKey?.substring(0, 20) + "...",
      baseURL: this.baseURL,
    });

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

  // Create customer for Flutterwave
  async createCustomer(customerData) {
    try {
      // Split name into first and last name
      const nameParts = (customerData.name || "Customer").split(" ");
      const firstName = nameParts[0] || "Customer";
      const lastName = nameParts.slice(1).join(" ") || "User";

      // Clean phone number (remove leading 0, don't add 256 as it's separate)
      let phoneNumber = customerData.phonenumber || customerData.phone;
      if (phoneNumber && phoneNumber.startsWith("0")) {
        phoneNumber = phoneNumber.substring(1);
      }
      if (phoneNumber && phoneNumber.startsWith("256")) {
        phoneNumber = phoneNumber.substring(3);
      }

      const payload = {
        name: {
          first: firstName,
          last: lastName,
        },
        email: customerData.email || `${phoneNumber}@placeholder.com`,
        phone: {
          country_code: "256", // For Uganda
          number: phoneNumber,
        },
      };

      console.log(
        "Creating customer with payload:",
        JSON.stringify(payload, null, 2)
      );

      const response = await this.axiosInstance.post("/customers", payload);

      console.log(
        "Customer creation response:",
        JSON.stringify(response.data, null, 2)
      );

      if (response.data && response.data.data) {
        return response.data.data; // Returns customer object with id
      } else {
        throw new Error("Invalid response format from customer creation");
      }
    } catch (error) {
      console.error("Customer creation error:", {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status,
        config: {
          url: error.config?.url,
          method: error.config?.method,
          data: error.config?.data,
        },
      });
      throw error;
    }
  }

  // Create payment method for mobile money
  async createPaymentMethod(phoneNumber, network = "MTN") {
    try {
      // Clean phone number
      let cleanPhone = phoneNumber;
      if (cleanPhone && cleanPhone.startsWith("0")) {
        cleanPhone = cleanPhone.substring(1);
      }
      if (cleanPhone && cleanPhone.startsWith("256")) {
        cleanPhone = cleanPhone.substring(3);
      }

      const payload = {
        type: "mobile_money",
        mobile_money: {
          country_code: "256", // Uganda
          network: network, // "MTN" or "AIRTEL"
          phone_number: cleanPhone,
        },
      };

      console.log(
        "Creating payment method with payload:",
        JSON.stringify(payload, null, 2)
      );

      const response = await this.axiosInstance.post(
        "/payment-methods",
        payload
      );

      console.log(
        "Payment method creation response:",
        JSON.stringify(response.data, null, 2)
      );

      if (response.data && response.data.data && response.data.data.id) {
        return response.data.data.id; // payment_method_id
      } else {
        throw new Error("Invalid response format from payment method creation");
      }
    } catch (error) {
      console.error("Payment method creation error:", {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status,
        config: {
          url: error.config?.url,
          method: error.config?.method,
          data: error.config?.data,
        },
      });
      throw error;
    }
  }

  // Initialize mobile money payment - CORRECT IMPLEMENTATION
  async initiateMobileMoneyPayment(paymentData) {
    try {
      console.log(
        "Starting mobile money payment with data:",
        JSON.stringify(paymentData, null, 2)
      );

      // Step 1: Create customer
      console.log("Step 1: Creating customer...");
      const customer = await this.createCustomer(paymentData.customer);

      if (!customer || !customer.id) {
        throw new Error("Failed to create customer - no customer ID returned");
      }

      const customerId = customer.id;
      console.log("Customer created with ID:", customerId);

      // Step 2: Create payment method
      console.log("Step 2: Creating payment method...");
      const paymentMethodId = await this.createPaymentMethod(
        paymentData.customer.phonenumber || paymentData.customer.phone,
        paymentData.network || "MTN"
      );

      if (!paymentMethodId) {
        throw new Error(
          "Failed to create payment method - no payment method ID returned"
        );
      }

      console.log("Payment method created with ID:", paymentMethodId);

      // Step 3: Create the charge with the correct payload structure
      console.log("Step 3: Creating charge...");
      const payload = {
        reference: paymentData.tx_ref,
        amount: paymentData.amount,
        currency: paymentData.currency || "UGX",
        customer_id: customerId,
        payment_method_id: paymentMethodId,
        redirect_url: paymentData.redirect_url,
      };

      console.log("Final Charge Payload:", JSON.stringify(payload, null, 2));

      // Use the /charges endpoint with the correct payload
      const response = await this.axiosInstance.post("/charges", payload, {
        timeout: 15000,
      });

      console.log(
        "Flutterwave Charge Response:",
        JSON.stringify(response.data, null, 2)
      );

      if (!response.data || !response.data.data) {
        throw new Error("Invalid response format from charge creation");
      }

      return {
        success: true,
        data: response.data.data,
        gateway: this.gatewayName,
        reference: response.data.data?.reference || response.data.data?.id,
        customer_id: customerId,
        payment_method_id: paymentMethodId,
      };
    } catch (error) {
      console.error("Flutterwave Mobile Money Error:", {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status,
        stack: error.stack,
        config: {
          url: error.config?.url,
          method: error.config?.method,
          data: error.config?.data,
        },
      });

      return {
        success: false,
        error: error.response?.data?.message || error.message,
        gateway: this.gatewayName,
        details: error.response?.data,
        stack: error.stack,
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
