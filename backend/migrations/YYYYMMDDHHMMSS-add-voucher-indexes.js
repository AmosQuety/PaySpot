// migrations/YYYYMMDDHHMMSS-add-voucher-indexes.js
"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    // Add composite index for optimized voucher lookup
    // This index covers the most common query pattern: original_code + is_used + expires_at
    await queryInterface.addIndex("Vouchers", {
      fields: ["original_code", "is_used", "expires_at"],
      name: "voucher_lookup_optimization_idx",
      unique: false,
    });

    // Add index for phone number lookups (forgot voucher functionality)
    await queryInterface.addIndex("Vouchers", {
      fields: ["user_phone", "is_used", "expires_at"],
      name: "voucher_phone_lookup_idx",
      unique: false,
    });

    // Add index for payment provider lookups (Stripe vouchers)
    await queryInterface.addIndex("Vouchers", {
      fields: ["payment_provider", "original_code"],
      name: "voucher_payment_provider_idx",
      unique: false,
    });

    console.log("✅ Voucher optimization indexes created successfully");
  },

  async down(queryInterface, Sequelize) {
    // Remove the indexes in reverse order
    await queryInterface.removeIndex(
      "Vouchers",
      "voucher_payment_provider_idx"
    );
    await queryInterface.removeIndex("Vouchers", "voucher_phone_lookup_idx");
    await queryInterface.removeIndex(
      "Vouchers",
      "voucher_lookup_optimization_idx"
    );

    console.log("✅ Voucher optimization indexes removed successfully");
  },
};
