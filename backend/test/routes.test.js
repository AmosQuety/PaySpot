// test/routes.test.js
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { startApp } = require("./helpers");
const { checkVerifiedCharge } = require("../services/paymentService");

const ADMIN = { "admin-password": "test-admin-password" };
let app;

before(async () => {
  app = await startApp();
});

after(async () => {
  await app.stop();
});

test("creating a plan needs the admin password", async () => {
  const plan = { name: "Cheap", duration_hours: 720, price: 1 };
  const anonymous = await app.request("POST", "/api/plans", { body: plan });
  assert.equal(anonymous.status, 401);

  const wrong = await app.request("POST", "/api/plans", {
    body: plan,
    headers: { "admin-password": "guess" },
  });
  assert.equal(wrong.status, 401);

  const admin = await app.request("POST", "/api/plans", {
    body: plan,
    headers: ADMIN,
  });
  assert.equal(admin.status, 201);
});

test("plan creation rejects bad values", async () => {
  const res = await app.request("POST", "/api/plans", {
    body: { name: "Bad", duration_hours: -1, price: 0 },
    headers: ADMIN,
  });
  assert.equal(res.status, 400);
});

test("anyone can list plans", async () => {
  const res = await app.request("GET", "/api/plans");
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body));
});

test("the MikroTik test routes are gone", async () => {
  for (const [method, path] of [
    ["GET", "/api/mikrotik/test"],
    ["GET", "/api/mikrotik/active-users"],
    ["POST", "/api/mikrotik/test-user"],
  ]) {
    const res = await app.request(method, path, method === "POST" ? { body: {} } : {});
    assert.equal(res.status, 404, `${method} ${path}`);
  }
});

test("admin routes refuse requests without the password", async () => {
  const res = await app.request("GET", "/api/admin/mikrotik/test");
  assert.equal(res.status, 401);
  const viaQuery = await app.request(
    "GET",
    "/api/admin/dashboard?admin_password=test-admin-password"
  );
  assert.equal(viaQuery.status, 401);
});

test("an unpaid voucher can't be used to log in", async () => {
  const plan = await app.models.Plan.create({
    name: "Hour",
    duration_hours: 1,
    price: 500,
  });
  await app.models.Voucher.create({
    code: "UNPAID12",
    original_code: "UNPAID12",
    plan_id: plan.id,
    payment_status: "pending",
    expires_at: new Date(Date.now() + 86400000),
  });
  const res = await app.request("POST", "/api/vouchers/login", {
    body: { voucherCode: "unpaid12" },
  });
  assert.equal(res.status, 404);
});

test("checkVerifiedCharge accepts an exact, successful payment", () => {
  const expected = { txRef: "R1", amount: "1000.00", currency: "UGX" };
  assert.deepEqual(
    checkVerifiedCharge(
      { tx_ref: "R1", status: "successful", amount: 1000, currency: "UGX" },
      expected
    ),
    { ok: true }
  );
  assert.equal(
    checkVerifiedCharge(
      { tx_ref: "R1", status: "successful", amount: 999.99, currency: "UGX" },
      expected
    ).ok,
    false
  );
  assert.equal(
    checkVerifiedCharge(
      { tx_ref: "R2", status: "successful", amount: 1000, currency: "UGX" },
      expected
    ).final,
    false
  );
});
