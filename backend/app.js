// 1. Load environment variables first
const dotenv = require("dotenv");
dotenv.config();

// 2. Import dependencies
const express = require("express");
const path = require("path");
const logger = require("morgan");
const apiRouter = require("./routes/api");
const webhookController = require("./controllers/webhookController");

// 3. Create the Express app. The database is connected in bin/www (or by the
//    tests), so requiring this file has no side effects.
const app = express();

// Behind a proxy, use the client's real IP for rate limiting.
if (process.env.TRUST_PROXY) {
  app.set("trust proxy", Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY);
}

// 4. Middleware
if (process.env.NODE_ENV !== "test") {
  app.use(logger("dev"));
}
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 5. View engine (Pug)
app.set("views", path.join(__dirname, "views"));
app.set("view engine", "pug");

// 6. Routes
app.use("/api", apiRouter);

// Older webhook paths, kept so existing dashboard settings keep working.
app.post("/webhooks/flutterwave", webhookController.handleFlutterwaveWebhook);
app.post("/webhook/mtn-payment-status", webhookController.handleMtnCallback);

// 7. 404
app.use((req, res) => {
  res.status(404).json({ message: "Not found" });
});

// 8. Error handler. Details stay in the server log, not in the response.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err.stack || err);
  res.status(500).json({ message: "Something went wrong" });
});

module.exports = app;
