const { Plan } = require("../models");

// @desc    Create a new WiFi plan
// @route   POST /api/plans
// @access  Private (for now, we'll assume it's you)
exports.createPlan = async (req, res, next) => {
  try {
    const { name, duration_hours, price } = req.body;

    // Basic validation
    if (!name || !duration_hours || !price) {
      return res
        .status(400)
        .json({ message: "Please provide name, duration_hours, and price" });
    }

    const newPlan = await Plan.create({
      name,
      duration_hours,
      price,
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
