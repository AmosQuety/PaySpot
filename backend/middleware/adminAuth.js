// middleware/adminAuth.js
const crypto = require("crypto");

/**
 * Protects admin-only routes. The caller sends the admin password in the
 * `admin-password` header (never in the URL, where it would end up in logs).
 * If ADMIN_PASSWORD isn't set, every admin request is refused.
 */
const MIN_PASSWORD_LENGTH = 12;

function adminAuth(req, res, next) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || expected.length < MIN_PASSWORD_LENGTH) {
    return res.status(503).json({
      error: `Admin access is disabled until ADMIN_PASSWORD (at least ${MIN_PASSWORD_LENGTH} characters) is set.`,
    });
  }

  const given = req.get("admin-password");
  if (typeof given !== "string" || !given) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  // Compare hashes so the comparison takes the same time whatever the length.
  const a = crypto.createHash("sha256").update(given).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  if (!crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
}

module.exports = adminAuth;
