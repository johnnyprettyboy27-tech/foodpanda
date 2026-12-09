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

**Admin dashboard** (`/portal/admin`, §6): platform KPIs (orders, revenue, GMV, commission, cancellation rate, avg delivery time), order management with refunds, vendor management, coupon management, courier management, audit log.

Orders placed on the customer site appear instantly in the portals (shared localStorage state with cross-tab sync) — open two tabs to drive the same order from both sides.

## Run locally

```sh
npm install
npm run dev
```

Open http://localhost:3000. Copy `.env.example` to `.env.local` and set the Supabase project URL and **publishable/anon** key to read the public catalog. Without a configured or reachable database, the app falls back to sample data. Apply `supabase/migrations/202612080001_catalog.sql` and `supabase/migrations/202612090001_marketplace.sql` to an empty Supabase project first, then optionally run `supabase/seed.sql` once to populate illustrative catalog data. The public catalog uses row-level security and only grants reads of active records. Do not expose the service-role key.

## Demo state

Bag, orders, portal edits and reviews are stored in your browser's local storage only. “Reset demo data” on the account page restores the seeded sample state. No real orders or payments can be placed.

## Scope and safety

This is a working marketplace prototype, **not a production MVP**. Data, offers, delivery times and fees are examples. Sign-in/auth, real payment processing (Stripe / regional gateways), GPS map tracking, push/email/SMS notifications and server-side order writes are not implemented — the Supabase schema in `supabase/migrations/` models the production data layer and RLS, with writes reserved for a backend service. Production use needs server-side pricing and validation, transactional orders, payment verification, staff isolation (restaurant staff and courier roles), monitoring, and security review.

## Tech stack

Next.js 15 (App Router) · React 19 · TypeScript · Lucide icons · Supabase Postgres (catalog + marketplace schema) · Deployable to Vercel (`vercel.json`).

## Deploy

Deploy the repository to a Next.js Vercel project and configure `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in the project environment. The project will serve sample data if the catalog is empty or unavailable.
