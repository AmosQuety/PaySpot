const { Plan } = require("../models");

// @desc    Create a new WiFi plan
// @route   POST /api/plans
// @access  Admin (admin-password header)
exports.createPlan = async (req, res, next) => {
  try {
    const { name, duration_hours, price, currency = "UGX" } = req.body;
    const hours = Number(duration_hours);
    const amount = Number(price);

    if (
      typeof name !== "string" ||
      !name.trim() ||
      !Number.isInteger(hours) ||
      hours <= 0 ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      !/^[A-Z]{3}$/.test(String(currency))
    ) {
      return res.status(400).json({
        message:
          "Please provide a name, a whole number of duration_hours above 0, a price above 0 and a 3-letter currency",
      });
    }

    const newPlan = await Plan.create({
      name: name.trim(),
      duration_hours: hours,
      price: amount,
      currency: String(currency),
    });

    res.status(201).json({
      message: "Plan created successfully!",
      plan: newPlan,
    });
  } catch (error) {
    next(error); // Pass the error to our generic error handler in app.js
  }
};

// @desc    Get all WiFi plans
// @route   GET /api/plans
// @access  Public
exports.getPlans = async (req, res, next) => {
  try {
    const plans = await Plan.findAll({
      order: [["price", "ASC"]], // Order the plans by price, from cheapest to most expensive
    });

    res.status(200).json(plans);
  } catch (error) {
    next(error); // Pass errors to the global error handler
  }
};
