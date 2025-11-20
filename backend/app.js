// 1. Load Environment Variables FIRST
const dotenv = require("dotenv");
dotenv.config();

// 2. Import Dependencies
const express = require("express");
const path = require("path");
const logger = require("morgan");
const { initializeDB } = require("./models");
const apiRouter = require("./routes/api");
const webhookController = require("./controllers/webhookController"); // Import webhook controller

// 3. Initialize Express App
const app = express();

// 4. Initialize Database Connection
initializeDB();

// 5. Configure Middleware (in the correct order)
app.use(logger("dev")); // For logging requests
app.use(express.json()); // To parse JSON request bodies
app.use(express.urlencoded({ extended: true })); // To parse URL-encoded bodies

// 6. Configure View Engine (Pug)
app.set("views", path.join(__dirname, "views"));
app.set("view engine", "pug");

// 7. Define Routes
// app.use("/", indexRouter); // Use the routes defined in routes/index.js
// app.use("/users", userRouter); // Use the routes defined in routes/user.js

// Import and use our new API routes
app.use("/api", apiRouter);

// Webhook routes are now handled by the webhookController
app.post("/webhooks/flutterwave", webhookController.handleFlutterwaveWebhook); // Route to webhookController
app.post("/webhook/mtn-payment-status", webhookController.handleMtnCallback); // Route to webhookController

// 8. Handle 404 Not Found Errors
app.use((req, res, next) => {
  res.status(404).send("Sorry, can't find that!");
});

// 9. Generic Error Handler
// (This will catch errors from anywhere in the app)
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).send("Something broke!");
});

// 10. Export the app
module.exports = app;
