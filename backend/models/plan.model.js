const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db"); // We import our connection

const Plan = sequelize.define(
  "Plan",
  {
    // Model attributes are defined here
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false, // This means the column cannot be empty
    },
    duration_hours: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    price: {
      type: DataTypes.DECIMAL(10, 2), // Can store a number up to 10 digits with 2 decimal places
      allowNull: false,
    },
    currency: {
      type: DataTypes.STRING,
      defaultValue: "UGX", // Sets a default value if none is provided
    },
  },
  {
    // Other model options go here
    tableName: "plans", // We explicitly tell Sequelize the table name
  }
);

module.exports = Plan;
