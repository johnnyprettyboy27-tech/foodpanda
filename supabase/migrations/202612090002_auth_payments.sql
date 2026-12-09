-- Real authentication + payments support (design doc §7.1 "Auth.js / Managed
-- Identity", "Stripe"). Supabase Auth signs customers in; Stripe Checkout
-- verifies payments server-side.
--
-- 1) Profile rows are created automatically for every auth user.
-- 2) Signed-in customers can read their own profile, orders, items and events
--    (writes stay API-only via the service role, so pricing is never trusted
--    from the client).
-- 3) Orders gain Stripe bookkeeping columns.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'phone', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Payment status gains 'simulated' for demo-mode orders placed without Stripe.
alter table public.orders drop constraint if exists orders_payment_status_check;
alter table public.orders add constraint orders_payment_status_check
  check (payment_status in ('pending', 'authorized', 'paid', 'refunded', 'failed', 'simulated'));

alter table public.orders add column if not exists stripe_session_id text;
alter table public.orders add column if not exists paid_at timestamptz;
alter table public.orders add column if not exists restaurant_name text not null default '';
alter table public.orders add column if not exists restaurant_image text not null default '';
create index if not exists orders_stripe_session_idx on public.orders (stripe_session_id) where stripe_session_id is not null;

-- Customers read their own data (auth.uid() from the Supabase JWT).
create policy "Users can read own profile" on public.profiles
  for select to authenticated using (auth.uid() = id);
create policy "Users can update own profile" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

create policy "Customers can read own orders" on public.orders
  for select to authenticated using (customer_id = auth.uid());
create policy "Customers can read own order items" on public.order_items
  for select to authenticated using (
    exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid())
  );
create policy "Customers can read own order events" on public.order_events
  for select to authenticated using (
    exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid())
  );
