// services/paymentService.js
//
// One place that decides whether a payment really happened.
// Webhooks, the status poll and the redirect callback all go through
// `confirmPayment`, so a voucher is only ever unlocked after Flutterwave's own
// verify endpoint says the charge succeeded for the right amount, currency and
// reference.

const { customAlphabet } = require("nanoid");
const { sequelize, Plan, Voucher, Transaction } = require("../models");
const PaymentGatewayFactory = require("./gateways/PaymentGatewayFactory");

const makeVoucherCode = customAlphabet("23456789ABCDEFGHJKLMNPQRSTUVWXYZ", 8);

/**
 * Check a Flutterwave verify response against what we expected to be paid.
 * Returns { ok: true } or { ok: false, reason, final } where `final` means the
 * payment definitely failed (as opposed to "not finished yet").
 */
function checkVerifiedCharge(data, expected) {
  if (!data) return { ok: false, reason: "No transaction data", final: false };

  // A charge for some other payment proves nothing about this one, and must
  // not be allowed to mark it as failed either.
  if (data.tx_ref !== expected.txRef) {
    return { ok: false, reason: "Reference does not match", final: false };
  }

  const status = String(data.status || "").toLowerCase();
  if (status === "failed" || status === "cancelled") {
    return { ok: false, reason: `Payment ${status}`, final: true };
  }
  if (status !== "successful") {
    return { ok: false, reason: `Payment ${status || "pending"}`, final: false };
  }

  if (String(data.currency).toUpperCase() !== expected.currency.toUpperCase()) {
    return {
      ok: false,
      reason: `Currency ${data.currency} does not match ${expected.currency}`,
      final: true,
    };
  }

  // Flutterwave's `amount` is what the customer was asked to pay; compare it
  // with the plan price in minor units to avoid floating point surprises.
  const paid = Math.round(Number(data.amount) * 100);
  const due = Math.round(Number(expected.amount) * 100);
  if (!Number.isFinite(paid) || paid < due) {
    return {
      ok: false,
      reason: `Amount ${data.amount} is less than ${expected.amount}`,
      final: true,
    };
  }

  return { ok: true };
}

/**
 * Create a voucher and pending transaction for a plan, then ask Flutterwave
 * for a checkout link.
 */
async function createPayment({ plan, phoneNumber, email, name, method, network }) {
  const gateway = PaymentGatewayFactory.getGateway("flutterwave");
  const txRef = gateway.generateTransactionRef(method === "card" ? "CARD" : "MM");
  const currency = plan.currency || "UGX";
  const code = makeVoucherCode();

  const { voucher, transaction } = await sequelize.transaction(async (t) => {
    const voucher = await Voucher.create(
      {
        code,
        original_code: code,
        plan_id: plan.id,
        user_phone: phoneNumber || null,
        payment_provider: network || method,
        transaction_ref: txRef,
        payment_status: "pending",
        // How long the unused voucher stays valid after purchase.
        expires_at: new Date(
          Date.now() + Number(process.env.VOUCHER_VALID_DAYS || 30) * 86400000
        ),
      },
      { transaction: t }
    );
    const transaction = await Transaction.create(
      {
        voucher_id: voucher.id,
        phone_number: phoneNumber || "",
        status: "PENDING",
        txRef,
        amount: plan.price,
        currency,
        gateway: "flutterwave",
      },
      { transaction: t }
    );
    return { voucher, transaction };
  });

  const customerEmail =
    email || `${String(phoneNumber || "customer").replace(/\D/g, "")}@payspot.local`;
  const paymentData = {
    tx_ref: txRef,
    amount: plan.price,
    currency,
    customer: {
      email: customerEmail,
      phonenumber: phoneNumber || "",
      name: name || "Customer",
    },
    network,
    title: `${plan.name} plan`,
    description: `Payment for ${plan.name} plan`,
    redirect_url: `${process.env.FRONTEND_URL || ""}/payment/success`,
    logo: process.env.STORE_LOGO_URL || "",
  };

  const result =
    method === "card"
      ? await gateway.initiateCardPayment(paymentData)
      : await gateway.initiateMobileMoneyPayment(paymentData);

  if (!result || !result.success) {
    await transaction.update({ status: "FAILED" });
    await voucher.update({
      payment_status: "failed",
      error_message: "Could not start payment",
    });
    return { success: false, error: result?.error || "Payment initiation failed" };
  }

  return {
    success: true,
    txRef,
    paymentUrl: result.data?.link || null,
    gateway: gateway.getGatewayName(),
  };
}

/**
 * Ask Flutterwave whether the payment for `txRef` succeeded and, if it did for
 * the right amount and currency, mark the voucher as paid. Safe to call any
 * number of times for the same payment.
 *
 * @param {string} txRef - our reference for the payment
 * @param {string|number} [flutterwaveId] - Flutterwave's transaction id, if known
 * @returns {Promise<{status: string, voucherCode?: string, reason?: string}>}
 */
async function confirmPayment(txRef, flutterwaveId) {
  if (!txRef) return { status: "NOT_FOUND" };

  const transaction = await Transaction.findOne({
    where: { txRef },
    include: [
      { model: Voucher, as: "Voucher", include: [{ model: Plan, as: "Plan" }] },
    ],
  });
  if (!transaction || !transaction.Voucher) return { status: "NOT_FOUND" };

  if (transaction.status === "SUCCESSFUL") {
    return { status: "SUCCESSFUL", voucherCode: transaction.Voucher.code };
  }

  const gateway = PaymentGatewayFactory.getGateway("flutterwave");
  const verification = flutterwaveId
    ? await gateway.verifyPayment(flutterwaveId)
    : await gateway.verifyPaymentByReference(txRef);

  if (!verification.success) {
    // Couldn't reach Flutterwave or it doesn't know the payment yet.
    return { status: "PENDING", reason: verification.error };
  }

  const plan = transaction.Voucher.Plan;
  const check = checkVerifiedCharge(verification.data, {
    txRef,
    amount: plan.price,
    currency: plan.currency || "UGX",
  });

  if (!check.ok) {
    if (check.final) {
      await markFailed(transaction, verification.data, check.reason);
      return { status: "FAILED", reason: check.reason };
    }
    return { status: "PENDING", reason: check.reason };
  }

  // Only the request that moves the row to SUCCESSFUL does the update, so
  // duplicate webhooks can't double-process a payment. A FAILED row can still
  // succeed later, because a customer may retry on the same checkout.
  const [updated] = await Transaction.update(
    {
      status: "SUCCESSFUL",
      transactionId: String(verification.data.id),
      provider_ref_id: verification.data.flw_ref || null,
      amount: verification.data.amount,
      currency: verification.data.currency,
      customerName: verification.data.customer?.name || null,
      customerEmail: verification.data.customer?.email || null,
    },
    { where: { id: transaction.id, status: ["PENDING", "FAILED"] } }
  );

  if (updated === 1) {
    await transaction.Voucher.update({
      payment_status: "completed",
      flutterwave_transaction_id: String(verification.data.id),
      amount_paid: verification.data.amount,
      currency_paid: verification.data.currency,
      error_message: null,
    });
  }

  return { status: "SUCCESSFUL", voucherCode: transaction.Voucher.code };
}

async function markFailed(transaction, data, reason) {
  const [updated] = await Transaction.update(
    {
      status: "FAILED",
      transactionId: data?.id ? String(data.id) : null,
    },
    { where: { id: transaction.id, status: "PENDING" } }
  );
  if (updated === 1) {
    await transaction.Voucher.update({
      payment_status: "failed",
      flutterwave_transaction_id: data?.id ? String(data.id) : null,
      error_message: reason,
    });
  }
}

module.exports = { createPayment, confirmPayment, checkVerifiedCharge };
