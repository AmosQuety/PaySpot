// controllers/paymentController.js
const { Plan } = require("../models");
const PaymentGatewayFactory = require("../services/gateways/PaymentGatewayFactory");
const { createPayment, confirmPayment } = require("../services/paymentService");

// @desc    Start a mobile money payment for a plan
// @route   POST /api/payment/initiate
// @access  Public
exports.initiatePayment = async (req, res, next) => {
  try {
    const { planId, phoneNumber, email, customer_name } = req.body;

    if (!planId || !phoneNumber) {
      return res
        .status(400)
        .json({ message: "planId and phoneNumber are required." });
    }

    const plan = await Plan.findByPk(planId);
    if (!plan) {
      return res.status(404).json({ message: "Plan not found." });
    }

    const phoneInfo = PaymentGatewayFactory.getGatewayForPhoneNumber(
      String(phoneNumber)
    );
    if (!phoneInfo.isSupported) {
      return res.status(400).json({
        message:
          "Phone number network not supported. Please use MTN or Airtel number.",
      });
    }

    const result = await createPayment({
      plan,
      phoneNumber: String(phoneNumber),
      email,
      name: customer_name,
      method: "mobile_money",
      network: phoneInfo.network,
    });

    if (!result.success) {
      return res
        .status(502)
        .json({ message: "Payment initiation failed", error: result.error });
    }

    res.status(202).json({
      message:
        "Payment initiated. Please complete the payment to get your voucher.",
      // The reference is random and is the only id the browser ever sees.
      transactionId: result.txRef,
      paymentUrl: result.paymentUrl,
      network: phoneInfo.network,
      gateway: result.gateway,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Start a card payment for a plan
// @route   POST /api/payment/card/initiate
// @access  Public
exports.initiateCardPayment = async (req, res, next) => {
  try {
    const { planId, phoneNumber, email, customer_name } = req.body;

    if (!planId) {
      return res.status(400).json({ message: "planId is required." });
    }

    const plan = await Plan.findByPk(planId);
    if (!plan) {
      return res.status(404).json({ message: "Plan not found." });
    }

    const result = await createPayment({
      plan,
      phoneNumber: phoneNumber ? String(phoneNumber) : null,
      email,
      name: customer_name,
      method: "card",
    });

    if (!result.success || !result.paymentUrl) {
      return res.status(502).json({
        message: "Failed to initiate card payment.",
        error: result.error,
      });
    }

    res.status(202).json({
      message:
        "Card payment initialized. You will be redirected to complete payment.",
      transactionId: result.txRef,
      paymentUrl: result.paymentUrl,
      amount: plan.price,
      currency: plan.currency,
      plan_name: plan.name,
      gateway: result.gateway,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Check a payment's status. Confirms with Flutterwave while pending.
// @route   GET /api/payment/status/:transactionId  (transactionId is our tx_ref)
// @access  Public
exports.getPaymentStatus = async (req, res, next) => {
  try {
    const result = await confirmPayment(req.params.transactionId);
    if (result.status === "NOT_FOUND") {
      return res.status(404).json({ message: "Transaction not found." });
    }
    res.status(200).json({
      status: result.status,
      voucherCode:
        result.status === "SUCCESSFUL" ? result.voucherCode : undefined,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify a payment after Flutterwave redirects the customer back.
//          The `status` query parameter is ignored: anyone can type it.
// @route   GET /api/payment/callback?tx_ref=...&transaction_id=...
// @access  Public
exports.handleCallback = async (req, res, next) => {
  try {
    const { tx_ref, transaction_id } = req.query;
    if (!tx_ref) {
      return res.status(400).json({ message: "Missing transaction reference" });
    }

    const result = await confirmPayment(String(tx_ref), transaction_id);
    if (result.status === "NOT_FOUND") {
      return res.status(404).json({ message: "Transaction not found" });
    }

    res.status(200).json({
      status: result.status,
      voucherCode:
        result.status === "SUCCESSFUL" ? result.voucherCode : undefined,
      message:
        result.status === "SUCCESSFUL"
          ? "Payment confirmed"
          : result.status === "FAILED"
          ? "Payment failed"
          : "Payment is still being processed",
    });
  } catch (error) {
    next(error);
  }
};

// @desc    List the payment methods the gateways support
// @route   GET /api/payment/methods
// @access  Public
exports.getPaymentMethods = (req, res) => {
  const gateway = PaymentGatewayFactory.getGateway("flutterwave");
  res.status(200).json(gateway.getPaymentMethods());
};
