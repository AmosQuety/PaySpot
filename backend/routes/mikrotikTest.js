// routes/mikrotikTest.js
const express = require("express");
const router = express.Router();
const {
  testConnection,
  getActiveUsers,
} = require("../services/mikrotikService");

/**
 * Test MikroTik connection
 * GET /api/mikrotik/test
 */
router.get("/test", async (req, res) => {
  try {
    console.log("Testing MikroTik connection...");
    const result = await testConnection();

    if (result.success) {
      res.json({
        success: true,
        message: result.message,
        router_identity: result.identity,
        timestamp: new Date().toISOString(),
      });
    } else {
      res.status(500).json({
        success: false,
        message: result.message,
        timestamp: new Date().toISOString(),
      });
    }
  } catch (error) {
    console.error("MikroTik test error:", error);
    res.status(500).json({
      success: false,
      message: "Unexpected error during connection test",
      error: error.message,
      timestamp: new Date().toISOString(),
    });
  }
});

/**
 * Get active hotspot users
 * GET /api/mikrotik/active-users
 */
router.get("/active-users", async (req, res) => {
  try {
    console.log("Fetching active users from MikroTik...");
    const activeUsers = await getActiveUsers();

    res.json({
      success: true,
      message: `Found ${activeUsers.length} active users`,
      active_users: activeUsers,
      count: activeUsers.length,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Error fetching active users:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch active users",
      error: error.message,
      timestamp: new Date().toISOString(),
    });
  }
});

/**
 * Manual user creation test
 * POST /api/mikrotik/test-user
 * Body: { voucherCode: "TEST123", planName: "1 Hour", durationHours: 1, price: 1000, currency: "UGX" }
 */
router.post("/test-user", async (req, res) => {
  try {
    const { voucherCode, planName, durationHours, price, currency } = req.body;

    if (!voucherCode || !planName || !durationHours) {
      return res.status(400).json({
        success: false,
        message:
          "Missing required fields: voucherCode, planName, durationHours",
      });
    }

    // Create a mock voucher object for testing
    const mockVoucher = {
      code: voucherCode,
      Plan: {
        name: planName,
        duration_hours: durationHours,
        price: price || 1000,
        currency: currency || "UGX",
      },
    };

    console.log(`Testing user creation for voucher: ${voucherCode}`);

    // Import here to avoid circular dependency issues
    const { authorizeUserOnMikroTik } = require("../services/mikrotikService");
    const result = await authorizeUserOnMikroTik(mockVoucher);

    res.json({
      success: true,
      message: `Test user ${voucherCode} created successfully on MikroTik`,
      voucher_code: voucherCode,
      plan: mockVoucher.Plan,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Test user creation error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create test user",
      error: error.message,
      timestamp: new Date().toISOString(),
    });
  }
});

module.exports = router;
