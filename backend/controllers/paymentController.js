const PaymentGatewayFactory = require("../services/gateways/PaymentGatewayFactory");
const { Plan, Voucher, Transaction } = require("../models");
const { customAlphabet } = require("nanoid");
const { sequelize } = require("../config/db");

class PaymentController {
  constructor() {
    console.log("PaymentController constructor called");
    const PaymentGatewayFactory = require("../services/gateways/PaymentGatewayFactory");
    this.gatewayFactory = PaymentGatewayFactory;
  }

  // @desc    Initiate a payment request (replaces your MTN method)
  // @route   POST /api/payment/initiate
  // @access  Public
  async initiatePayment(req, res, next) {
    const t = await sequelize.transaction(); // Start a transaction
    try {
      const { planId, phoneNumber, paymentMethod = "mobile_money" } = req.body;

      if (!planId || !phoneNumber) {
        return res
          .status(400)
          .json({ message: "planId and phoneNumber are required." });
      }

      const plan = await Plan.findByPk(planId);
      if (!plan) {
        return res.status(404).json({ message: "Plan not found." });
      }

      // Determine network from phone number
      const phoneInfo =
        this.gatewayFactory.getGatewayForPhoneNumber(phoneNumber);
      if (!phoneInfo.isSupported) {
        return res.status(400).json({
          message:
            "Phone number network not supported. Please use MTN or Airtel number.",
        });
      }

      console.log(
        `Initiating ${phoneInfo.network} payment for plan: ${plan.name} for ${phoneNumber}`
      );

      const nanoid = customAlphabet("1234567890ABCDEFGHIJKLMNOPQRSTUVWXYZ", 6);
      const voucherCode = nanoid();

      const newVoucher = await Voucher.create(
        {
          original_code: voucherCode,
          plan_id: plan.id,
          expires_at: new Date(
            Date.now() + plan.duration_hours * 60 * 60 * 1000
          ),
        },
        { transaction: t }
      );

      const newTransaction = await Transaction.create(
        {
          voucher_id: newVoucher.id,
          phone_number: phoneNumber,
          status: "PENDING",
        },
        { transaction: t }
      );

      const gateway = phoneInfo.gateway;
      const tx_ref = gateway.generateTransactionRef("MM");

      const paymentData = {
        tx_ref,
        amount: plan.price,
        currency: "UGX",
        customer: {
          email: req.body.email || `${phoneNumber}@placeholder.com`,
          phonenumber: phoneNumber,
          name: req.body.customer_name || "Customer",
        },
        network: phoneInfo.network,
        redirect_url: `${process.env.FRONTEND_URL}/payment/callback?tx_ref=${tx_ref}&transactionId=${newTransaction.id}`,
        consumer_mac: req.ip || "127.0.0.1",
      };

      const paymentResult = await gateway.initiateMobileMoneyPayment(
        paymentData
      );

      // if (!paymentResult.success) {
      //   newTransaction.status = "FAILED";
      //   await newTransaction.save();
      //   return res.status(500).json({
      //     message: "Failed to initiate payment.",
      //     error: paymentResult.error,
      //   });
      // }

      console.log("Payment Result:", paymentResult); // VERY IMPORTANT
      if (!paymentResult) {
        console.error("PaymentResult is null or undefined!");
        return res.status(500).json({
          message: "Payment initiation failed: paymentResult is null",
        });
      }
      if (paymentResult && !paymentResult.success) {
        console.error("Payment initiation failed:", paymentResult.error);
        return res.status(500).json({
          message: "Payment initiation failed",
          error: paymentResult.error,
        });
      }

      // Store provider reference
      newTransaction.provider_ref_id = paymentResult.reference;
      await newTransaction.save();

      res.status(202).json({
        message:
          "Payment initiated. Please check your phone to approve the transaction.",
        transactionId: newTransaction.id,
        network: phoneInfo.network,
        gateway: gateway.getGatewayName(),
        referenceId: paymentResult.reference,
      });

      // Commit the transaction
      await t.commit();
    } catch (error) {
      await t.rollback();
      next(error);
    }
  }

  // @desc    Check the status of a payment transaction
  // @route   GET /api/payment/status/:transactionId
  // @access  Public
  async getPaymentStatus(req, res, next) {
    try {
      const { transactionId } = req.params;
      const transaction = await Transaction.findByPk(transactionId, {
        include: Voucher,
      });

      if (!transaction) {
        return res.status(404).json({ message: "Transaction not found." });
      }

      // If transaction is pending and we have a provider reference, check with gateway
      if (transaction.status === "PENDING" && transaction.provider_ref_id) {
        try {
          const gateway = this.gatewayFactory.getGateway("flutterwave");
          const statusResult = await gateway.getTransactionStatus(
            transaction.provider_ref_id
          );

          if (statusResult.success) {
            const newStatus = gateway.mapStatusToSystem(statusResult.status);
            if (newStatus !== transaction.status) {
              transaction.status = newStatus;
              await transaction.save();
            }
          }
        } catch (statusError) {
          console.error("Error checking payment status:", statusError);
        }
      }

      const response = {
        status: transaction.status,
        voucherCode:
          transaction.status === "SUCCESSFUL"
            ? transaction.Voucher.original_code
            : undefined,
      };

      res.status(200).json(response);
    } catch (error) {
      next(error);
    }
  }

  // Initiate card payment
  async initiateCardPayment(req, res, next) {
    try {
      const {
        planId,
        phoneNumber,
        email,
        customer_name,
        currency = "UGX",
      } = req.body;

      // Validate required fields
      if (!planId || !phoneNumber || !email) {
        return res.status(400).json({
          message:
            "planId, phoneNumber, and email are required for card payments.",
        });
      }

      const plan = await Plan.findByPk(planId);
      if (!plan) {
        return res.status(404).json({ message: "Plan not found." });
      }

      console.log(`Initiating card payment for plan: ${plan.name}`);

      const nanoid = customAlphabet("1234567890ABCDEFGHIJKLMNOPQRSTUVWXYZ", 6);
      const voucherCode = nanoid();

      const newVoucher = await Voucher.create({
        original_code: voucherCode,
        plan_id: plan.id,
        expires_at: new Date(Date.now() + plan.duration_hours * 60 * 60 * 1000),
      });

      const newTransaction = await Transaction.create({
        voucher_id: newVoucher.id,
        phone_number: phoneNumber,
        status: "PENDING",
      });

      const gateway = this.gatewayFactory.getGateway("flutterwave");
      const tx_ref = gateway.generateTransactionRef("CARD");

      const paymentData = {
        tx_ref,
        amount: plan.price,
        currency,
        customer: {
          email: email,
          phonenumber: phoneNumber,
          name: customer_name || "Customer",
        },
        title: `${plan.name} Plan Purchase`,
        description: `Payment for ${plan.name} plan`,
        redirect_url: `${process.env.FRONTEND_URL}/payment/callback?tx_ref=${tx_ref}&transactionId=${newTransaction.id}`,
        logo: process.env.STORE_LOGO_URL || "",
      };

      const response = await gateway.initiateCardPayment(paymentData);

      if (!response.success) {
        newTransaction.status = "FAILED";
        await newTransaction.save();
        return res.status(500).json({
          message: "Failed to initiate card payment.",
          error: response.error,
        });
      }

      // Store provider reference
      newTransaction.provider_ref_id = response.reference;
      await newTransaction.save();

      res.status(202).json({
        message:
          "Card payment initialized. You will be redirected to complete payment.",
        transactionId: newTransaction.id,
        payment_link: response.data.link,
        tx_ref,
        amount: plan.price,
        currency,
        plan_name: plan.name,
        gateway: gateway.getGatewayName(),
      });
    } catch (error) {
      next(error);
    }
  }

  // Handle payment callback
  async handleCallback(req, res) {
    try {
      const { tx_ref, transaction_id, transactionId, status } = req.query;

      if (!tx_ref && !transaction_id) {
        return res.status(400).json({
          message: "Missing transaction reference",
        });
      }

      const gateway = this.gatewayFactory.getGateway("flutterwave");
      const verification = await gateway.verifyPayment(
        transaction_id || tx_ref
      );

      if (verification.success) {
        const transactionData = verification.data;

        // Find transaction by ID if provided, or by provider reference
        let transaction;
        if (transactionId) {
          transaction = await Transaction.findByPk(transactionId, {
            include: Voucher,
          });
        } else {
          transaction = await Transaction.findOne({
            where: { provider_ref_id: transactionData.id },
            include: Voucher,
          });
        }

        if (!transaction) {
          return res.status(404).json({
            message: "Transaction not found",
          });
        }

        // Update transaction status
        const newStatus = gateway.mapStatusToSystem(transactionData.status);
        transaction.status = newStatus;
        await transaction.save();

        res.status(200).json({
          message: "Payment processed successfully",
          status: transaction.status,
          transactionId: transaction.id,
          voucherCode:
            transaction.status === "SUCCESSFUL"
              ? transaction.Voucher.original_code
              : undefined,
          amount: transactionData.amount,
          currency: transactionData.currency,
        });
      } else {
        res.status(400).json({
          message: "Payment verification failed",
          status: "FAILED",
        });
      }
    } catch (error) {
      console.error("Payment callback error:", error);
      res.status(500).json({
        message: "Payment callback processing failed",
        error: error.message,
      });
    }
  }

  // Handle webhook
  async handleWebhook(req, res) {
    try {
      const signature = req.headers["verif-hash"];
      const payload = req.body;

      const gateway = this.gatewayFactory.getGateway("flutterwave");

      // Verify webhook signature
      if (!gateway.verifyWebhookSignature(signature, payload)) {
        return res.status(400).json({
          message: "Invalid webhook signature",
        });
      }

      const event = payload.event;
      const data = payload.data;

      switch (event) {
        case "charge.completed":
          await this.handleSuccessfulPayment(data);
          break;
        case "charge.failed":
          await this.handleFailedPayment(data);
          break;
        default:
          console.log(`Unhandled webhook event: ${event}`);
      }

      res.status(200).json({ success: true });
    } catch (error) {
      console.error("Webhook error:", error);
      res.status(500).json({
        message: "Webhook processing failed",
        error: error.message,
      });
    }
  }

  // Get available payment methods
  async getPaymentMethods(req, res) {
    try {
      const methods = this.gatewayFactory.getAllPaymentMethods();
      res.status(200).json({
        success: true,
        data: methods,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }

  // Private methods for webhook handling
  async handleSuccessfulPayment(data) {
    try {
      const gateway = this.gatewayFactory.getGateway("flutterwave");
      const transaction = await Transaction.findOne({
        where: { provider_ref_id: data.id },
      });

      if (transaction) {
        transaction.status = "SUCCESSFUL";
        await transaction.save();

        console.log(`Payment successful for transaction ID: ${transaction.id}`);
      }
    } catch (error) {
      console.error("Error handling successful payment:", error);
    }
  }

  async handleFailedPayment(data) {
    try {
      const transaction = await Transaction.findOne({
        where: { provider_ref_id: data.id },
      });

      if (transaction) {
        transaction.status = "FAILED";
        await transaction.save();

        console.log(`Payment failed for transaction ID: ${transaction.id}`);
      }
    } catch (error) {
      console.error("Error handling failed payment:", error);
    }
  }
}

// Export a properly initialized instance
const paymentControllerInstance = new PaymentController();
module.exports = paymentControllerInstance;
