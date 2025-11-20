// routes/webhooks.js

const express = require("express");
const router = express.Router();
const {
  handleFlutterwaveWebhook,
  handleMtnCallback,
  handleVoucherLogin,
} = require("../controllers/webhookController");

// Middleware to parse raw body for webhook signature verification
const rawBodyParser = express.raw({ type: "application/json" });

/**
 * Flutterwave Webhook Endpoint
 * POST /api/webhooks/flutterwave
 *
 * This endpoint receives payment notifications from Flutterwave
 * It processes payments and activates vouchers on MikroTik automatically
 */
router.post("/flutterwave", express.json(), handleFlutterwaveWebhook);

/**
 * MTN Mobile Money Callback Endpoint
 * POST /api/webhooks/mtn
 *
 * This endpoint receives callbacks from MTN Mobile Money
 */
router.post("/mtn", express.json(), handleMtnCallback);

/**
 * Voucher Login Endpoint
 * POST /api/webhooks/voucher-login
 *
 * This endpoint allows users to login with their voucher code
 * It connects them to WiFi through MikroTik
 *
 * Body: { voucherCode: "ABC123" }
 */
router.post("/voucher-login", express.json(), handleVoucherLogin);

/**
 * Health Check Endpoint
 * GET /api/webhooks/health
 *
 * Simple health check for webhook endpoints
 */
router.get("/health", (req, res) => {
  res.json({
    status: "healthy",
    timestamp: new Date().toISOString(),
    endpoints: {
      flutterwave: "/api/webhooks/flutterwave",
      mtn: "/api/webhooks/mtn",
      voucher_login: "/api/webhooks/voucher-login",
    },
  });
});

module.exports = router;
