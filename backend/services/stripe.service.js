// services/stripe.service.js

const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);

/**
 * Creates a Stripe Checkout Session.
 * @param {object} plan - The WiFi plan object from our database.
 * @param {number} transactionId - The ID of the transaction we created in our database.
 * @returns {object} The Stripe Checkout Session object.
 */
const createCheckoutSession = async (plan, transactionId) => {
  // The domain of our frontend. We need this for the success/cancel URLs.
  // In a real deployment, this would come from the .env file (e.g., https://payspot.ug)
  const frontendDomain = "http://localhost:5173";

  try {
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      mode: "payment", // We are accepting a one-time payment

      // Information about the item being purchased
      line_items: [
        {
          price_data: {
            currency: "ugx", // Stripe supports UGX!
            product_data: {
              name: plan.name,
              description: `Internet access for ${plan.duration_hours} hours.`,
            },
            unit_amount: plan.price * 100, // Stripe requires the amount in the smallest currency unit (cents)
          },
          quantity: 1,
        },
      ],

      // We pass our internal transactionId in the metadata.
      // This is CRITICAL for linking the Stripe payment back to our user.
      metadata: {
        local_transaction_id: transactionId,
      },

      // URLs where Stripe will redirect the user after the transaction
      success_url: `${frontendDomain}/payment-success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${frontendDomain}/payment-cancelled`,
    });

    return session;
  } catch (error) {
    console.error("Error creating Stripe Checkout Session:", error);
    throw new Error("Could not create Stripe session.");
  }
};

/**
 * Retrieves a Stripe Checkout Session by its ID.
 * @param {string} sessionId - The ID of the Stripe Checkout Session.
 * @returns {object} The Stripe Checkout Session object.
 */
const retrieveCheckoutSession = async (sessionId) => {
  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    return session;
  } catch (error) {
    console.error("Error retrieving Stripe Checkout Session:", error);
    throw new Error("Could not retrieve Stripe session.");
  }
};

module.exports = {
  createCheckoutSession,
  retrieveCheckoutSession,
};
