// user.model.js
const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db"); // Import your database connection

const User = sequelize.define(
  "User",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    username: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true, // Enforce unique usernames
    },
    email: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true, // Enforce unique emails
      validate: {
        isEmail: true, // Basic email validation
      },
    },
    password: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    // Add other fields like firstName, lastName, etc. as needed
    firstName: {
      type: DataTypes.STRING,
    },
    lastName: {
      type: DataTypes.STRING,
    },
    phoneNumber: {
      type: DataTypes.STRING,
    },
    // Timestamps (createdAt, updatedAt) are added by default
  },
  {
    tableName: "users", // Explicitly set the table name
    // Add any model-specific options here
  }
);

module.exports = User;
