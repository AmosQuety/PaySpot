const { DataTypes } = require("sequelize");
const { sequelize, connectDB } = require("../config/db");

// Plan, User and Order call sequelize.define themselves.
const User = require("./user.model");
const Plan = require("./plan.model");
const Order = require("./order.model");

// Voucher and Transaction are written as factories, so they must be initialised.
const Voucher = require("./voucher.model")(sequelize, DataTypes);
const Transaction = require("./transaction.model")(sequelize, DataTypes);

// Relationships. The aliases match the names the controllers use in `include`.
Plan.hasMany(Voucher, { foreignKey: "plan_id", as: "vouchers" });
Voucher.belongsTo(Plan, { foreignKey: "plan_id", as: "Plan" });

Voucher.hasMany(Transaction, { foreignKey: "voucher_id", as: "transactions" });
Transaction.belongsTo(Voucher, { foreignKey: "voucher_id", as: "Voucher" });

/**
 * Connect to the database and create any missing tables.
 * `sync()` never drops or alters existing tables.
 */
const initializeDB = async () => {
  await connectDB();
  await sequelize.sync();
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
