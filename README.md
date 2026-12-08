# goodfood marketplace

A responsive Next.js customer storefront prototype for a food marketplace. It includes discovery, search, cuisine filters, restaurant menus, a single-restaurant sample bag, and delivery/pickup browsing. Sample images and restaurants are illustrative, not real offers.

## Run locally

```sh
npm install
npm run dev
```

Open http://localhost:3000. Copy `.env.example` to `.env.local` and set the Supabase project URL and **publishable/anon** key to read the public catalog. Without a configured or reachable database, the app falls back to sample data. Apply `supabase/migrations/202612080001_catalog.sql` to an empty Supabase project first, then optionally run `supabase/seed.sql` once to populate illustrative data. The public catalog uses row-level security and only grants reads of active records. Do not expose the service-role key.

## Scope and safety

This is a storefront prototype, **not the full MVP described in the design brief**. Data, offers, delivery times and fees are examples. The bag is in-memory only. Sign-in, checkout, payments, actual delivery availability, order persistence/tracking, restaurant and admin portals, and backend authorization are not implemented. No real orders or payments can be placed. Production use needs server-side pricing and validation, transactional orders, payment verification, staff isolation, monitoring, and security review.

## Deploy

Deploy the repository to a Next.js Vercel project and configure `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in the project environment. The project will serve sample data if the catalog is empty or unavailable.
