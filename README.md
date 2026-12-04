# Verdant Node.js Storefront

A responsive botanical nursery storefront served by **Node.js + Express**.

## Requirements
- Node.js 18 or newer
- npm

## Run
```bash
npm install
cp .env.example .env
npm run dev
```
Open http://localhost:3000

## Razorpay test checkout
1. Create a Razorpay account and enable **Test Mode**.
2. Create API keys in the Razorpay Dashboard.
3. Put the test key ID and secret in `.env` as `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`.
4. Restart the server and place a test order. Customer details are collected by Verdant; payment details are entered in Razorpay Checkout.

Never commit `.env` or use live keys until admin authentication, HTTPS, and Razorpay webhooks are configured. The admin APIs are currently unauthenticated, so this project is for local/test use only.

For production:
```bash
npm start
```

## Backend routes
- `GET /api/health` — server health check
- `GET /api/products` — product catalogue
- `GET /api/products?category=Plants` — filter catalogue
- `GET /api/products?search=lily` — search catalogue
- `POST /api/newsletter` — validates a newsletter email (demo only)
- `GET /api/payments/config` — reports whether Razorpay is configured and returns the public key ID
- `POST /api/payments/create-order` — validates customer details, cart prices, and coupon, then creates a Razorpay order
- `POST /api/payments/verify` — verifies and captures a Razorpay payment before saving the order
- `POST /api/coupons/validate` — validates an active coupon against a cart subtotal
- `/api/admin/coupons` — list and manage coupons for the admin dashboard
- `GET /api/store-settings` — public store name, logo, and support contacts
- `PUT /api/admin/store-settings` — update the store profile used by the site and Razorpay Checkout

## Edit products
Edit `public/products.json`. The storefront's initial product cards are in `public/index.html`; this is a starter template and those cards can be wired to the catalogue API as the next development step.

## Important
This is a Node/Express demo storefront. Razorpay checkout requires test API keys in `.env`. Orders are stored locally in the ignored root-level `orders.json`; pending payment data is stored in the ignored `pending-payments.json`. Before accepting live payments, configure admin authentication, HTTPS, Razorpay webhooks, and production-grade order storage.
