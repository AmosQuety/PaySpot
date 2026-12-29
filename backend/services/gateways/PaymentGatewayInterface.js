/**
 * Payment Gateway Interface
 * All payment gateways must implement these methods
 */
class PaymentGatewayInterface {
  /**
   * Initialize card payment
   * @param {Object} paymentData - Payment initialization data
   * @returns {Promise<Object>} - Payment response with link or instructions
   */
  async initiateCardPayment(paymentData) {
    throw new Error("initiateCardPayment method must be implemented");
  }

  /**
   * Initialize mobile money payment
   * @param {Object} paymentData - Payment initialization data
   * @returns {Promise<Object>} - Payment response
   */
  async initiateMobileMoneyPayment(paymentData) {
    throw new Error("initiateMobileMoneyPayment method must be implemented");
  }

  /**
   * Verify payment status
   * @param {string} transactionRef - Transaction reference
   * @returns {Promise<Object>} - Verification result
   */
  async verifyPayment(transactionRef) {
    throw new Error("verifyPayment method must be implemented");
  }

  /**
   * Get transaction status
   * @param {string} transactionRef - Transaction reference
   * @returns {Promise<Object>} - Transaction status
   */
  async getTransactionStatus(transactionRef) {
    throw new Error("getTransactionStatus method must be implemented");
  }

  /**
   * Verify webhook signature
   * @param {string} signature - Webhook signature
   * @param {Object} payload - Webhook payload
   * @returns {boolean} - Signature validity
   */
  verifyWebhookSignature(signature, payload) {
    throw new Error("verifyWebhookSignature method must be implemented");
  }

  /**
   * Generate transaction reference
   * @param {string} prefix - Reference prefix
   * @returns {string} - Transaction reference
   */
  generateTransactionRef(prefix = "TX") {
    // The reference is used as the public lookup key for a payment, so it
    // must be hard to guess.
    const random = require("crypto").randomBytes(12).toString("hex").toUpperCase();
    return `${prefix}_${Date.now()}_${random}`;
  }

  /**
   * Get supported payment methods
   * @returns {Object} - Available payment methods
   */
  getPaymentMethods() {
    throw new Error("getPaymentMethods method must be implemented");
  }

  /**
   * Get gateway name
   * @returns {string} - Gateway name
   */
  getGatewayName() {
    throw new Error("getGatewayName method must be implemented");
  }
}

module.exports = PaymentGatewayInterface;
