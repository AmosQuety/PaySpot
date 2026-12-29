// seed.js — adds the default WiFi plans. Safe to run more than once:
// it never deletes anything, and skips plans that already exist by name.
require("dotenv").config();
const { initializeDB, sequelize, Plan } = require("./models");

const plansToSeed = [
  { name: "Hourly Pass", duration_hours: 1, price: 500, currency: "UGX" },
  { name: "Daily Pass", duration_hours: 24, price: 1000, currency: "UGX" },
  { name: "Weekly Pass", duration_hours: 168, price: 6400, currency: "UGX" },
  { name: "Monthly Pass", duration_hours: 720, price: 25000, currency: "UGX" },
];

async function seed() {
  await initializeDB();
  for (const plan of plansToSeed) {
    const [, created] = await Plan.findOrCreate({
      where: { name: plan.name },
      defaults: plan,
    });
    console.log(`${created ? "Added" : "Kept"} plan: ${plan.name}`);
  }
  await sequelize.close();
}

seed().catch((error) => {
  console.error("Failed to seed database:", error);
  process.exit(1);
});
