// controllers/webhookController.js

const Queue = require("bull"); // For asynchronous processing (install bull: npm install bull)
const { v4: uuidv4 } = require("uuid"); // For generating unique IDs (install uuid: npm install uuid)
const { Transaction, Voucher, Plan } = require("../models"); // Include Voucher and Plan models
const { authorizeUserOnMikroTik } = require("../services/mikrotikService"); // Import MikroTik service
const crypto = require("crypto");
const axios = require("axios");

// Configure Bull queue (Redis must be running)
const webhookQueue = new Queue("flutterwave-webhooks", {
  redis: {
    host: process.env.REDIS_HOST || "127.0.0.1",
    port: process.env.REDIS_PORT || 6379,
  },
});

// Flutterwave Webhook Handler
exports.handleFlutterwaveWebhook = async (req, res) => {
  console.log("--- Flutterwave Webhook Received ---");
  console.log("Headers:", req.headers);
  console.log("Body:", req.body);
  const reqId = uuidv4(); // Unique request ID for logging and tracing
  const startTime = Date.now();

  try {
    console.log(`[${reqId}] Received Flutterwave webhook`);

    // 1. Signature Verification (CRITICAL)
    const signature = req.headers["verif-hash"]; // Or 'signature', check Flutterwave docs
    const secretHash = process.env.FLUTTERWAVE_WEBHOOK_HASH;

    if (!secretHash) {
      console.error(
        `[${reqId}] FLUTTERWAVE_WEBHOOK_HASH is not defined in environment variables.`
      );
      return res
        .status(500)
        .send("Internal server error: Webhook misconfigured");
    }

    if (!signature) {
      console.warn(`[${reqId}] No signature provided in the webhook request.`);
      return res.status(400).send("No signature provided");
    }

    const hash = crypto
      .createHmac("sha256", secretHash)
      .update(JSON.stringify(req.body))
      .digest("hex");

    if (hash !== signature) {
      console.warn(
        `[${reqId}] Invalid webhook signature. Expected ${hash}, got ${signature}`
      );
      return res.status(400).send("Invalid signature");
    }

    console.log(`[${reqId}] Webhook signature verified`);

    // 2. Add to Queue for Asynchronous Processing
    console.log(`[${reqId}] Adding webhook to queue...`);
    await webhookQueue.add(
      {
        reqId: reqId,
        payload: req.body,
      },
      {
        jobId: reqId, // Use the request ID as the job ID for idempotency
        removeOnComplete: true, // Clean up completed jobs
        removeOnFail: 5, // Keep up to 5 failed jobs for debugging
      }
    );

    console.log(`[${reqId}] Webhook added to queue successfully`);

    // 3. Respond Immediately (200 OK)
    res.status(200).end(); // Acknowledge receipt immediately

    const duration = Date.now() - startTime;
    console.log(
      `[${reqId}] Webhook handler completed in ${duration}ms (enqueued)`
    );
  } catch (error) {
    console.error(`[${reqId}] ERROR in webhook handler:`, error);
    // Still respond with 200 to prevent retries but log the error!
    res.status(200).end();
  }
};

// MTN Callback Handler
exports.handleMtnCallback = (req, res) => {
  console.log("--- MTN Callback Received ---");
  console.log("Headers:", req.headers);
  console.log("Body:", req.body);
  console.log("---------------------------");
  // We send a 200 OK to MTN to let them know we received it.
  res.status(200).send("Callback received");
};

// Voucher Login Handler (NEW)
exports.handleVoucherLogin = async (req, res) => {
  const reqId = uuidv4();
  const { voucherCode } = req.body;

  try {
    console.log(`[${reqId}] Processing voucher login for code: ${voucherCode}`);

    if (!voucherCode) {
      return res.status(400).json({
        success: false,
        message: "Voucher code is required",
      });
    }

    // Find the voucher with associated plan
    const voucher = await Voucher.findOne({
      where: {
        code: voucherCode,
        is_used: true, // Must be activated
        payment_status: "completed",
      },
      include: [{ model: Plan, as: "Plan" }],
    });

    if (!voucher) {
      console.warn(`[${reqId}] Invalid voucher code attempted: ${voucherCode}`);
      return res.status(404).json({
        success: false,
        message: "Invalid or inactive voucher code",
      });
    }

    // Check if voucher has expired
    const now = new Date();
    const activatedAt = new Date(voucher.activated_at);
    const expiresAt = new Date(
      activatedAt.getTime() + voucher.Plan.duration_hours * 60 * 60 * 1000
    );

    if (now > expiresAt) {
      console.warn(`[${reqId}] Expired voucher attempted: ${voucherCode}`);
      return res.status(400).json({
        success: false,
        message: "Voucher has expired",
      });
    }

    // Authorize user on MikroTik
    try {
      await authorizeUserOnMikroTik(voucher);

      // Calculate remaining time
      const remainingMs = expiresAt.getTime() - now.getTime();
      const remainingHours = Math.ceil(remainingMs / (1000 * 60 * 60));

      console.log(`[${reqId}] Voucher login successful for: ${voucherCode}`);

      res.json({
        success: true,
        message: "Login successful",
        voucher_code: voucherCode,
        plan_name: voucher.Plan.name,
        remaining_hours: remainingHours,
        expires_at: expiresAt.toISOString(),
      });
    } catch (mikrotikError) {
      console.error(
        `[${reqId}] MikroTik login authorization failed:`,
        mikrotikError
      );
      res.status(500).json({
        success: false,
        message: "Router connection failed. Please try again.",
        error: mikrotikError.message,
      });
    }
  } catch (error) {
    console.error(`[${reqId}] Voucher login error:`, error);
    res.status(500).json({
      success: false,
      message: "Login failed",
      error: error.message,
    });
  }
};

// Queue Processor (ENHANCED with MikroTik Integration)
webhookQueue.process(async (job, done) => {
  const { reqId, payload } = job.data;
  const startTime = Date.now();

  try {
    console.log(`[${reqId}] Processing webhook job from queue...`);
    const eventType = payload.event; // Check Flutterwave documentation for event types

    if (!eventType) {
      console.warn(
        `[${reqId}] Webhook payload missing 'event' field. Payload:`,
        payload
      );
      return done(new Error("Missing 'event' field in webhook payload"));
    }

    console.log(`[${reqId}] Event type: ${eventType}`);

    // 4. Idempotency Check (Prevent Duplicate Processing)
    const transactionId = payload.data.id; // Or flw_ref, tx_ref - check Flutterwave structure

    if (!transactionId) {
      console.warn(
        `[${reqId}] Webhook payload missing transaction ID. Payload:`,
        payload
      );
      return done(new Error("Missing transaction ID in webhook payload"));
    }

    const existingTransaction = await Transaction.findOne({
      where: {
        transactionId: transactionId,
        gateway: "flutterwave",
      },
    });

    if (existingTransaction) {
      console.warn(
        `[${reqId}] Transaction already processed. Transaction ID: ${transactionId}`
      );
      return done(); // Not an error - we've already handled it. Crucial for idempotency!
    }

    // 5. Process the Event Based on Type
    switch (eventType) {
      case "charge.completed": // Updated to match voucher system
      case "charge.success":
        console.log(`[${reqId}] Processing charge success event`);
        await processSuccessfulCharge(reqId, payload);
        break;

      case "transfer.success":
        console.log(`[${reqId}] Processing transfer.success event`);
        await processSuccessfulTransfer(reqId, payload);
        break;

      case "charge.failed":
      case "transaction.failed":
        console.log(`[${reqId}] Processing transaction failed event`);
        await processFailedTransaction(reqId, payload);
        break;

      // Add more cases for other event types you want to handle
      default:
        console.warn(`[${reqId}] Unhandled event type: ${eventType}`);
        return done(); // Not an error, but log it.
    }

    const duration = Date.now() - startTime;
    console.log(
      `[${reqId}] Webhook job completed successfully in ${duration}ms`
    );
    done(); // Acknowledge successful completion of the job
  } catch (error) {
    console.error(`[${reqId}] ERROR processing webhook job:`, error);
    done(error); // Important: Pass the error to `done()` so Bull knows the job failed and can retry
  }
});

// ENHANCED: Process Successful Charge with MikroTik Integration
async function processSuccessfulCharge(reqId, payload) {
  try {
    console.log(`[${reqId}] Verifying transaction with Flutterwave API...`);
    const secretKey = process.env.FLUTTERWAVE_SECRET_KEY;
    const transactionId = payload.data.id;
    const txRef = payload.data.tx_ref; // Transaction reference for voucher lookup

    // Verify transaction with Flutterwave
    const verificationResponse = await axios.get(
      `https://api.flutterwave.com/v3/transactions/${transactionId}/verify`,
      {
        headers: {
          Authorization: `Bearer ${secretKey}`,
        },
      }
    );

    if (verificationResponse.data.status !== "success") {
      throw new Error(
        `[${reqId}] Transaction verification failed. Flutterwave status: ${verificationResponse.data.status}`
      );
    }
    console.log(
      `[${reqId}] Transaction verified successfully from Flutterwave`
    );

    // Create transaction record in database
    console.log(`[${reqId}] Creating transaction record in database...`);
    await Transaction.create({
      transactionId: payload.data.id,
      amount: payload.data.amount,
      currency: payload.data.currency,
      customerName: payload.data.customer.name,
      customerEmail: payload.data.customer.email,
      status: payload.data.status,
      gateway: "flutterwave",
      txRef: txRef, // Store tx_ref for voucher linking
    });

    // VOUCHER SYSTEM INTEGRATION
    if (txRef) {
      console.log(`[${reqId}] Looking up voucher for tx_ref: ${txRef}`);

      // Find the voucher by transaction reference
      const voucher = await Voucher.findOne({
        where: { transaction_ref: txRef },
        include: [{ model: Plan, as: "Plan" }],
      });

      if (voucher) {
        console.log(`[${reqId}] Found voucher: ${voucher.code}`);

        // Check if voucher is already activated
        if (voucher.is_used) {
          console.log(
            `[${reqId}] Voucher ${voucher.code} already activated. Skipping.`
          );
          return;
        }

        try {
          // MIKROTIK INTEGRATION - This is the key enhancement!
          console.log(
            `[${reqId}] Authorizing user on MikroTik for voucher: ${voucher.code}`
          );
          await authorizeUserOnMikroTik(voucher);

          // Mark voucher as used and update payment details
          await voucher.update({
            is_used: true,
            payment_status: "completed",
            flutterwave_transaction_id: transactionId,
            activated_at: new Date(),
            amount_paid: payload.data.amount,
            currency_paid: payload.data.currency,
          });

          console.log(
            `[${reqId}] SUCCESS: Voucher ${voucher.code} activated and user authorized on MikroTik`
          );
        } catch (mikrotikError) {
          console.error(
            `[${reqId}] MikroTik authorization failed:`,
            mikrotikError
          );

          // Update voucher with error status but don't mark as used
          await voucher.update({
            payment_status: "completed",
            flutterwave_transaction_id: transactionId,
            amount_paid: payload.data.amount,
            currency_paid: payload.data.currency,
            error_message: mikrotikError.message,
            needs_manual_activation: true, // Flag for admin to manually activate
          });

          // Log critical error for manual intervention
          console.error(
            `[${reqId}] CRITICAL: Payment successful but MikroTik activation failed for voucher ${voucher.code}`
          );

          // Don't throw error here - payment was successful, just router activation failed
          // This prevents infinite retries for router connectivity issues
        }
      } else {
        console.warn(
          `[${reqId}] No voucher found for transaction reference: ${txRef}`
        );
      }
    }

    console.log(`[${reqId}] Charge processing completed successfully`);
  } catch (error) {
    console.error(
      `[${reqId}] Transaction verification with Flutterwave API failed:`,
      error
    );
    throw error; // Re-throw error to queue for retry
  }
}

async function processSuccessfulTransfer(reqId, payload) {
  // Implement your transfer processing logic here
  console.log(`[${reqId}] Processing successful transfer:`, payload);

  // Create transaction record in database
  console.log(`[${reqId}] Creating transaction record in database...`);
  await Transaction.create({
    transactionId: payload.data.id,
    amount: payload.data.amount,
    currency: payload.data.currency,
    customerName: payload.data.account_name,
    customerEmail: payload.data.account_number,
    status: payload.data.status,
    gateway: "flutterwave",
  });

  console.log(`[${reqId}] Transfer processing completed`);
}

async function processFailedTransaction(reqId, payload) {
  console.log(`[${reqId}] Processing failed transaction:`, payload);
  const txRef = payload.data.tx_ref;

  // Create transaction record in database
  console.log(`[${reqId}] Creating failed transaction record in database...`);
  await Transaction.create({
    transactionId: payload.data.id,
    amount: payload.data.amount,
    currency: payload.data.currency,
    customerName: payload.data.customer?.name || "Unknown",
    customerEmail: payload.data.customer?.email || "Unknown",
    status: payload.data.status,
    gateway: "flutterwave",
    txRef: txRef,
  });

  // Update voucher status if exists
  if (txRef) {
    const voucher = await Voucher.findOne({
      where: { transaction_ref: txRef },
    });

    if (voucher) {
      await voucher.update({
        payment_status: "failed",
        flutterwave_transaction_id: payload.data.id,
        error_message: payload.data.processor_response || "Payment failed",
      });
      console.log(
        `[${reqId}] Updated voucher ${voucher.code} status to failed`
      );
    }
  }

  console.log(`[${reqId}] Failed transaction processing completed`);
}

// Error handling for queue processor
webhookQueue.on("failed", (jobId, err) => {
  console.error(`Job ${jobId} failed with error:`, err);
});

// Queue monitoring (optional but useful)
webhookQueue.on("completed", (job) => {
  console.log(`Job ${job.id} completed successfully`);
});

webhookQueue.on("stalled", (job) => {
  console.warn(`Job ${job.id} stalled and will be retried`);
});

module.exports = {
  handleFlutterwaveWebhook: exports.handleFlutterwaveWebhook,
  handleMtnCallback: exports.handleMtnCallback,
  handleVoucherLogin: exports.handleVoucherLogin,
};
