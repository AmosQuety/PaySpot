// routes/admin.js

const express = require("express");
const router = express.Router();
const { Voucher, Plan, Transaction } = require("../models");
const {
  authorizeUserOnMikroTik,
  getActiveUsers,
  removeUserFromMikroTik,
  testConnection,
} = require("../services/mikrotikService");
const { Op } = require("sequelize");

// Simple admin authentication middleware (replace with your actual auth)
const adminAuth = (req, res, next) => {
  const adminPassword =
    req.headers["admin-password"] || req.query.admin_password;
  if (adminPassword !== process.env.ADMIN_PASSWORD) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
};

/**
 * Admin Dashboard - Get system overview
 * GET /api/admin/dashboard
 */
router.get("/dashboard", adminAuth, async (req, res) => {
  try {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const thisWeek = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thisMonth = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);

    // Get statistics
    const stats = {
      total_vouchers: await Voucher.count(),
      active_vouchers: await Voucher.count({
        where: {
          is_used: true,
          payment_status: "completed",
        },
      }),
      pending_activation: await Voucher.count({
        where: { needs_manual_activation: true },
      }),
      failed_payments: await Voucher.count({
        where: { payment_status: "failed" },
      }),
      today_sales: await Voucher.count({
        where: {
          payment_status: "completed",
          activated_at: { [Op.gte]: today },
        },
      }),
      week_sales: await Voucher.count({
        where: {
          payment_status: "completed",
          activated_at: { [Op.gte]: thisWeek },
        },
      }),
      month_sales: await Voucher.count({
        where: {
          payment_status: "completed",
          activated_at: { [Op.gte]: thisMonth },
        },
      }),
    };

    // Get revenue statistics
    const revenueToday = await Voucher.sum("amount_paid", {
      where: {
        payment_status: "completed",
        activated_at: { [Op.gte]: today },
      },
    });

    const revenueWeek = await Voucher.sum("amount_paid", {
      where: {
        payment_status: "completed",
        activated_at: { [Op.gte]: thisWeek },
      },
    });

    const revenueMonth = await Voucher.sum("amount_paid", {
      where: {
        payment_status: "completed",
        activated_at: { [Op.gte]: thisMonth },
      },
    });

    // Try to get active users from MikroTik
    let activeUsers = [];
    let mikrotikStatus = "unknown";
    try {
      activeUsers = await getActiveUsers();
      mikrotikStatus = "connected";
    } catch (error) {
      console.error("Failed to fetch active users:", error);
      mikrotikStatus = "disconnected";
    }

    res.json({
      stats,
      revenue: {
        today: revenueToday || 0,
        week: revenueWeek || 0,
        month: revenueMonth || 0,
      },
      mikrotik: {
        status: mikrotikStatus,
        active_users_count: activeUsers.length,
        active_users: activeUsers,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Dashboard error:", error);
    res.status(500).json({ error: "Failed to load dashboard data" });
  }
});

/**
 * Get vouchers needing manual activation
 * GET /api/admin/manual-activation
 */
router.get("/manual-activation", adminAuth, async (req, res) => {
  try {
    const vouchersNeedingActivation = await Voucher.findAll({
      where: { needs_manual_activation: true },
      include: [{ model: Plan, as: "Plan" }],
      order: [["created_at", "DESC"]],
    });

    res.json({
      count: vouchersNeedingActivation.length,
      vouchers: vouchersNeedingActivation,
    });
  } catch (error) {
    console.error("Manual activation list error:", error);
    res
      .status(500)
      .json({ error: "Failed to fetch vouchers needing activation" });
  }
});

/**
 * Manually activate a voucher on MikroTik
 * POST /api/admin/activate-voucher
 */
router.post("/activate-voucher", adminAuth, async (req, res) => {
  try {
    const { voucherCode } = req.body;

    if (!voucherCode) {
      return res.status(400).json({ error: "Voucher code is required" });
    }

    const voucher = await Voucher.findOne({
      where: { code: voucherCode },
      include: [{ model: Plan, as: "Plan" }],
    });

    if (!voucher) {
      return res.status(404).json({ error: "Voucher not found" });
    }

    if (voucher.is_used && !voucher.needs_manual_activation) {
      return res.status(400).json({ error: "Voucher is already activated" });
    }

    // Try to activate on MikroTik
    await authorizeUserOnMikroTik(voucher);

    // Update voucher status
    await voucher.update({
      is_used: true,
      needs_manual_activation: false,
      activated_at: new Date(),
      error_message: null,
    });

    console.log(`Admin manually activated voucher: ${voucherCode}`);

    res.json({
      success: true,
      message: "Voucher activated successfully",
      voucher_code: voucherCode,
      plan_name: voucher.Plan.name,
    });
  } catch (error) {
    console.error("Manual activation error:", error);
    res.status(500).json({
      error: "Failed to activate voucher",
      details: error.message,
    });
  }
});

/**
 * Get all vouchers with pagination and filtering
 * GET /api/admin/vouchers
 */
router.get("/vouchers", adminAuth, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    const status = req.query.status; // 'active', 'pending', 'failed', 'expired'
    const search = req.query.search; // Search by voucher code

    let whereClause = {};

    // Filter by status
    if (status) {
      switch (status) {
        case "active":
          whereClause = {
            is_used: true,
            payment_status: "completed",
            needs_manual_activation: false,
          };
          break;
        case "pending":
          whereClause = {
            payment_status: "pending",
          };
          break;
        case "failed":
          whereClause = {
            payment_status: "failed",
          };
          break;
        case "manual":
          whereClause = {
            needs_manual_activation: true,
          };
          break;
      }
    }

    // Search by voucher code
    if (search) {
      whereClause.code = { [Op.like]: `%${search}%` };
    }

    const vouchers = await Voucher.findAndCountAll({
      where: whereClause,
      include: [{ model: Plan, as: "Plan" }],
      order: [["created_at", "DESC"]],
      limit,
      offset,
    });

    const totalPages = Math.ceil(vouchers.count / limit);

    res.json({
      vouchers: vouchers.rows,
      pagination: {
        current_page: page,
        total_pages: totalPages,
        total_count: vouchers.count,
        per_page: limit,
      },
    });
  } catch (error) {
    console.error("Vouchers list error:", error);
    res.status(500).json({ error: "Failed to fetch vouchers" });
  }
});

/**
 * Get voucher details by code
 * GET /api/admin/voucher/:code
 */
router.get("/voucher/:code", adminAuth, async (req, res) => {
  try {
    const voucher = await Voucher.findOne({
      where: { code: req.params.code },
      include: [{ model: Plan, as: "Plan" }],
    });

    if (!voucher) {
      return res.status(404).json({ error: "Voucher not found" });
    }

    // Get related transaction
    const transaction = await Transaction.findOne({
      where: { txRef: voucher.transaction_ref },
    });

    res.json({
      voucher,
      transaction,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Voucher details error:", error);
    res.status(500).json({ error: "Failed to fetch voucher details" });
  }
});

/**
 * Test MikroTik connection
 * GET /api/admin/mikrotik/test
 */
router.get("/mikrotik/test", adminAuth, async (req, res) => {
  try {
    const result = await testConnection();
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Connection test failed",
      error: error.message,
    });
  }
});

/**
 * Get active users from MikroTik
 * GET /api/admin/mikrotik/active-users
 */
router.get("/mikrotik/active-users", adminAuth, async (req, res) => {
  try {
    const activeUsers = await getActiveUsers();
    res.json({
      success: true,
      active_users: activeUsers,
      count: activeUsers.length,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: "Failed to fetch active users",
      details: error.message,
    });
  }
});

/**
 * Remove user from MikroTik (for refunds or manual removal)
 * DELETE /api/admin/mikrotik/user/:voucherCode
 */
router.delete("/mikrotik/user/:voucherCode", adminAuth, async (req, res) => {
  try {
    const { voucherCode } = req.params;
    const { reason } = req.body; // Optional reason for removal

    // Find the voucher first
    const voucher = await Voucher.findOne({
      where: { code: voucherCode },
    });

    if (!voucher) {
      return res.status(404).json({ error: "Voucher not found" });
    }

    // Remove from MikroTik
    const removed = await removeUserFromMikroTik(voucherCode);

    if (removed) {
      // Update voucher status
      await voucher.update({
        is_used: false,
        error_message: reason || "Manually removed by admin",
        needs_manual_activation: false,
      });

      console.log(
        `Admin removed user ${voucherCode} from MikroTik. Reason: ${
          reason || "Not specified"
        }`
      );

      res.json({
        success: true,
        message: "User removed successfully",
        voucher_code: voucherCode,
      });
    } else {
      res.json({
        success: false,
        message: "User not found on MikroTik or already removed",
        voucher_code: voucherCode,
      });
    }
  } catch (error) {
    console.error("User removal error:", error);
    res.status(500).json({
      error: "Failed to remove user",
      details: error.message,
    });
  }
});

/**
 * Get sales analytics
 * GET /api/admin/analytics/sales
 */
router.get("/analytics/sales", adminAuth, async (req, res) => {
  try {
    const days = parseInt(req.query.days) || 30;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    // Daily sales data
    const dailySales = await Voucher.findAll({
      attributes: [
        [
          Voucher.sequelize.fn("DATE", Voucher.sequelize.col("activated_at")),
          "date",
        ],
        [Voucher.sequelize.fn("COUNT", "*"), "count"],
        [
          Voucher.sequelize.fn("SUM", Voucher.sequelize.col("amount_paid")),
          "revenue",
        ],
      ],
      where: {
        payment_status: "completed",
        activated_at: { [Op.gte]: startDate },
      },
      group: [
        Voucher.sequelize.fn("DATE", Voucher.sequelize.col("activated_at")),
      ],
      order: [
        [
          Voucher.sequelize.fn("DATE", Voucher.sequelize.col("activated_at")),
          "ASC",
        ],
      ],
    });

    // Plan popularity
    const planPopularity = await Voucher.findAll({
      attributes: [
        "plan_id",
        [Voucher.sequelize.fn("COUNT", "*"), "count"],
        [
          Voucher.sequelize.fn("SUM", Voucher.sequelize.col("amount_paid")),
          "revenue",
        ],
      ],
      include: [{ model: Plan, as: "Plan", attributes: ["name", "price"] }],
      where: {
        payment_status: "completed",
        activated_at: { [Op.gte]: startDate },
      },
      group: ["plan_id", "Plan.id"],
      order: [[Voucher.sequelize.fn("COUNT", "*"), "DESC"]],
    });

    res.json({
      period: `${days} days`,
      daily_sales: dailySales,
      plan_popularity: planPopularity,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Analytics error:", error);
    res.status(500).json({ error: "Failed to fetch analytics data" });
  }
});

/**
 * Export vouchers data (CSV format)
 * GET /api/admin/export/vouchers
 */
router.get("/export/vouchers", adminAuth, async (req, res) => {
  try {
    const startDate = req.query.start_date;
    const endDate = req.query.end_date;

    let whereClause = {};
    if (startDate && endDate) {
      whereClause.activated_at = {
        [Op.between]: [new Date(startDate), new Date(endDate)],
      };
    }

    const vouchers = await Voucher.findAll({
      where: whereClause,
      include: [{ model: Plan, as: "Plan" }],
      order: [["created_at", "DESC"]],
    });

    // Convert to CSV format
    const csvHeader =
      "Voucher Code,Plan Name,Price,Currency,Status,Activated At,Payment Status,Amount Paid,Created At\n";
    const csvRows = vouchers
      .map((v) => {
        return [
          v.code,
          v.Plan?.name || "N/A",
          v.Plan?.price || 0,
          v.Plan?.currency || "UGX",
          v.is_used ? "Active" : "Inactive",
          v.activated_at || "N/A",
          v.payment_status,
          v.amount_paid || 0,
          v.created_at,
        ].join(",");
      })
      .join("\n");

    const csvContent = csvHeader + csvRows;

    res.setHeader("Content-Type", "text/csv");
    res.setHeader(
      "Content-Disposition",
      "attachment; filename=vouchers-export.csv"
    );
    res.send(csvContent);
  } catch (error) {
    console.error("Export error:", error);
    res.status(500).json({ error: "Failed to export data" });
  }
});

module.exports = router;
