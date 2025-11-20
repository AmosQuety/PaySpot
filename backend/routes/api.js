// routes/api.js
const express = require("express");
const router = express.Router();

const planController = require("../controllers/planController");
const paymentController = require("../controllers/paymentController");
const voucherController = require("../controllers/voucherController");
const webhookRoutes = require("./routes/webhooks");
const adminRoutes = require("./routes/admin");
const mikrotikTestRoutes = require("./routes/mikrotikTest"); // Optional

// Add routes
app.use("/api/webhooks", webhookRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/mikrotik", mikrotikTestRoutes);

// Plan routes
router.post("/plans", planController.createPlan);
router.get("/plans", planController.getPlans);

// Payment routes
router.post("/payment/initiate", (req, res, next) =>
  paymentController.initiatePayment(req, res, next)
);
router.post("/payment/card/initiate", (req, res, next) =>
  paymentController.initiateCardPayment(req, res, next)
);
router.get("/payment/status/:transactionId", (req, res, next) =>
  paymentController.getPaymentStatus(req, res, next)
);

// Voucher routes
router.post(
  "/vouchers/login",
  voucherController.voucherLoginLimiter,
  voucherController.loginWithVoucher
);
router.post("/vouchers/update-phone", voucherController.updateVoucherPhone);

module.exports = router;
