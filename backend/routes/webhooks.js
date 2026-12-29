// routes/webhooks.js
const express = require("express");
const router = express.Router();
const {
  handleFlutterwaveWebhook,
  handleMtnCallback,
} = require("../controllers/webhookController");

// POST /api/webhooks/flutterwave — set this URL in the Flutterwave dashboard.
router.post("/flutterwave", handleFlutterwaveWebhook);

// POST /api/webhooks/mtn
router.post("/mtn", handleMtnCallback);

// GET /api/webhooks/health
router.get("/health", (req, res) => {
  res.json({ status: "healthy", timestamp: new Date().toISOString() });
});

module.exports = router;
