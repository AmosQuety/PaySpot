// seed.js

// Load environment variables first
const dotenv = require("dotenv");
dotenv.config();

const {
  initializeDB,
  sequelize,
  Plan,
  User,
  Voucher,
  Order,
} = require("./models"); // Import your models
const bcrypt = require("bcrypt");

// The array of plans you want to create
const plansToSeed = [
  {
    name: "Hourly Pass",
    duration_hours: 1,
    price: 500,
  },
  {
    name: "Daily Pass",
    duration_hours: 24,
    price: 1000,
  },
  {
    name: "Weekly Pass",
    duration_hours: 168,
    price: 6400,
  },
  {
    name: "Monthly Pass",
    duration_hours: 720,
    price: 25000,
  },
];

const seedDatabase = async () => {
  try {
    console.log("Connecting to database...");
    await initializeDB(); // Connects and ensures tables exist

    // Clear existing data (optional, but useful for development)
    console.log("Clearing existing data...");
    await Order.destroy({ where: {}, truncate: true });
    await Voucher.destroy({ where: {}, truncate: true });
    await Plan.destroy({ where: {}, truncate: true });
    await User.destroy({ where: {}, truncate: true });

    // Create Users
    console.log("Creating default user...");
    const hashedPassword = await bcrypt.hash("password123", 10); // Hash the password
    const defaultUser = await User.create({
      username: "testuser",
      email: "test@example.com",
      password: hashedPassword,
      firstName: "Test",
      lastName: "User",
      phoneNumber: "123-456-7890",
    });

    // Create Plans
    console.log("Creating new plans...");
    const createdPlans = await Plan.bulkCreate(plansToSeed);

    // Create Vouchers
    console.log("Creating default vouchers...");
    const saltRounds = 10;
    const voucherCode1 = "ABC123XYZ"; // Example voucher code
    const voucherCode2 = "SUPERVOUCHER"; // Another example

    const hashedVoucherCode1 = await bcrypt.hash(voucherCode1, saltRounds);
    const hashedVoucherCode2 = await bcrypt.hash(voucherCode2, saltRounds);

    await Voucher.bulkCreate([
      {
        code: hashedVoucherCode1,
        original_code: voucherCode1,
        plan_id: createdPlans[0].id, // Link to the first plan
        expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // Expires in 30 days
        user_phone: "987-654-3210",
      },
      {
        code: hashedVoucherCode2,
        original_code: voucherCode2,
        plan_id: createdPlans[1].id, // Link to the second plan
        expires_at: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000), // Expires in 60 days
        user_phone: "555-123-4567",
      },
    ]);

    // Create Orders
    console.log("Creating default orders...");
    await Order.bulkCreate([
      {
        order_number: "ORD-20231027-0001",
        customer_id: defaultUser.id,
        customer_email: "test@example.com",
        customer_phone: "123-456-7890",
        customer_name: "Test User",
        subtotal: 10.0,
        tax_amount: 0.0,
        shipping_fee: 0.0,
        discount_amount: 0.0,
        total_amount: 10.0,
        currency: "UGX",
        payment_status: "paid",
        status: "delivered",
        user_id: defaultUser.id, // Link to the default user
      },
      {
        order_number: "ORD-20231027-0002",
        customer_id: defaultUser.id,
        customer_email: "test@example.com",
        customer_phone: "123-456-7890",
        customer_name: "Test User",
        subtotal: 20.0,
        tax_amount: 2.0,
        shipping_fee: 5.0,
        discount_amount: 0.0,
        total_amount: 27.0,
        currency: "UGX",
        payment_status: "pending",
        status: "pending",
        user_id: defaultUser.id, // Link to the default user
      },
    ]);

    console.log("✅ Database seeded successfully!");
  } catch (error) {
    console.error("❌ Failed to seed database:", error);
  } finally {
    // Close the database connection so the script can exit
    await sequelize.close();
  }
};

// Run the seeder function
seedDatabase();
