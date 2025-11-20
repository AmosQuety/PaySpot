// scripts/fixDatabase.js
// Run this script to fix your database without migration conflicts

const { Sequelize, DataTypes } = require("sequelize");
const path = require("path");

// Database configuration
const sequelize = new Sequelize({
  dialect: "sqlite",
  storage: path.join(__dirname, "../payspot.sqlite"),
  logging: console.log,
});

async function fixDatabase() {
  try {
    console.log("🔧 Starting database fix...");

    // Test connection
    await sequelize.authenticate();
    console.log("✅ Database connection established");

    // Get current table structure
    const [voucherColumns] = await sequelize.query(
      "PRAGMA table_info(vouchers)"
    );
    const [transactionColumns] = await sequelize.query(
      "PRAGMA table_info(transactions)"
    );

    console.log(
      "📊 Current voucher columns:",
      voucherColumns.map((c) => c.name)
    );
    console.log(
      "📊 Current transaction columns:",
      transactionColumns.map((c) => c.name)
    );

    // Check and add missing voucher columns
    const voucherColumnNames = voucherColumns.map((c) => c.name);
    const missingVoucherColumns = [
      {
        name: "transaction_ref",
        sql: "ALTER TABLE vouchers ADD COLUMN transaction_ref VARCHAR(255);",
      },
      {
        name: "payment_status",
        sql: 'ALTER TABLE vouchers ADD COLUMN payment_status VARCHAR(255) DEFAULT "pending";',
      },
      {
        name: "flutterwave_transaction_id",
        sql: "ALTER TABLE vouchers ADD COLUMN flutterwave_transaction_id VARCHAR(255);",
      },
    ];

    for (const column of missingVoucherColumns) {
      if (!voucherColumnNames.includes(column.name)) {
        console.log(`➕ Adding voucher column: ${column.name}`);
        await sequelize.query(column.sql);
      } else {
        console.log(`✅ Voucher column ${column.name} already exists`);
      }
    }

    // Check and add missing transaction columns
    const transactionColumnNames = transactionColumns.map((c) => c.name);
    const missingTransactionColumns = [
      {
        name: "transactionId",
        sql: "ALTER TABLE transactions ADD COLUMN transactionId VARCHAR(255);",
      },
      {
        name: "amount",
        sql: "ALTER TABLE transactions ADD COLUMN amount DECIMAL(10,2);",
      },
      {
        name: "currency",
        sql: 'ALTER TABLE transactions ADD COLUMN currency VARCHAR(3) DEFAULT "UGX";',
      },
      {
        name: "customerName",
        sql: "ALTER TABLE transactions ADD COLUMN customerName VARCHAR(255);",
      },
      {
        name: "customerEmail",
        sql: "ALTER TABLE transactions ADD COLUMN customerEmail VARCHAR(255);",
      },
      {
        name: "gateway",
        sql: 'ALTER TABLE transactions ADD COLUMN gateway VARCHAR(255) DEFAULT "flutterwave";',
      },
      {
        name: "txRef",
        sql: "ALTER TABLE transactions ADD COLUMN txRef VARCHAR(255);",
      },
    ];

    for (const column of missingTransactionColumns) {
      if (!transactionColumnNames.includes(column.name)) {
        console.log(`➕ Adding transaction column: ${column.name}`);
        await sequelize.query(column.sql);
      } else {
        console.log(`✅ Transaction column ${column.name} already exists`);
      }
    }

    // Create indexes for better performance
    const indexes = [
      "CREATE INDEX IF NOT EXISTS idx_vouchers_transaction_ref ON vouchers(transaction_ref);",
      "CREATE INDEX IF NOT EXISTS idx_vouchers_payment_status_new ON vouchers(payment_status);",
      "CREATE INDEX IF NOT EXISTS idx_vouchers_used_payment_status_new ON vouchers(is_used, payment_status);",
      "CREATE INDEX IF NOT EXISTS idx_transactions_tx_ref_new ON transactions(txRef);",
      "CREATE INDEX IF NOT EXISTS idx_transactions_transaction_id_new ON transactions(transactionId);",
    ];

    for (const indexSql of indexes) {
      try {
        console.log(`📇 Creating index...`);
        await sequelize.query(indexSql);
      } catch (error) {
        console.log(`ℹ️  Index may already exist: ${error.message}`);
      }
    }

    // Update any existing vouchers to have default payment_status if null
    await sequelize.query(`
      UPDATE vouchers 
      SET payment_status = 'pending' 
      WHERE payment_status IS NULL;
    `);

    console.log("✅ Database fix completed successfully!");
    console.log(
      "🎉 You can now use the enhanced webhook controller with MikroTik integration"
    );
  } catch (error) {
    console.error("❌ Database fix failed:", error);
  } finally {
    await sequelize.close();
  }
}

// Run the fix
if (require.main === module) {
  fixDatabase();
}

module.exports = { fixDatabase };
