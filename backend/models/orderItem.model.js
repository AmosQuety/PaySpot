const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db");

const OrderItem = sequelize.define(
  "OrderItem",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    order_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "orders",
        key: "id",
      },
    },
    product_id: {
      type: DataTypes.INTEGER,
      allowNull: true, // Can be null if product is deleted
      references: {
        model: "products", // Adjust based on your product model
        key: "id",
      },
    },

    // Product Information (snapshot at time of order)
    product_name: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: "Product name at time of order",
    },
    product_sku: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: "Product SKU at time of order",
    },
    product_image: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: "Main product image URL",
    },
    product_description: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: "Product description snapshot",
    },

    // Variant Information (for products with variations)
    variant_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: "Product variant if applicable",
    },
    variant_attributes: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: "Variant attributes like size, color, etc.",
      /*
      Example:
      {
        "size": "Large",
        "color": "Blue",
        "material": "Cotton"
      }
      */
    },

    // Pricing Information
    unit_price: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      comment: "Price per unit at time of order",
    },
    quantity: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
      validate: {
        min: 1,
      },
    },
    subtotal: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      comment: "unit_price * quantity",
    },

    // Discounts and Taxes
    discount_amount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0.0,
      comment: "Discount applied to this item",
    },
    tax_amount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0.0,
      comment: "Tax amount for this item",
    },
    total_amount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      comment: "Final amount: subtotal - discount + tax",
    },

    // Discount Details
    discount_type: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: "percentage, fixed, coupon, bulk, etc.",
    },
    discount_reason: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: "Reason for discount application",
    },

    // Fulfillment Information
    fulfillment_status: {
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
      comment: "Individual item fulfillment status",
    },
    shipped_quantity: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      comment: "Quantity actually shipped",
    },
    cancelled_quantity: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      comment: "Quantity cancelled",
    },
    returned_quantity: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      comment: "Quantity returned",
    },

    // Shipping Details
    weight: {
      type: DataTypes.DECIMAL(8, 3),
      allowNull: true,
      comment: "Item weight in kg",
    },
    dimensions: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: "Item dimensions",
      /*
      Example:
      {
        "length": 10.5,
        "width": 5.2,
        "height": 3.1,
        "unit": "cm"
      }
      */
    },
    requires_special_handling: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      comment: "Fragile, hazardous, refrigerated, etc.",
    },
    special_instructions: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: "Special handling instructions",
    },

    // Digital Products
    is_digital: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      comment: "Whether this is a digital product",
    },
    digital_download_url: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: "Download link for digital products",
    },
    license_key: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: "License key for software products",
    },
    download_limit: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: "Maximum number of downloads allowed",
    },
    download_count: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      comment: "Number of times downloaded",
    },

    // Subscription/Service Items
    is_subscription: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      comment: "Whether this is a subscription item",
    },
    subscription_period: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: "monthly, yearly, etc.",
    },
    service_start_date: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: "When service should start",
    },
    service_end_date: {
      type: DataTypes.DATE,
      allowNull: true,
      comment: "When service should end",
    },

    // Customization
    customizations: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: "Custom options selected by customer",
      /*
      Example:
      {
        "engraving": "Happy Birthday John",
        "gift_wrap": true,
        "special_message": "Handle with care"
      }
      */
    },

    // Timestamps for item-specific events
    confirmed_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    shipped_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    delivered_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    cancelled_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    // Notes
    item_notes: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: "Customer notes for this specific item",
    },
  },
  {
    tableName: "order_items",
    timestamps: true,
    indexes: [
      { fields: ["order_id"] },
      { fields: ["product_id"] },
      { fields: ["product_sku"] },
      { fields: ["fulfillment_status"] },
      { fields: ["is_digital"] },
      { fields: ["is_subscription"] },

      // Composite indexes
      { fields: ["order_id", "fulfillment_status"] },
      { fields: ["product_id", "created_at"] },
    ],
    hooks: {
      beforeCreate: (orderItem) => {
        // Auto-calculate subtotal and total
        orderItem.subtotal = orderItem.unit_price * orderItem.quantity;
        orderItem.total_amount =
          orderItem.subtotal - orderItem.discount_amount + orderItem.tax_amount;
      },
      beforeUpdate: (orderItem) => {
        // Recalculate if quantity or price changes
        if (
          orderItem.changed("unit_price") ||
          orderItem.changed("quantity") ||
          orderItem.changed("discount_amount") ||
          orderItem.changed("tax_amount")
        ) {
          orderItem.subtotal = orderItem.unit_price * orderItem.quantity;
          orderItem.total_amount =
            orderItem.subtotal -
            orderItem.discount_amount +
            orderItem.tax_amount;
        }

        // Update timestamps based on status
        if (orderItem.changed("fulfillment_status")) {
          const now = new Date();
          switch (orderItem.fulfillment_status) {
            case "confirmed":
              orderItem.confirmed_at = now;
              break;
            case "shipped":
              orderItem.shipped_at = now;
              break;
            case "delivered":
              orderItem.delivered_at = now;
              break;
            case "cancelled":
              orderItem.cancelled_at = now;
              break;
          }
        }
      },
    },
  }
);

// Instance methods
OrderItem.prototype.canBeCancelled = function () {
  return ["pending", "confirmed"].includes(this.fulfillment_status);
};

OrderItem.prototype.canBeShipped = function () {
  return this.fulfillment_status === "confirmed" && !this.is_digital;
};

OrderItem.prototype.getAvailableQuantity = function () {
  return this.quantity - this.cancelled_quantity - this.shipped_quantity;
};

OrderItem.prototype.isFullyShipped = function () {
  return this.shipped_quantity >= this.quantity - this.cancelled_quantity;
};

OrderItem.prototype.isPartiallyShipped = function () {
  return this.shipped_quantity > 0 && !this.isFullyShipped();
};

OrderItem.prototype.getItemWeight = function () {
  return this.weight ? this.weight * this.quantity : 0;
};

OrderItem.prototype.needsShipping = function () {
  return (
    !this.is_digital &&
    this.quantity > this.shipped_quantity + this.cancelled_quantity
  );
};

// Static methods
OrderItem.findByOrder = function (orderId) {
  return this.findAll({
    where: { order_id: orderId },
    order: [["created_at", "ASC"]],
  });
};

OrderItem.findPendingShipment = function () {
  return this.findAll({
    where: {
      fulfillment_status: ["confirmed", "processing"],
      is_digital: false,
    },
    include: ["Order"], // Include order details
  });
};

OrderItem.findDigitalItems = function (orderId) {
  return this.findAll({
    where: {
      order_id: orderId,
      is_digital: true,
    },
  });
};

OrderItem.getBestSellers = async function (startDate, endDate, limit = 10) {
  const { Op, fn, col } = require("sequelize");

  return await this.findAll({
    where: {
      created_at: {
        [Op.between]: [startDate, endDate],
      },
    },
    attributes: [
      "product_id",
      "product_name",
      [fn("SUM", col("quantity")), "total_sold"],
      [fn("SUM", col("total_amount")), "total_revenue"],
    ],
    group: ["product_id", "product_name"],
    order: [[fn("SUM", col("quantity")), "DESC"]],
    limit,
  });
};

module.exports = OrderItem;
