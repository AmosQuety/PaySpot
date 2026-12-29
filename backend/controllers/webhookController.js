// controllers/webhookController.js
const FlutterwaveGateway = require("../services/gateways/FlutterwaveGateway");
const { confirmPayment } = require("../services/paymentService");

const CHARGE_EVENTS = new Set([
  "charge.completed",
  "charge.success",
  "charge.failed",
  "transaction.failed",
]);

/**
 * Flutterwave webhook.
 *
 * 1. Check the `verif-hash` header against FLUTTERWAVE_WEBHOOK_HASH.
 * 2. Take only the transaction id and tx_ref from the body. Nothing else in the
 *    body is trusted: confirmPayment asks Flutterwave's verify endpoint for the
 *    real status, amount and currency.
 * 3. Answer 200 once handled, so Flutterwave stops retrying. If Flutterwave
 *    can't be reached, answer 500 so it retries later.
 */
exports.handleFlutterwaveWebhook = async (req, res) => {
  if (!process.env.FLUTTERWAVE_WEBHOOK_HASH) {
    console.error("FLUTTERWAVE_WEBHOOK_HASH is not set; rejecting webhook.");
    return res.status(500).end();
  }

  if (!FlutterwaveGateway.isValidWebhookHash(req.get("verif-hash"))) {
    console.warn("Rejected Flutterwave webhook with a missing or wrong verif-hash.");
    return res.status(401).end();
  }

  const event = req.body?.event;
  const data = req.body?.data || {};

  if (!CHARGE_EVENTS.has(event)) {
    // Acknowledge events we don't act on so they aren't retried.
    return res.status(200).json({ received: true, handled: false });
  }

  if (!data.tx_ref) {
    return res.status(200).json({ received: true, handled: false });
  }

  try {
    const result = await confirmPayment(String(data.tx_ref), data.id);
    console.log(
      `Flutterwave webhook ${event} for ${data.tx_ref}: ${result.status}`
    );
    if (result.status === "PENDING" && result.reason && /error/i.test(result.reason)) {
      // Verification call failed (network or Flutterwave error): ask for a retry.
      return res.status(500).end();
    }
    return res.status(200).json({ received: true, status: result.status });
  } catch (error) {
    console.error("Flutterwave webhook processing failed:", error.message);
    return res.status(500).end();
  }
};

// MTN callback: not used for payments yet. Acknowledge without logging the
// request, since it can carry customer details.
exports.handleMtnCallback = (req, res) => {
  res.status(200).send("Callback received");
};
