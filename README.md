# goodfood marketplace

A responsive Next.js food delivery marketplace demo inspired by Foodpanda / Deliveroo / Uber Eats, built to the project design document. It covers the four applications of the marketplace — **customer website**, **restaurant portal**, **delivery partner app** and **admin dashboard** — sharing one in-browser marketplace state so orders flow end to end.

Sample images, restaurants, prices and offers are illustrative, not real offers.

## What's implemented

**Customer website** (design doc §3)
- Homepage: hero with address input, food categories, promotions, featured restaurants, popular dishes, full footer.
- Restaurant listing (`/restaurants`): search, cuisine / rating / delivery fee / delivery time / promotion / open-now filters, sorting (popularity, rating, time, fee, price).
- Restaurant detail (`/restaurant/[id]`): cover, rating, hours, delivery info, promotions, menu categories, item customization (size, toppings, sides, spice level, special instructions, quantity), customer reviews.
- Shopping bag (`/cart`): quantities, per-line instructions, coupon codes, fee breakdown (subtotal, discount, delivery fee, service fee, tax), one-restaurant-per-checkout rule, minimum-order enforcement.
- Checkout (`/checkout`): delivery info, delivery options (standard / scheduled / self-pickup), payment methods (card / digital wallet / cash on delivery), explicit order confirmation before simulated payment.
- Order tracking (`/order/[id]`): 9-step lifecycle timeline (§3.7), live ETA, courier card, illustrative map, cancellation where permitted, support.
- Account (`/account`): order history, profile, saved addresses, payment methods, favourites, reviews, coupons, demo reset.

**Restaurant portal** (`/portal/restaurant`, §4): dashboard KPIs, live order board (accept / reject with reason / preparing / ready / receipts), menu CRUD with availability toggles, settings (open/closed, temporary closure, prep time, minimum order, delivery radius, opening hours).

**Delivery app** (`/portal/delivery`, §5): online toggle, open delivery tasks, pickup → delivery workflow, history and earnings.

**Admin dashboard** (`/portal/admin`, §6): platform KPIs (orders, revenue, GMV, commission, cancellation rate, avg delivery time), order management with simulated demo refunds, vendor management, coupon management, courier management, audit log.

Orders placed on the customer site appear instantly in the portals (shared localStorage state with cross-tab sync) — open two tabs to drive the same order from both sides.

## Run locally

```sh
npm install
npm run dev
```

Open http://localhost:3000. Copy `.env.example` to `.env.local` and configure the Supabase URL, publishable/anon key, and server-only Supabase secret key. Without a configured or reachable database, the storefront falls back to sample data. Apply all migrations in `supabase/migrations/` to an empty Supabase project, then optionally run `supabase/seed.sql` once to populate illustrative catalog data. Public clients can only read active restaurants and moderated review fields; review-linked order IDs are not exposed, and account/order access is RLS-scoped. The hardening migration resets grants/defaults for objects created by the `postgres` migration role; use that role for application migrations and enable RLS on every new table. On the connected project, `postgres` is not a member or superuser of provider-owned `supabase_admin`, so it cannot alter that role’s broad public-schema defaults. Do not create application objects as `supabase_admin`; `supabase/manual/supabase_admin_public_defaults.sql` contains the prepared remediation for an authorized platform-admin session, but the connected `postgres` role cannot apply it. Never expose the Supabase secret/service-role key.

## Authentication & payments

Real auth and payments are wired end-to-end and **degrade gracefully** when a service is not configured:

- **Auth** (`/login`, `/signup`): Supabase Auth email/password with cookie sessions refreshed by `middleware.ts`; email confirmation is required. Checkout requires sign-in when Supabase is configured. Profiles are auto-created by a restricted `auth.users` trigger.
- **Payments**: `POST /api/orders` validates item options and re-prices the cart **server-side** (the client totals are never trusted) and, when `STRIPE_SECRET_KEY` is set, creates a Stripe Checkout session (SGD). The webhook verifies signed events and confirms only the exact linked session when its paid amount/currency match the stored order. Order history is stored in Supabase with per-customer RLS.
- **Order actions**: the server API accepts only customer cancellations for eligible unpaid COD/simulated orders. Portal status changes remain demo-only until staff/courier authentication and role-scoped APIs are implemented.
- **Demo fallback**: without Stripe keys the flow is a clearly-labelled simulated payment; without Supabase the storefront uses local sample data.

Environment variables (see `.env.example`): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (store a Supabase `sb_secret_...` key here; server-only), `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`, and `APP_URL` as the canonical HTTPS Stripe redirect origin whenever payments are enabled in production. In Stripe, point a webhook endpoint at `https://<your-domain>/api/webhooks/stripe` with `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, and `charge.refunded` events.

## Demo state

In demo mode (when the backend is not configured), bag, orders, portal edits and reviews are stored in browser local storage; “Reset demo data” restores the illustrative sample state. With Supabase and Stripe configured, checkout orders and verified payments use the server-backed flow described above.

## Scope and safety

This is a working marketplace prototype, **not a production MVP**. Data, offers, delivery times and fees are examples. Real customer authentication (Supabase Auth) and real payments (Stripe Checkout + webhook verification) activate when the environment keys below are set. GPS tracking, push/email/SMS notifications and multi-staff logins are not implemented. Production use still needs transactional order writes, staff/courier identity and role-scoped APIs, rate limiting, monitoring, and a security review. The signup form's 12-character rule is only client-side; direct Auth API requests can bypass it until Supabase Auth enforces the minimum server-side. Before public launch, set a 12-character minimum, enable compromised-password checks and CAPTCHA (including client token integration and provider keys), configure reliable custom SMTP, and enable password/email-change notifications.

## Tech stack

Next.js 15 (App Router) · React 19 · TypeScript · Lucide icons · Supabase Postgres (catalog + marketplace schema) · Supabase Auth (email/password, cookie sessions via `@supabase/ssr`) · Stripe Checkout (hosted, verified by webhook) · Deployable to Vercel (`vercel.json`).

## Deploy

Deploy the repository to a Next.js Vercel project and configure `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and the server-only `SUPABASE_SERVICE_ROLE_KEY` (prefer a Supabase `sb_secret_...` key). Configure the Stripe secrets and exact `APP_URL` if payments are enabled. The project serves sample catalog data if the catalog is empty or unavailable, but order persistence requires the server key.
