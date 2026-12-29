// test/helpers.js
// Sets up an in-memory database and a fake Flutterwave API, then starts the
// app on a random port. Environment variables must be set before the app's
// modules are required, so require this file first in every test file.
const http = require("http");

process.env.NODE_ENV = "test";
process.env.DB_DIALECT = "sqlite";
process.env.DB_STORAGE = ":memory:";
process.env.FLUTTERWAVE_SECRET_KEY = "test-secret-key";
process.env.FLUTTERWAVE_WEBHOOK_HASH = "test-webhook-hash-value";
process.env.ADMIN_PASSWORD = "test-admin-password";
process.env.FRONTEND_URL = "http://frontend.test";
delete process.env.MIKROTIK_HOST;

// Transactions the fake Flutterwave knows about, keyed by Flutterwave id.
const flutterwaveTransactions = new Map();
let nextFlutterwaveId = 1000;

function addFlutterwaveTransaction(fields) {
  const id = fields.id || nextFlutterwaveId++;
  const tx = { id, flw_ref: `FLW-${id}`, customer: {}, ...fields, id };
  flutterwaveTransactions.set(String(id), tx);
  return tx;
}

function startFakeFlutterwave() {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    const send = (status, body) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(body));
    };

    if (req.headers.authorization !== "Bearer test-secret-key") {
      return send(401, { status: "error", message: "Invalid authorization key" });
    }

    if (req.method === "POST" && url.pathname === "/payments") {
      return send(200, {
        status: "success",
        message: "Hosted Link",
        data: { link: "https://checkout.flutterwave.test/pay/abc" },
      });
    }

    const byId = url.pathname.match(/^\/transactions\/([^/]+)\/verify$/);
    if (req.method === "GET" && byId) {
      const tx = flutterwaveTransactions.get(byId[1]);
      return tx
        ? send(200, { status: "success", data: tx })
        : send(400, { status: "error", message: "No transaction was found" });
    }

    if (req.method === "GET" && url.pathname === "/transactions/verify_by_reference") {
      const ref = url.searchParams.get("tx_ref");
      const matches = [...flutterwaveTransactions.values()].filter(
        (tx) => tx.tx_ref === ref
      );
      const tx = matches[matches.length - 1];
      return tx
        ? send(200, { status: "success", data: tx })
        : send(400, { status: "error", message: "No transaction was found" });
    }

    send(404, { status: "error", message: "Not found" });
  });

  return new Promise((resolve) =>
    server.listen(0, "127.0.0.1", () => {
      process.env.FLUTTERWAVE_BASE_URL = `http://127.0.0.1:${server.address().port}`;
      resolve(server);
    })
  );
}

async function startApp() {
  const fakeFlutterwave = await startFakeFlutterwave();
  const app = require("../app");
  const models = require("../models");
  await models.initializeDB();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  async function request(method, path, { body, headers = {} } = {}) {
    const response = await fetch(baseUrl + path, {
      method,
      headers: { "Content-Type": "application/json", ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = text;
    }
    return { status: response.status, body: json };
  }

  async function stop() {
    await new Promise((r) => server.close(r));
    await new Promise((r) => fakeFlutterwave.close(r));
    await models.sequelize.close();
  }

  return { request, stop, models };
}

module.exports = { startApp, addFlutterwaveTransaction, flutterwaveTransactions };
