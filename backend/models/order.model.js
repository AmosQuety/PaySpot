const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db");

const Order = sequelize.define(
  "Order",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    order_number: {
      type: DataTypes.STRING,
      unique: true,
      allowNull: false,
      // Auto-generated format: ORD-YYYYMMDD-XXXX
    },
    customer_id: {
      type: DataTypes.INTEGER,
      allowNull: true, // Can be null for guest orders
      references: {
        model: "users", // Adjust based on your user model name
        key: "id",
      },
    },
    customer_email: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        isEmail: true,
      },
    },
    customer_phone: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    customer_name: {
      type: DataTypes.STRING,
      allowNull: false,
    },

    // Order Financial Information
    subtotal: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0.0,
      comment: "Total before taxes and fees",
    },
    tax_amount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0.0,
    },
    shipping_fee: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0.0,
    },
    discount_amount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0.0,
    },
    total_amount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      comment: "Final amount to be paid",
    },
    currency: {
      type: DataTypes.STRING(3),
      allowNull: false,
      defaultValue: "UGX",
      validate: {
        isIn: [["UGX", "USD", "EUR", "GBP", "KES", "TZS", "RWF"]],
      },
    },

    // Payment Information
    payment_status: {
      type: DataTypes.ENUM,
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
      comment: "Payment processing status",
    },
    payment_method: {
      type: DataTypes.STRING,
      allowNull: true,
      comment:
        "card, mobile_money_mtn, mobile_money_airtel, bank_transfer, etc.",
    },
    payment_gateway: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: "flutterwave, paypal, stripe, etc.",
    },
    paid_at: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: "Timestamp when payment was completed",
    },

    // Order Status and Fulfillment
    status: {
      type: DataTypes.ENUM,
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
      comment: "Order fulfillment status",
    },
    confirmed_at: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: "When order was confirmed",
    },
    shipped_at: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: "When order was shipped",
    },
    delivered_at: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: "When order was delivered",
    },
    cancelled_at: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: "When order was cancelled",
    },
    cancellation_reason: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: "Reason for order cancellation",
    },

    // Shipping Information
    shipping_address: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: "Complete shipping address as JSON object",
      /*
      Example:
      {
        "street": "123 Main Street",
        "city": "Kampala",
        "state": "Central",
        "postal_code": "00000",
        "country": "Uganda",
        "landmark": "Near City Mall"
      }
      */
    },
    billing_address: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: "Billing address if different from shipping",
    },
    shipping_method: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: "standard, express, pickup, etc.",
    },
    tracking_number: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: "Shipment tracking number",
    },
    shipping_carrier: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: "DHL, FedEx, PostNet, etc.",
    },

    // Discount and Coupon Information
    coupon_code: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: "Applied coupon code",
    },
    coupon_discount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0.0,
      comment: "Discount amount from coupon",
    },

    // Order Metadata
    order_notes: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: "Customer notes or special instructions",
    },
    internal_notes: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: "Internal staff notes, not visible to customer",
    },
    source: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "web",
      comment: "web, mobile_app, phone, admin, etc.",
    },
    ip_address: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: "Customer IP address for security",
    },
    user_agent: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: "Browser/device information",
    },

    // Fulfillment Settings
    requires_shipping: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      comment: "Whether this order needs physical shipping",
    },
    is_gift: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      comment: "Whether this is a gift order",
    },
    gift_message: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: "Gift message if is_gift is true",
    },

    // Business Analytics
    acquisition_channel: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: "organic, google_ads, facebook, referral, etc.",
    },
    referrer_url: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: "URL that referred the customer",
    },

    // Timestamps for status changes
    processing_started_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    estimated_delivery_date: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    // Customer Communication
    customer_notified_at: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: "Last time customer was notified about order status",
    },
    notification_preferences: {
      type: DataTypes.JSON,
      allowNull: true,
      defaultValue: { email: true, sms: false },
      comment: "Customer notification preferences",
    },
  },
  {
    tableName: "orders",
    timestamps: true, // createdAt and updatedAt
    indexes: [
      // Performance indexes
      { fields: ["order_number"], unique: true },
      { fields: ["customer_id"] },
      { fields: ["customer_email"] },
      { fields: ["payment_status"] },
      { fields: ["status"] },
      { fields: ["created_at"] },
      { fields: ["customer_phone"] },

      // Composite indexes for common queries
      { fields: ["customer_id", "status"] },
      { fields: ["payment_status", "status"] },
      { fields: ["created_at", "status"] },
    ],
    hooks: {
      // Auto-generate order number before creating
      beforeCreate: async (order) => {
        if (!order.order_number) {
          const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
          const random = Math.random()
            .toString(36)
            .substring(2, 6)
            .toUpperCase();
          order.order_number = `ORD-${date}-${random}`;
        }
      },

      // Update status timestamps
      beforeUpdate: async (order) => {
        if (order.changed("status")) {
          const now = new Date();
          switch (order.status) {
            case "confirmed":
              order.confirmed_at = now;
              break;
            case "processing":
              order.processing_started_at = now;
              break;
            case "shipped":
              order.shipped_at = now;
              break;
            case "delivered":
              order.delivered_at = now;
              break;
            case "cancelled":
              order.cancelled_at = now;
              break;
          }
        }

        if (
          order.changed("payment_status") &&
          order.payment_status === "paid"
        ) {
          order.paid_at = new Date();
        }
      },
    },
  }
);

// Instance methods
Order.prototype.isPaid = function () {
  return this.payment_status === "paid";
};

Order.prototype.isShippable = function () {
  return (
    this.requires_shipping && ["confirmed", "processing"].includes(this.status)
  );
};

Order.prototype.canBeCancelled = function () {
  return ["pending", "confirmed"].includes(this.status);
};

Order.prototype.getTotalItemsCount = function () {
  // This would require association with OrderItems
  // return this.OrderItems ? this.OrderItems.reduce((sum, item) => sum + item.quantity, 0) : 0;
};

Order.prototype.getStatusHistory = function () {
  const history = [];

  if (this.created_at)
    history.push({ status: "pending", date: this.created_at });
  if (this.confirmed_at)
    history.push({ status: "confirmed", date: this.confirmed_at });
  if (this.processing_started_at)
    history.push({ status: "processing", date: this.processing_started_at });
  if (this.shipped_at)
    history.push({ status: "shipped", date: this.shipped_at });
  if (this.delivered_at)
    history.push({ status: "delivered", date: this.delivered_at });
  if (this.cancelled_at)
    history.push({ status: "cancelled", date: this.cancelled_at });

  return history.sort((a, b) => new Date(a.date) - new Date(b.date));
};

// Static methods
Order.findByOrderNumber = function (orderNumber) {
  return this.findOne({ where: { order_number: orderNumber } });
};

Order.findByCustomer = function (customerId) {
  return this.findAll({
    where: { customer_id: customerId },
    order: [["created_at", "DESC"]],
  });
};

Order.findPendingPayments = function () {
  return this.findAll({
    where: { payment_status: "pending" },
    order: [["created_at", "DESC"]],
  });
};

Order.findReadyToShip = function () {
  return this.findAll({
    where: {
      status: ["confirmed", "processing"],
      requires_shipping: true,
      payment_status: "paid",
    },
  });
};

Order.getRevenueStats = async function (startDate, endDate) {
  const { Op, fn, col } = require("sequelize");

  return await this.findAll({
    where: {
      payment_status: "paid",
      created_at: {
        [Op.between]: [startDate, endDate],
      },
    },
    attributes: [
      [fn("COUNT", col("id")), "total_orders"],
      [fn("SUM", col("total_amount")), "total_revenue"],
      [fn("AVG", col("total_amount")), "average_order_value"],
    ],
    raw: true,
  });
};

module.exports = Order;
