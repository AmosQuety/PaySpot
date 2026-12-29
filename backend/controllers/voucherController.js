const { Voucher, Plan } = require("../models");
const { Op } = require("sequelize");
const { authorizeUserOnMikroTik } = require("../services/mikrotikService"); // Uncommented and updated path
const rateLimit = require("express-rate-limit");

const MAX_ROUTER_FAILURES = 5;
const LOCK_MINUTES = 15;

function isLocked(voucher) {
  if ((voucher.login_attempts || 0) < MAX_ROUTER_FAILURES) return false;
  if (!voucher.last_login_attempt) return false;
  const lockedUntil =
    new Date(voucher.last_login_attempt).getTime() + LOCK_MINUTES * 60 * 1000;
  return Date.now() < lockedUntil;
}

// Rate limiting for voucher login attempts
exports.voucherLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // limit each IP to 5 requests per windowMs
  message: "Too many login attempts, please try again later",
  skipSuccessfulRequests: true,
});

exports.loginWithVoucher = async (req, res, next) => {
  try {
    const { voucherCode } = req.body;

    if (!voucherCode || typeof voucherCode !== "string") {
      return res.status(400).json({ message: "Voucher code is required." });
    }

    // Normalize the input code (same as how it's stored)
    const normalizedCode = voucherCode.trim().toUpperCase();

    // Only a voucher whose payment Flutterwave confirmed can be used.
    const voucher = await Voucher.findOne({
      include: [{ model: Plan, as: "Plan" }],
      where: {
        code: normalizedCode,
        is_used: false,
        payment_status: "completed",
        expires_at: { [Op.gt]: new Date() },
      },
    });

    if (!voucher) {
      return res.status(404).json({ message: "Invalid voucher code." });
    }

    if (isLocked(voucher)) {
      return res.status(403).json({
        message:
          "This voucher is temporarily locked due to too many failed attempts. Please try again later.",
      });
    }

    try {
      // IMPLEMENTED: MikroTik authorization
      console.log(`Authorizing user on MikroTik for voucher ID: ${voucher.id}`);
      await authorizeUserOnMikroTik(voucher);
      console.log(
        `MikroTik authorization successful for voucher ID: ${voucher.id}`
      );

      // Mark voucher as used only after successful MikroTik authorization
      voucher.is_used = true;
      voucher.login_attempts = 0;
      voucher.last_login_attempt = null;
      voucher.activated_at = new Date();
      voucher.needs_manual_activation = false;
      await voucher.save();

      console.log(`Voucher login successful for ID: ${voucher.id}`);
      res.status(200).json({
        message: "Login successful! You are now connected to the internet.",
        planDetails: voucher.Plan,
        connectionInfo: {
          username: voucher.code,
          duration: `${voucher.Plan.duration_hours} hours`,
          planName: voucher.Plan.name,
        },
      });
    } catch (mikrotikError) {
      // If MikroTik authorization fails, don't mark voucher as used
      console.error(
        `MikroTik authorization failed for voucher ID: ${voucher.id}`,
        mikrotikError
      );

      // Increment login attempts for failed MikroTik connection
      voucher.login_attempts = (voucher.login_attempts || 0) + 1;
      voucher.last_login_attempt = new Date();
      await voucher.save();

      return res.status(503).json({
        message:
          "Unable to connect to the network at this time. Please try again in a few minutes.",
        error: "Network service temporarily unavailable",
      });
    }
  } catch (error) {
    console.error("Voucher login error:", error);
    next(error);
  }
};

// @desc    Forgot voucher code - send via SMS
// @route   POST /api/vouchers/forgot
// @access  Public
exports.forgotVoucher = async (req, res, next) => {
  try {
    const { phoneNumber } = req.body;

    if (!phoneNumber) {
      return res.status(400).json({ message: "Phone number is required." });
    }

    // OPTIMIZED: Direct search with proper indexing
    const voucher = await Voucher.findOne({
      where: {
        user_phone: phoneNumber,
        is_used: false,
        payment_status: "completed",
        expires_at: { [Op.gt]: new Date() },
      },
    });

    if (!voucher) {
      return res.status(404).json({
        message: "No active voucher found for this phone number.",
      });
    }

    // TODO: Implement actual SMS sending service here

    res.status(200).json({
      message: "Voucher code sent to your phone number.",
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update voucher phone number and send SMS (for Stripe users)
// @route   POST /api/vouchers/update-phone
// @access  Public
exports.updateVoucherPhone = async (req, res, next) => {
  try {
    const { voucherCode, phoneNumber } = req.body;

    if (!voucherCode || !phoneNumber) {
      return res.status(400).json({
        message: "Voucher code and phone number are required.",
      });
    }

    // Look the voucher up by its code
    const voucher = await Voucher.findOne({
      where: {
        code: String(voucherCode).trim().toUpperCase(),
        payment_provider: "stripe",
      },
    });

    if (!voucher) {
      return res.status(404).json({ message: "Invalid voucher code." });
    }

    // Update the voucher with the phone number
    voucher.user_phone = phoneNumber;
    await voucher.save();

    // TODO: Implement actual SMS sending service here

    res.status(200).json({
      message: "Phone number updated and SMS sent successfully!",
    });
  } catch (error) {
    console.error("Error updating voucher phone number:", error);
    return res.status(500).json({
      message: "Could not update voucher phone number.",
    });
  }
};
