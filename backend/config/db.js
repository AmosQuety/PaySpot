const { Sequelize } = require("sequelize");
require("dotenv").config();

// Defaults let the app start with a local SQLite file when no DB settings are given.
const sequelize = new Sequelize({
  dialect: process.env.DB_DIALECT || "sqlite",
  storage: process.env.DB_STORAGE || "./payspot.sqlite",
  logging: process.env.DB_LOGGING === "true" ? console.log : false,
});

const connectDB = async () => {
  await sequelize.authenticate();
};

module.exports = { sequelize, connectDB };
