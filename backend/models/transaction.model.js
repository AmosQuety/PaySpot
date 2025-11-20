// models/transaction.js

"use strict";
const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
  class Transaction extends Model {
    static associate(models) {
      // Define associations here
      Transaction.belongsTo(models.Voucher, {
        foreignKey: "voucher_id",
        as: "voucher",
      });
    }

    // Instance methods
    isSuccessful() {
      return this.status === "COMPLETED" || this.status === "completed";
    }

    isPending() {
      return this.status === "PENDING" || this.status === "pending";
    }

    isFailed() {
      return this.status === "FAILED" || this.status === "failed";
    }
  }

  Transaction.init(
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      voucher_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
          model: "vouchers",
          key: "id",
        },
        onDelete: "CASCADE",
        onUpdate: "CASCADE",
      },
      phone_number: {
        type: DataTypes.STRING,
        allowNull: false,
        comment: "Phone number used for the transaction",
      },
      status: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: "PENDING",
        validate: {
          isIn: [
            [
              "PENDING",
              "COMPLETED",
              "FAILED",
              "CANCELLED",
              "pending",
              "completed",
              "failed",
              "cancelled",
            ],
          ],
        },
      },
      provider_ref_id: {
        type: DataTypes.STRING,
        unique: true,
        allowNull: true,
        comment: "Reference ID from payment provider",
      },
      // Enhanced fields for better webhook integration
      transactionId: {
        type: DataTypes.STRING,
        allowNull: true,
        comment: "External transaction ID from payment gateway",
      },
      amount: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: true,
        comment: "Transaction amount",
      },
      currency: {
        type: DataTypes.STRING(3),
        defaultValue: "UGX",
        comment: "Transaction currency",
      },
      customerName: {
        type: DataTypes.STRING,
        allowNull: true,
        comment: "Customer name from payment",
      },
      customerEmail: {
        type: DataTypes.STRING,
        allowNull: true,
        comment: "Customer email from payment",
      },
      gateway: {
        type: DataTypes.STRING,
        defaultValue: "flutterwave",
        comment: "Payment gateway used",
      },
      txRef: {
        type: DataTypes.STRING,
        allowNull: true,
        comment: "Transaction reference for linking to vouchers",
      },
    },
    {
      sequelize,
      modelName: "Transaction",
      tableName: "transactions",
      timestamps: true,
      indexes: [
        {
          name: "idx_transactions_voucher_id",
          fields: ["voucher_id"],
        },
        {
          name: "idx_transactions_status",
          fields: ["status"],
        },
        {
          name: "idx_transactions_provider_ref_id",
          fields: ["provider_ref_id"],
        },
        {
          name: "idx_transactions_tx_ref",
          fields: ["txRef"],
        },
        {
          name: "idx_transactions_transaction_id",
          fields: ["transactionId"],
        },
      ],
    }
  );

  return Transaction;
};
