// migrations/[TIMESTAMP]-add-voucher-indexes-only.js
"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Check if original_code column exists, if not add it
      const tableDescription = await queryInterface.describeTable("vouchers");

      if (!tableDescription.original_code) {
        console.log("Adding original_code column...");
        await queryInterface.addColumn(
          "vouchers",
          "original_code",
          {
            type: Sequelize.STRING,
            allowNull: true,
          },
          { transaction }
        );
      } else {
        console.log("original_code column already exists, skipping...");
      }

      // Add indexes (these will only be created if they don't exist)
      try {
        await queryInterface.addIndex(
          "vouchers",
          {
            fields: ["original_code", "is_used", "expires_at"],
            name: "voucher_lookup_optimization_idx",
          },
          { transaction }
        );
        console.log("✅ Added voucher_lookup_optimization_idx");
      } catch (error) {
        if (error.message.includes("already exists")) {
          console.log(
            "voucher_lookup_optimization_idx already exists, skipping..."
          );
        } else {
          throw error;
        }
      }

      try {
        await queryInterface.addIndex(
          "vouchers",
          {
            fields: ["user_phone", "is_used", "expires_at"],
            name: "voucher_phone_lookup_idx",
          },
          { transaction }
        );
        console.log("✅ Added voucher_phone_lookup_idx");
      } catch (error) {
        if (error.message.includes("already exists")) {
          console.log("voucher_phone_lookup_idx already exists, skipping...");
        } else {
          throw error;
        }
      }

      try {
        await queryInterface.addIndex(
          "vouchers",
          {
            fields: ["payment_provider", "original_code"],
            name: "voucher_payment_provider_idx",
          },
          { transaction }
        );
        console.log("✅ Added voucher_payment_provider_idx");
      } catch (error) {
        if (error.message.includes("already exists")) {
          console.log(
            "voucher_payment_provider_idx already exists, skipping..."
          );
        } else {
          throw error;
        }
      }

      await transaction.commit();
      console.log("✅ Migration completed successfully");
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  },

  async down(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Remove indexes in reverse order
      await queryInterface.removeIndex(
        "vouchers",
        "voucher_payment_provider_idx",
        { transaction }
      );
      await queryInterface.removeIndex("vouchers", "voucher_phone_lookup_idx", {
        transaction,
      });
      await queryInterface.removeIndex(
        "vouchers",
        "voucher_lookup_optimization_idx",
        { transaction }
      );

      await transaction.commit();
      console.log("✅ Indexes removed successfully");
    } catch (error) {
      await transaction.rollback();
      console.log("⚠️ Some indexes may not have existed:", error.message);
    }
  },
};
