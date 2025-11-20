require("dotenv").config();

module.exports = {
  development: {
    dialect: process.env.DB_DIALECT || "sqlite",
    storage: process.env.DB_STORAGE || "./database.sqlite",
    logging: console.log,
  },
  test: {
    dialect: process.env.DB_DIALECT || "sqlite",
    storage: process.env.DB_STORAGE_TEST || "./test_database.sqlite",
    logging: false,
  },
  production: {
    dialect: process.env.DB_DIALECT || "sqlite",
    storage: process.env.DB_STORAGE || "./production_database.sqlite",
    logging: false,
  },
};
