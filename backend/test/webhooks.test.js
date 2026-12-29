// test/webhooks.test.js
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { startApp, addFlutterwaveTransaction } = require("./helpers");

const HASH = { "verif-hash": "test-webhook-hash-value" };
let app;
let plan;

before(async () => {
  app = await startApp();
  plan = await app.models.Plan.create({
    name: "Daily Pass",
    duration_hours: 24,
    price: 1000,
    currency: "UGX",
  });
});

after(async () => {
  await app.stop();
});

// Starts a mobile money payment through the API and returns our tx_ref.
async function startPayment() {
  const res = await app.request("POST", "/api/payment/initiate", {
    body: { planId: plan.id, phoneNumber: "0772123456" },
  });
  assert.equal(res.status, 202, JSON.stringify(res.body));
  assert.match(res.body.transactionId, /^MM_\d+_[0-9A-F]{24}$/);
  return res.body.transactionId;
}

function chargeEvent(tx, event = "charge.completed", overrides = {}) {
  return {
    event,
    data: {
      id: tx.id,
      tx_ref: tx.tx_ref,
      amount: tx.amount,
      currency: tx.currency,
      status: tx.status,
      ...overrides,
    },
  };
}

async function voucherFor(txRef) {
  return app.models.Voucher.findOne({ where: { transaction_ref: txRef } });
}

test("rejects a webhook with no verif-hash header", async () => {
  const res = await app.request("POST", "/api/webhooks/flutterwave", {
    body: { event: "charge.completed", data: { id: 1, tx_ref: "x" } },
  });
  assert.equal(res.status, 401);
});

test("rejects a webhook with the wrong verif-hash", async () => {
  const res = await app.request("POST", "/api/webhooks/flutterwave", {
    headers: { "verif-hash": "not-the-hash" },
    body: { event: "charge.completed", data: { id: 1, tx_ref: "x" } },
  });
  assert.equal(res.status, 401);
});

test("the old /webhooks/flutterwave path checks the hash too", async () => {
  const res = await app.request("POST", "/webhooks/flutterwave", {
    body: { event: "charge.completed", data: { id: 1, tx_ref: "x" } },
  });
  assert.equal(res.status, 401);
});

test("a verified successful payment unlocks the voucher", async () => {
  const txRef = await startPayment();
  const tx = addFlutterwaveTransaction({
    tx_ref: txRef,
    amount: 1000,
    currency: "UGX",
    status: "successful",
  });

  const res = await app.request("POST", "/api/webhooks/flutterwave", {
    headers: HASH,
    body: chargeEvent(tx),
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.status, "SUCCESSFUL");

  const voucher = await voucherFor(txRef);
  assert.equal(voucher.payment_status, "completed");
  assert.equal(Number(voucher.amount_paid), 1000);

  const status = await app.request("GET", `/api/payment/status/${txRef}`);
  assert.equal(status.body.status, "SUCCESSFUL");
  assert.equal(status.body.voucherCode, voucher.code);
});

test("a duplicate webhook is handled once and changes nothing", async () => {
  const txRef = await startPayment();
  const tx = addFlutterwaveTransaction({
    tx_ref: txRef,
    amount: 1000,
    currency: "UGX",
    status: "successful",
  });

  const first = await app.request("POST", "/api/webhooks/flutterwave", {
    headers: HASH,
    body: chargeEvent(tx),
  });
  const voucherAfterFirst = await voucherFor(txRef);

  const second = await app.request("POST", "/api/webhooks/flutterwave", {
    headers: HASH,
    body: chargeEvent(tx),
  });
  const voucherAfterSecond = await voucherFor(txRef);

  assert.equal(first.status, 200);
  assert.equal(second.status, 200);
  assert.equal(second.body.status, "SUCCESSFUL");
  assert.equal(
    voucherAfterSecond.updatedAt.getTime(),
    voucherAfterFirst.updatedAt.getTime()
  );
  const rows = await app.models.Transaction.count({ where: { txRef } });
  assert.equal(rows, 1);
});

test("a failed payment marks the voucher failed and gives no code", async () => {
  const txRef = await startPayment();
  const tx = addFlutterwaveTransaction({
    tx_ref: txRef,
    amount: 1000,
    currency: "UGX",
    status: "failed",
  });

  const res = await app.request("POST", "/api/webhooks/flutterwave", {
    headers: HASH,
    body: chargeEvent(tx, "charge.completed"),
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.status, "FAILED");

  const voucher = await voucherFor(txRef);
  assert.equal(voucher.payment_status, "failed");

  const status = await app.request("GET", `/api/payment/status/${txRef}`);
  assert.equal(status.body.status, "FAILED");
  assert.equal(status.body.voucherCode, undefined);
});

test("an underpaid payment is refused", async () => {
  const txRef = await startPayment();
  const tx = addFlutterwaveTransaction({
    tx_ref: txRef,
    amount: 100,
    currency: "UGX",
    status: "successful",
  });

  const res = await app.request("POST", "/api/webhooks/flutterwave", {
    headers: HASH,
    body: chargeEvent(tx),
  });
  assert.equal(res.body.status, "FAILED");
  const voucher = await voucherFor(txRef);
  assert.equal(voucher.payment_status, "failed");
  assert.match(voucher.error_message, /less than/);
});

test("a payment in the wrong currency is refused", async () => {
  const txRef = await startPayment();
  const tx = addFlutterwaveTransaction({
    tx_ref: txRef,
    amount: 1000,
    currency: "USD",
    status: "successful",
  });

  const res = await app.request("POST", "/api/webhooks/flutterwave", {
    headers: HASH,
    body: chargeEvent(tx),
  });
  assert.equal(res.body.status, "FAILED");
  assert.equal((await voucherFor(txRef)).payment_status, "failed");
});

test("the webhook body alone is not trusted: Flutterwave still says pending", async () => {
  const txRef = await startPayment();
  const tx = addFlutterwaveTransaction({
    tx_ref: txRef,
    amount: 1000,
    currency: "UGX",
    status: "pending",
  });

  // The body claims success, but the verify endpoint says pending.
  const res = await app.request("POST", "/api/webhooks/flutterwave", {
    headers: HASH,
    body: chargeEvent(tx, "charge.completed", { status: "successful" }),
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.status, "PENDING");
  assert.equal((await voucherFor(txRef)).payment_status, "pending");
});

test("another payment's Flutterwave id can't unlock this voucher", async () => {
  const cheapRef = await startPayment();
  const otherTx = addFlutterwaveTransaction({
    tx_ref: cheapRef,
    amount: 1000,
    currency: "UGX",
    status: "successful",
  });
  const targetRef = await startPayment();

  const res = await app.request("POST", "/api/webhooks/flutterwave", {
    headers: HASH,
    body: { event: "charge.completed", data: { id: otherTx.id, tx_ref: targetRef } },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.status, "PENDING");
  assert.equal((await voucherFor(targetRef)).payment_status, "pending");
});

test("a failed attempt followed by a successful retry unlocks the voucher", async () => {
  const txRef = await startPayment();
  const failed = addFlutterwaveTransaction({
    tx_ref: txRef,
    amount: 1000,
    currency: "UGX",
    status: "failed",
  });
  await app.request("POST", "/api/webhooks/flutterwave", {
    headers: HASH,
    body: chargeEvent(failed),
  });
  assert.equal((await voucherFor(txRef)).payment_status, "failed");

  const retry = addFlutterwaveTransaction({
    tx_ref: txRef,
    amount: 1000,
    currency: "UGX",
    status: "successful",
  });
  const res = await app.request("POST", "/api/webhooks/flutterwave", {
    headers: HASH,
    body: chargeEvent(retry),
  });
  assert.equal(res.body.status, "SUCCESSFUL");
  assert.equal((await voucherFor(txRef)).payment_status, "completed");
});

test("a webhook for an unknown payment is acknowledged and ignored", async () => {
  const res = await app.request("POST", "/api/webhooks/flutterwave", {
    headers: HASH,
    body: { event: "charge.completed", data: { id: 999999, tx_ref: "MM_UNKNOWN" } },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.status, "NOT_FOUND");
});

test("the redirect callback ignores a status typed into the URL", async () => {
  const txRef = await startPayment();
  const res = await app.request(
    "GET",
    `/api/payment/callback?tx_ref=${txRef}&status=successful&transaction_id=123456`
  );
  assert.equal(res.status, 200);
  assert.notEqual(res.body.status, "SUCCESSFUL");
  assert.equal(res.body.voucherCode, undefined);
});
