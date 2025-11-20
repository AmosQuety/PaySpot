const axios = require("axios");
const { v4: uuidv4 } = require("uuid"); // We'll use this for unique request IDs

// This is the base URL for the MTN Sandbox environment
const mtnBaseUrl = "https://sandbox.momodeveloper.mtn.com";

/**
 * Gets an authentication token from the MTN MoMo API.
 * This token is required for all other API requests and lasts for 1 hour.
 */
const getAuthToken = async () => {
  // Get our credentials from the .env file
  const apiUserId = process.env.MTN_API_USER_ID;
  const apiKey = process.env.MTN_API_KEY;
  const subscriptionKey = process.env.MTN_SUBSCRIPTION_KEY;

  // We need to create a "Basic" auth header, which is a base64-encoded string
  // of "apiUserId:apiKey"
  const credentials = Buffer.from(`${apiUserId}:${apiKey}`).toString("base64");

  try {
    const response = await axios({
      method: "post",
      url: `${mtnBaseUrl}/collection/token/`,
      headers: {
        "Ocp-Apim-Subscription-Key": subscriptionKey,
        Authorization: `Basic ${credentials}`,
      },
    });

    console.log("Successfully retrieved MTN Auth Token.");
    return response.data.access_token; // The token we need
  } catch (error) {
    console.error(
      "Error getting MTN Auth Token:",
      error.response ? error.response.data : error.message
    );
    throw new Error("Could not retrieve MTN authentication token.");
  }
};

const requestToPay = async (authToken, phoneNumber, amount, externalId) => {
  const subscriptionKey = process.env.MTN_SUBSCRIPTION_KEY;
  const targetEnvironment = process.env.TARGET_ENVIRONMENT;

  // Each request needs a unique ID, so we generate one
  const referenceId = uuidv4();

  // --- ADD THIS LINE ---
  const callbackUrl = `${process.env.NGROK_HOST}/webhook/mtn-payment-status`;
  console.log("Setting X-Callback-Url header to:", callbackUrl);
  // ---------------------

  try {
    const response = await axios({
      method: "post",
      url: `${mtnBaseUrl}/collection/v1_0/requesttopay`,
      headers: {
        "Ocp-Apim-Subscription-Key": subscriptionKey,
        "X-Reference-Id": referenceId,
        "X-Target-Environment": targetEnvironment,
        Authorization: `Bearer ${authToken}`, // Note: "Bearer" is important!
        "X-Callback-Url": callbackUrl,
      },
      data: {
        amount: amount.toString(), // The amount must be a string
        currency: "EUR",
        externalId: externalId.toString(), // A unique ID from our system
        payer: {
          partyIdType: "MSISDN",
          partyId: phoneNumber,
        },
        payerMessage: "Payment for PaySpot WiFi",
        payeeNote: "Thank you for your payment",
      },
    });

    // MTN returns a 202 Accepted status if the request was successfully received.
    // It does NOT mean the payment is complete yet.
    console.log("MTN Request to Pay sent successfully. Waiting for callback.");
    return { success: true, referenceId: referenceId };
  } catch (error) {
    console.error(
      "Error in MTN Request to Pay:",
      error.response ? error.response.data : error.message
    );
    return {
      success: false,
      error: error.response ? error.response.data : error.message,
    };
  }
};

module.exports = {
  getAuthToken,
  requestToPay,
};
