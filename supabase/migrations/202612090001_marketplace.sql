-- Marketplace schema: accounts, ordering, delivery, payments, promotions and
-- audit (design doc §§7.1–7.2). The storefront reads the public catalog with
-- the anon key; all writes below are intended to run through the API with
-- server-side authorization (service role / authenticated sessions).
--
-- Order lifecycle (§3.7):
--   placed -> confirmed -> accepted -> preparing -> ready
--   -> assigned -> picked_up -> out_for_delivery -> delivered
--   (cancelled is terminal and may occur before 'picked_up')

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  phone text not null default '',
  role text not null default 'customer' check (role in ('customer', 'restaurant_staff', 'courier', 'admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.addresses (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  label text not null default 'Home',
  address text not null,
  building text not null default '',
  instructions text not null default '',
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

-- Restaurant staff and courier identities attached to catalog restaurants.
create table if not exists public.restaurant_staff (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  staff_role text not null default 'manager' check (staff_role in ('owner', 'manager', 'staff')),
  unique (profile_id, restaurant_id)
);

create table if not exists public.restaurant_settings (
  restaurant_id uuid primary key references public.restaurants (id) on delete cascade,
  is_open boolean not null default true,
  temp_closed_reason text,
  prep_time_min integer not null default 20 check (prep_time_min between 0 and 240),
  min_order numeric(10,2) not null default 0,
  delivery_radius_km numeric(5,2) not null default 5,
  commission_rate numeric(4,2) not null default 15.00,
  hours jsonb not null default '[]'::jsonb
);

create table if not exists public.couriers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  vehicle text not null default 'Bicycle',
  rating numeric(2,1) not null default 5.0 check (rating between 0 and 5),
  is_online boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.coupons (
  code text primary key,
  discount_type text not null check (discount_type in ('percent', 'fixed', 'free_delivery')),
  value numeric(10,2) not null default 0,
  min_subtotal numeric(10,2) not null default 0,
  max_discount numeric(10,2),
  description text not null default '',
  is_active boolean not null default true,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id text primary key,
  customer_id uuid references public.profiles (id) on delete set null,
  restaurant_id uuid not null references public.restaurants (id),
  status text not null default 'placed' check (status in (
    'placed', 'confirmed', 'accepted', 'preparing', 'ready',
    'assigned', 'picked_up', 'out_for_delivery', 'delivered', 'cancelled'
  )),
  fulfillment_mode text not null default 'delivery' check (fulfillment_mode in ('delivery', 'pickup')),
  delivery_option text not null default 'standard' check (delivery_option in ('standard', 'scheduled', 'pickup')),
  scheduled_for timestamptz,
  recipient_name text not null,
  recipient_phone text not null,
  delivery_address text not null default '',
  building text not null default '',
  delivery_instructions text not null default '',
  payment_method text not null default 'card' check (payment_method in ('card', 'wallet', 'cod')),
  payment_label text not null default '',
  payment_status text not null default 'pending' check (payment_status in ('pending', 'authorized', 'paid', 'refunded', 'failed')),
  subtotal numeric(10,2) not null default 0,
  discount numeric(10,2) not null default 0,
  delivery_fee numeric(10,2) not null default 0,
  service_fee numeric(10,2) not null default 0,
  tax numeric(10,2) not null default 0,
  total numeric(10,2) not null default 0,
  coupon_code text references public.coupons (code) on delete set null,
  rejection_reason text,
  eta_minutes integer not null default 30,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id text not null references public.orders (id) on delete cascade,
  menu_item_id text not null default '',
  name text not null,
  unit_price numeric(10,2) not null,
  quantity integer not null check (quantity > 0),
  options jsonb not null default '[]'::jsonb check (jsonb_typeof(options) = 'array'),
  note text not null default ''
);

create table if not exists public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id text not null references public.orders (id) on delete cascade,
  status text not null,
  note text not null default '',
  actor text not null default 'system' check (actor in ('customer', 'restaurant', 'courier', 'admin', 'system')),
  created_at timestamptz not null default now()
);

create table if not exists public.deliveries (
  id uuid primary key default gen_random_uuid(),
  order_id text not null unique references public.orders (id) on delete cascade,
  courier_id uuid references public.couriers (id) on delete set null,
  status text not null default 'open' check (status in ('open', 'accepted', 'picked_up', 'out_for_delivery', 'delivered', 'cancelled')),
  distance_km numeric(5,2) not null default 0,
  payout numeric(10,2) not null default 0,
  pickup_address text not null default '',
  dropoff_address text not null default '',
  courier_lat double precision,
  courier_lng double precision,
  created_at timestamptz not null default now(),
  delivered_at timestamptz
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  order_id text references public.orders (id) on delete set null,
  author_name text not null default 'Guest',
  rating numeric(2,1) not null check (rating between 0 and 5),
  text text not null default '',
  is_moderated boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor text not null check (actor in ('customer', 'restaurant', 'courier', 'admin', 'system')),
  action text not null,
  detail text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists orders_restaurant_status_idx on public.orders (restaurant_id, status);
create index if not exists orders_customer_created_idx on public.orders (customer_id, created_at desc);
create index if not exists order_events_order_idx on public.order_events (order_id, created_at);
create index if not exists deliveries_status_idx on public.deliveries (status) where status <> 'delivered';
create index if not exists reviews_restaurant_idx on public.reviews (restaurant_id, created_at desc);

-- Row-level security: public catalog reads stay open; operational tables are
-- API-only until Supabase Auth policies are wired to profiles/roles.
alter table public.profiles enable row level security;
alter table public.addresses enable row level security;
alter table public.restaurant_staff enable row level security;
alter table public.restaurant_settings enable row level security;
alter table public.couriers enable row level security;
alter table public.coupons enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_events enable row level security;
alter table public.deliveries enable row level security;
alter table public.reviews enable row level security;
alter table public.audit_log enable row level security;

create policy "Public can read restaurant settings" on public.restaurant_settings
  for select to anon, authenticated using (true);
create policy "Public can read active coupons" on public.coupons
  for select to anon, authenticated using (is_active = true);
create policy "Public can read reviews" on public.reviews
  for select to anon, authenticated using (is_moderated = true);

grant select on public.restaurant_settings to anon, authenticated;
grant select on public.coupons to anon, authenticated;
grant select on public.reviews to anon, authenticated;

-- NOTE: inserts/updates on orders, order_items, order_events, deliveries and
-- audit_log are performed by the backend (service role) so pricing,
-- authorization and payment verification are never trusted from the client.
