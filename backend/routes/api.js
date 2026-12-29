// routes/api.js
const express = require("express");
const router = express.Router();

const planController = require("../controllers/planController");
const paymentController = require("../controllers/paymentController");
const voucherController = require("../controllers/voucherController");
const webhookRoutes = require("./webhooks");
const adminRoutes = require("./admin");
const adminAuth = require("../middleware/adminAuth");

router.use("/webhooks", webhookRoutes);
router.use("/admin", adminRoutes);

// Plan routes: anyone can list plans, only the admin can create them.
router.get("/plans", planController.getPlans);
router.post("/plans", adminAuth, planController.createPlan);

// Payment routes
router.get("/payment/methods", paymentController.getPaymentMethods);
router.post("/payment/initiate", paymentController.initiatePayment);
router.post("/payment/card/initiate", paymentController.initiateCardPayment);
router.get("/payment/status/:transactionId", paymentController.getPaymentStatus);
router.get("/payment/callback", paymentController.handleCallback);

// Voucher routes
router.post(
  "/vouchers/login",
  voucherController.voucherLoginLimiter,
  voucherController.loginWithVoucher
);
router.post("/vouchers/update-phone", voucherController.updateVoucherPhone);

module.exports = router;
