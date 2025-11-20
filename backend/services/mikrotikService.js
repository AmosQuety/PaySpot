// services/mikrotikService.js
const { RouterOSClient } = require("node-routeros");

// A helper function to format hours into a MikroTik-friendly string (e.g., 168h -> 7d)
const formatUptime = (hours) => {
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const remainingHours = hours % 24;
    return (
      days +
      "d" +
      (remainingHours > 0 ? " " + remainingHours + "h" : "")
    ).trim();
  }
  return `${hours}h`;
};

/**
 * Connects to the MikroTik router and adds a new user to the Hotspot.
 * This function contains the REAL logic.
 * @param {object} voucher - The voucher object from our database, including the associated Plan.
 */
const authorizeUserOnMikroTik = async (voucher) => {
  // We need to fetch the plan details to know the duration
  // The voucher object passed in should have this from the controller
  const plan = voucher.Plan;
  if (!plan) {
    throw new Error(
      `Voucher ${voucher.code} does not have an associated plan.`
    );
  }

  // --- This is where the magic happens ---
  const { MIKROTIK_HOST, MIKROTIK_USER, MIKROTIK_PASS, MIKROTIK_PROFILE } =
    process.env;

  // Validate that all required credentials are set
  if (!MIKROTIK_HOST || !MIKROTIK_USER || !MIKROTIK_PASS || !MIKROTIK_PROFILE) {
    console.error(
      "MikroTik credentials are not fully configured in the .env file."
    );
    // In a real scenario, we don't want to crash, but we can't proceed.
    // We'll log the voucher code for manual addition later.
    console.log(
      `CRITICAL: Failed to authorize user. Voucher Code: ${voucher.code}`
    );
    throw new Error("Server is not configured for MikroTik communication.");
  }

  let client; // Define client outside the try block so it's accessible in finally

  try {
    console.log(
      `Attempting to connect to MikroTik router at ${MIKROTIK_HOST}...`
    );
    client = new RouterOSClient({
      host: MIKROTIK_HOST,
      user: MIKROTIK_USER,
      password: MIKROTIK_PASS,
      port: 8728, // Default API port
      timeout: 10, // Connection timeout in seconds
    });

    await client.connect();
    console.log("Successfully connected to MikroTik router.");

    // Check if user already exists (prevent duplicates)
    const existingUsers = await client.exec([
      "/ip/hotspot/user/print",
      `?name=${voucher.code}`,
    ]);

    if (existingUsers && existingUsers.length > 0) {
      console.log(
        `User ${voucher.code} already exists on MikroTik. Skipping creation.`
      );
      return true;
    }

    const uptimeLimit = formatUptime(plan.duration_hours);
    const comment = `Plan: ${plan.name} | Price: ${plan.price} ${
      plan.currency
    } | Transaction Date: ${new Date().toISOString()}`;

    // The command to add a new user to the Hotspot
    const command = [
      "/ip/hotspot/user/add",
      `=name=${voucher.code}`, // The username is the voucher code
      `=password=${voucher.code}`, // Set the password to the voucher code for simplicity
      `=profile=${MIKROTIK_PROFILE}`, // The user profile for speed limits
      `=limit-uptime=${uptimeLimit}`, // The duration they paid for
      `=comment=${comment}`, // A helpful comment for debugging in WinBox
    ];

    console.log(`Executing command: ${command.join(" ")}`);
    const result = await client.exec(command);

    console.log(
      `SUCCESS: User ${voucher.code} has been created/authorized on the MikroTik.`
    );
    console.log("Command result:", result);
    return true;
  } catch (error) {
    console.error("--- MIKROTIK API ERROR ---");
    console.error(
      `Failed to authorize user ${voucher.code}. Please check connection details and router logs.`
    );
    console.error("Error details:", error);
    // Re-throw the error so the calling function knows it failed
    throw new Error(
      `Failed to communicate with the MikroTik router: ${error.message}`
    );
  } finally {
    // CRITICAL: Always ensure the connection is closed, whether it succeeded or failed.
    if (client && client.connected) {
      console.log("Closing MikroTik connection.");
      try {
        await client.close();
      } catch (closeError) {
        console.warn("Error closing MikroTik connection:", closeError.message);
      }
    }
  }
};

/**
 * Get active hotspot users from MikroTik
 * Useful for admin dashboard to see who's currently online
 */
const getActiveUsers = async () => {
  const { MIKROTIK_HOST, MIKROTIK_USER, MIKROTIK_PASS } = process.env;

  if (!MIKROTIK_HOST || !MIKROTIK_USER || !MIKROTIK_PASS) {
    throw new Error("MikroTik credentials are not configured.");
  }

  let client;

  try {
    client = new RouterOSClient({
      host: MIKROTIK_HOST,
      user: MIKROTIK_USER,
      password: MIKROTIK_PASS,
      port: 8728,
      timeout: 10,
    });

    await client.connect();
    console.log("Connected to MikroTik for user status check.");

    // Get active hotspot sessions
    const activeSessions = await client.exec(["/ip/hotspot/active/print"]);

    return activeSessions || [];
  } catch (error) {
    console.error("Error fetching active users from MikroTik:", error);
    throw new Error(`Failed to get active users: ${error.message}`);
  } finally {
    if (client && client.connected) {
      try {
        await client.close();
      } catch (closeError) {
        console.warn("Error closing MikroTik connection:", closeError.message);
      }
    }
  }
};

/**
 * Remove a user from MikroTik hotspot (useful for refunds or manual removal)
 */
const removeUserFromMikroTik = async (voucherCode) => {
  const { MIKROTIK_HOST, MIKROTIK_USER, MIKROTIK_PASS } = process.env;

  if (!MIKROTIK_HOST || !MIKROTIK_USER || !MIKROTIK_PASS) {
    throw new Error("MikroTik credentials are not configured.");
  }

  let client;

  try {
    client = new RouterOSClient({
      host: MIKROTIK_HOST,
      user: MIKROTIK_USER,
      password: MIKROTIK_PASS,
      port: 8728,
      timeout: 10,
    });

    await client.connect();
    console.log(`Connected to MikroTik to remove user ${voucherCode}.`);

    // Find the user first
    const users = await client.exec([
      "/ip/hotspot/user/print",
      `?name=${voucherCode}`,
    ]);

    if (!users || users.length === 0) {
      console.log(`User ${voucherCode} not found on MikroTik.`);
      return false;
    }

    // Remove the user using their ID
    const userId = users[0][".id"];
    await client.exec(["/ip/hotspot/user/remove", `=.id=${userId}`]);

    console.log(`SUCCESS: User ${voucherCode} removed from MikroTik.`);
    return true;
  } catch (error) {
    console.error(`Error removing user ${voucherCode} from MikroTik:`, error);
    throw new Error(`Failed to remove user: ${error.message}`);
  } finally {
    if (client && client.connected) {
      try {
        await client.close();
      } catch (closeError) {
        console.warn("Error closing MikroTik connection:", closeError.message);
      }
    }
  }
};

/**
 * Test connection to MikroTik router
 * Useful for setup verification
 */
const testConnection = async () => {
  const { MIKROTIK_HOST, MIKROTIK_USER, MIKROTIK_PASS } = process.env;

  if (!MIKROTIK_HOST || !MIKROTIK_USER || !MIKROTIK_PASS) {
    return {
      success: false,
      message: "MikroTik credentials are not configured in .env file",
    };
  }

  let client;

  try {
    client = new RouterOSClient({
      host: MIKROTIK_HOST,
      user: MIKROTIK_USER,
      password: MIKROTIK_PASS,
      port: 8728,
      timeout: 5,
    });

    await client.connect();

    // Test with a simple command
    const identity = await client.exec(["/system/identity/print"]);

    return {
      success: true,
      message: `Successfully connected to MikroTik router`,
      identity: identity[0]?.name || "Unknown",
    };
  } catch (error) {
    return {
      success: false,
      message: `Connection failed: ${error.message}`,
    };
  } finally {
    if (client && client.connected) {
      try {
        await client.close();
      } catch (closeError) {
        console.warn("Error closing test connection:", closeError.message);
      }
    }
  }
};

module.exports = {
  authorizeUserOnMikroTik,
  getActiveUsers,
  removeUserFromMikroTik,
  testConnection,
};
