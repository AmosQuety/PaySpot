# PaySpot

PaySpot sells WiFi hotspot vouchers. A customer on a MikroTik hotspot picks a
plan, pays with MTN or Airtel mobile money (or a card) through Flutterwave, and
gets a voucher code. Entering the code creates their hotspot user on the
router, with a time limit that matches the plan.

```
frontend/   React + Vite captive portal (plan picker, payment, voucher login)
backend/    Express API, SQLite via Sequelize, Flutterwave and MikroTik services
docs/       MikroTik setup guide and design notes
```

## How a payment works

1. `POST /api/payment/initiate` (mobile money) or `POST /api/payment/card/initiate`
   creates a pending voucher and transaction with a random `tx_ref`, and returns
   a Flutterwave checkout link.
2. The customer pays on Flutterwave and is sent back to `/payment/success`.
3. The voucher is unlocked only after the backend asks Flutterwave's
   **verify endpoint** and confirms all of these:
   - the status is `successful`
   - the `tx_ref` is the one we created
   - the currency matches the plan's currency
   - the amount is at least the plan's price

   This check runs from the webhook, from the status poll and from the redirect
   callback, so it doesn't matter which arrives first. Running it twice for the
   same payment changes nothing.
4. `POST /api/vouchers/login` accepts only paid, unused, unexpired vouchers and
   creates the hotspot user on the MikroTik router.

## Running the backend

```bash
cd backend
cp .env.example .env     # then fill in the values
npm install
npm run seed             # adds the default plans (never deletes anything)
npm run dev
```

Tables are created on start from the models (`sequelize.sync()`), which never
drops or changes existing tables.

### Environment variables

See `backend/.env.example`. The important ones:

| Variable | What it's for |
| --- | --- |
| `FLUTTERWAVE_SECRET_KEY` | Flutterwave secret key, used to start and verify payments |
| `FLUTTERWAVE_WEBHOOK_HASH` | The secret hash set in Flutterwave's webhook settings |
| `FRONTEND_URL` | Where Flutterwave returns customers after checkout |
| `ADMIN_PASSWORD` | Needed for plan creation and `/api/admin/*` (12+ characters) |
| `MIKROTIK_HOST`, `MIKROTIK_USER`, `MIKROTIK_PASS`, `MIKROTIK_PROFILE` | Router API access |
| `TRUST_PROXY` | Set to `1` behind a proxy so rate limits see real client IPs |

Keep real values in `.env` only. It is ignored by git.

### Flutterwave webhook

In the Flutterwave dashboard, set the webhook URL to
`https://<your-backend>/api/webhooks/flutterwave` and set a long random
**Secret hash**. Put the same value in `FLUTTERWAVE_WEBHOOK_HASH`. Flutterwave
sends it unchanged in the `verif-hash` header, and the backend rejects any
webhook where it doesn't match (401).

## Admin

Send the admin password in the `admin-password` header.

- `POST /api/plans` creates a plan (`name`, `duration_hours`, `price`, `currency`)
- `GET /api/admin/dashboard`, `/api/admin/vouchers`, `/api/admin/mikrotik/test` and more,
  in `backend/routes/admin.js`

## Tests

```bash
cd backend
npm test
```

The tests run against an in-memory SQLite database and a fake Flutterwave
server, so they need no keys or network. They cover the webhook hash check,
successful, duplicate, failed, underpaid and wrong-currency payments, a webhook
body that claims success when Flutterwave says otherwise, admin-only plan
creation and the removed MikroTik test routes.

## Running the frontend

```bash
cd frontend
npm install
npm run dev
```

The Vite dev server proxies `/api` to the backend.
