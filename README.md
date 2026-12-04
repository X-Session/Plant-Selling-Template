# Verdant Node.js Storefront

A responsive botanical nursery storefront served by **Node.js + Express**.

## Requirements
- Node.js 18 or newer
- npm

## Run
```bash
npm install
npm run dev
```
Open http://localhost:3000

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
- `POST /api/orders` — validates a cart and returns a demo order total (no payment/persistence)

## Edit products
Edit `public/products.json`. The storefront's initial product cards are in `public/index.html`; this is a starter template and those cards can be wired to the catalogue API as the next development step.

## Important
This is a Node/Express application, not yet a complete production ecommerce backend. It does not include login, admin product uploads, persistent orders, Supabase, or a payment gateway. The demo newsletter and order endpoints do not store data or collect payments.
