// migrations/YYYYMMDDHHMMSS-create-orders-table.js
module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable("orders", {
      id: {
        type: Sequelize.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      order_number: {
        type: Sequelize.STRING,
        unique: true,
        allowNull: false,
      },
      customer_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: "users", // Adjust based on your user model name
          key: "id",
        },
      },
      customer_email: {
        type: Sequelize.STRING,
        allowNull: false,
        validate: {
          isEmail: true,
        },
      },
      customer_phone: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      customer_name: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      subtotal: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: false,
        defaultValue: 0.0,
      },
      tax_amount: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: false,
        defaultValue: 0.0,
      },
      shipping_fee: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: false,
        defaultValue: 0.0,
      },
      discount_amount: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: false,
        defaultValue: 0.0,
      },
      total_amount: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: false,
      },
      currency: {
        type: Sequelize.STRING(3),
        allowNull: false,
        defaultValue: "UGX",
      },
      payment_status: {
        type: Sequelize.ENUM,
        values: [
          "pending",
          "paid",
          "failed",
          "refunded",
          "partially_paid",
          "cancelled",
        ],
        defaultValue: "pending",
        allowNull: false,
      },
      payment_method: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      payment_gateway: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      paid_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      status: {
        type: Sequelize.ENUM,
        values: [
          "pending",
          "confirmed",
          "processing",
          "shipped",
          "delivered",
          "cancelled",
          "returned",
        ],
        defaultValue: "pending",
        allowNull: false,
      },
      confirmed_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      shipped_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      delivered_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      cancelled_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      cancellation_reason: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      shipping_address: {
        type: Sequelize.JSON,
        allowNull: true,
      },
      billing_address: {
        type: Sequelize.JSON,
        allowNull: true,
      },
      shipping_method: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      tracking_number: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      shipping_carrier: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      coupon_code: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      coupon_discount: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: false,
        defaultValue: 0.0,
      },
      order_notes: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      internal_notes: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      source: {
        type: Sequelize.STRING,
        allowNull: false,
        defaultValue: "web",
      },
      ip_address: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      user_agent: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      requires_shipping: {
        type: Sequelize.BOOLEAN,
        defaultValue: true,
      },
      is_gift: {
        type: Sequelize.BOOLEAN,
        defaultValue: false,
      },
      gift_message: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      acquisition_channel: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      referrer_url: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      processing_started_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      estimated_delivery_date: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      customer_notified_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      notification_preferences: {
        type: Sequelize.JSON,
        allowNull: true,
        defaultValue: { email: true, sms: false },
      },
      createdAt: {
        // Include createdAt
        type: Sequelize.DATE,
        allowNull: false,
      },
      updatedAt: {
        // Include updatedAt
        type: Sequelize.DATE,
        allowNull: false,
      },
      user_id: {
        type: Sequelize.INTEGER,
        references: {
          model: "users", // Adjust based on your user model name
          key: "id",
        },
        onDelete: "SET NULL",
        onUpdate: "CASCADE",
      },
    });
  },
  down: async (queryInterface, Sequelize) => {
    await queryInterface.dropTable("orders");
  },
};
