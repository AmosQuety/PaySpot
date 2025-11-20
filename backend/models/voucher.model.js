// models/voucher.js

"use strict";
const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
  class Voucher extends Model {
    static associate(models) {
      // Define associations here
      Voucher.belongsTo(models.Plan, {
        foreignKey: "plan_id",
        as: "Plan",
      });

      Voucher.hasMany(models.Transaction, {
        foreignKey: "voucher_id",
        as: "transactions",
      });
    }

    // Instance methods
    isExpired() {
      return new Date() > new Date(this.expires_at);
    }

    isActive() {
      return (
        this.is_used && this.payment_status === "completed" && !this.isExpired()
      );
    }

    getRemainingHours() {
      if (!this.activated_at) return 0;

      const now = new Date();
      const activatedAt = new Date(this.activated_at);
      const durationMs = this.Plan
        ? this.Plan.duration_hours * 60 * 60 * 1000
        : 0;
      const expiresAt = new Date(activatedAt.getTime() + durationMs);

      if (now >= expiresAt) return 0;

      const remainingMs = expiresAt.getTime() - now.getTime();
      return Math.ceil(remainingMs / (1000 * 60 * 60));
    }
  }

  Voucher.init(
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      code: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
        validate: {
          notEmpty: true,
          len: [3, 255],
        },
      },
      original_code: {
        type: DataTypes.STRING,
        allowNull: true,
        comment: "Original code before any transformations",
      },
      plan_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
          model: "plans",
          key: "id",
        },
        onDelete: "CASCADE",
        onUpdate: "CASCADE",
      },
      is_used: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
        comment: "Whether the voucher has been activated",
      },
      expires_at: {
        type: DataTypes.DATE,
        allowNull: false,
        comment: "When the voucher expires (not the internet access)",
      },
      user_phone: {
        type: DataTypes.STRING,
        allowNull: true,
        comment: "Phone number of the user who purchased",
      },
      payment_provider: {
        type: DataTypes.STRING,
        allowNull: true,
        comment: "Payment provider used (MTN, Airtel, etc.)",
      },
      login_attempts: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
        comment: "Number of times user tried to login",
      },
      last_login_attempt: {
        type: DataTypes.DATE,
        allowNull: true,
        comment: "Last time user attempted to login",
      },
      needs_manual_activation: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
        comment: "Flag for admin intervention when MikroTik activation fails",
      },
      error_message: {
        type: DataTypes.TEXT,
        allowNull: true,
        comment: "Error message from MikroTik or payment processing",
      },
      activated_at: {
        type: DataTypes.DATE,
        allowNull: true,
        comment: "Timestamp when voucher was successfully activated",
      },
      amount_paid: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: true,
        comment: "Actual amount paid for the voucher",
      },
      currency_paid: {
        type: DataTypes.STRING(3),
        allowNull: true,
        comment: "Currency used for payment",
      },
      // New fields for better integration
      transaction_ref: {
        type: DataTypes.STRING,
        allowNull: true,
        comment: "Transaction reference from payment gateway (tx_ref)",
      },
      payment_status: {
        type: DataTypes.STRING,
        defaultValue: "pending",
        validate: {
          isIn: [["pending", "completed", "failed", "cancelled"]],
        },
        comment: "Payment status: pending, completed, failed, cancelled",
      },
      flutterwave_transaction_id: {
        type: DataTypes.STRING,
        allowNull: true,
        comment: "Flutterwave transaction ID for reference",
      },
    },
    {
      sequelize,
      modelName: "Voucher",
      tableName: "vouchers",
      timestamps: true,
      indexes: [
        {
          name: "voucher_lookup_optimization_idx",
          fields: ["original_code", "is_used", "expires_at"],
        },
        {
          name: "voucher_payment_provider_idx",
          fields: ["payment_provider", "original_code"],
        },
        {
          name: "voucher_phone_lookup_idx",
          fields: ["user_phone", "is_used", "expires_at"],
        },
        {
          name: "idx_vouchers_transaction_ref",
          fields: ["transaction_ref"],
        },
        {
          name: "idx_vouchers_payment_status",
          fields: ["payment_status"],
        },
        {
          name: "idx_vouchers_used_payment_status",
          fields: ["is_used", "payment_status"],
        },
        {
          name: "idx_vouchers_needs_manual_activation",
          fields: ["needs_manual_activation"],
        },
        {
          name: "idx_vouchers_activated_at",
          fields: ["activated_at"],
        },
      ],
    }
  );

  return Voucher;
};
