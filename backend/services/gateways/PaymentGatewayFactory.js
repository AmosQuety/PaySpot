const FlutterwaveGateway = require("./FlutterwaveGateway");

class PaymentGatewayFactory {
  constructor() {
    this.gateways = new Map();
    this.defaultGateway = "flutterwave";

    // Register available gateways
    this.registerGateway("flutterwave", FlutterwaveGateway);
  }

  /**
   * Register a payment gateway
   * @param {string} name - Gateway name
   * @param {class} GatewayClass - Gateway class
   */
  registerGateway(name, GatewayClass) {
    this.gateways.set(name, GatewayClass);
  }

  /**
   * Get gateway instance
   * @param {string} gatewayName - Gateway name
   * @returns {PaymentGatewayInterface} - Gateway instance
   */
  getGateway(gatewayName = null) {
    const name = gatewayName || this.defaultGateway;
    const GatewayClass = this.gateways.get(name);

    if (!GatewayClass) {
      throw new Error(`Payment gateway '${name}' not found`);
    }

    return new GatewayClass();
  }

  /**
   * Get all available gateways
   * @returns {Array} - List of gateway names
   */
  getAvailableGateways() {
    return Array.from(this.gateways.keys());
  }

  /**
   * Set default gateway
   * @param {string} gatewayName - Gateway name
   */
  setDefaultGateway(gatewayName) {
    if (!this.gateways.has(gatewayName)) {
      throw new Error(`Gateway '${gatewayName}' not registered`);
    }
    this.defaultGateway = gatewayName;
  }

  /**
   * Get gateway for payment method
   * @param {string} paymentMethod - Payment method (card, mobile_money_mtn, etc.)
   * @returns {PaymentGatewayInterface} - Best gateway for the method
   */
  getGatewayForPaymentMethod(paymentMethod) {
    // For now, everything goes through Flutterwave
    // You can add logic here to choose different gateways based on method
    switch (paymentMethod) {
      case "card":
        return this.getGateway("flutterwave");
      case "mobile_money_mtn":
      case "mobile_money_airtel":
        return this.getGateway("flutterwave");
      default:
        return this.getGateway(); // Default gateway
    }
  }

  /**
   * Get gateway based on phone number (for mobile money)
   * @param {string} phoneNumber - Phone number
   * @returns {Object} - Gateway and network info
   */
  getGatewayForPhoneNumber(phoneNumber) {
    // Remove country code and clean phone number
    const cleanPhone = phoneNumber.replace(/^\+256|^256|^0/, "");

    // Determine network based on phone prefix
    let network = null;
    if (cleanPhone.startsWith("77") || cleanPhone.startsWith("78")) {
      network = "MTN";
    } else if (cleanPhone.startsWith("70") || cleanPhone.startsWith("75")) {
      network = "AIRTEL";
    }

    return {
      gateway: this.getGateway("flutterwave"),
      network,
      isSupported: network !== null,
    };
  }

  /**
   * Get all supported payment methods across all gateways
   * @returns {Object} - Combined payment methods
   */
  getAllPaymentMethods() {
    const allMethods = {
      gateways: {},
      methods: [],
    };

    for (const [name, GatewayClass] of this.gateways) {
      const gateway = new GatewayClass();
      const methods = gateway.getPaymentMethods();
      allMethods.gateways[name] = methods;

      // Extract unique methods
      if (methods.methods) {
        Object.keys(methods.methods).forEach((methodType) => {
          if (!allMethods.methods.includes(methodType)) {
            allMethods.methods.push(methodType);
          }
        });
      }
    }

    return allMethods;
  }
}

// Export singleton instance
module.exports = new PaymentGatewayFactory();
