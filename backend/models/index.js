const { sequelize, connectDB } = require("../config/db");
const User = require("./user.model"); // Define User first
const Plan = require("./plan.model");
const Voucher = require("./voucher.model");
const Transaction = require("./transaction.model");
const Order = require("./order.model"); // Then Order

// Define the relationships between tables
Plan.hasMany(Voucher, { foreignKey: "plan_id" });
Voucher.belongsTo(Plan, { foreignKey: "plan_id" });

Voucher.hasOne(Transaction, { foreignKey: "voucher_id" });
Transaction.belongsTo(Voucher, { foreignKey: "voucher_id" });

User.hasMany(Order, { foreignKey: "user_id" });
Order.belongsTo(User, { foreignKey: "user_id" });

// A function to initialize the database
const initializeDB = async () => {
  try {
    await connectDB();
    // This looks at all your models and creates the tables if they don't exist
    // await sequelize.sync({ alter: true }); // Use { force: true } to drop and re-create tables
    console.log("All models were synchronized successfully.");
  } catch (error) {
    console.error("Failed to synchronize database:", error);
    process.exit(1);
  }
};

module.exports = {
  sequelize,
  initializeDB,
  Plan,
  Voucher,
  Transaction,
  Order,
  User,
};
