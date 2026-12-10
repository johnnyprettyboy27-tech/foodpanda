-- Security hardening for the marketplace schema.
--
-- The project's default public-schema grants allowed anon/authenticated to
-- TRUNCATE and create triggers on application tables, and service_role did not
-- have the CRUD grants required by the server API. This migration resets the
-- grants to an explicit allow-list and applies the same safe defaults for
-- future objects created by postgres (the application migration owner).

-- Remove broad direct access to every current public relation. RLS is still
-- required, but grants are an independent control and TRUNCATE bypasses RLS.
revoke all privileges on all tables in schema public
  from public, anon, authenticated, service_role;
revoke all privileges on all sequences in schema public
  from public, anon, authenticated, service_role;
revoke execute on all functions in schema public
  from public, anon, authenticated, service_role;
revoke create on schema public from public, anon, authenticated;

-- Server-side API access only. The service key remains server-only and
-- service_role bypasses RLS by design; do not put its key in browser code.
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Public read access is limited to the storefront catalog and moderated
-- reviews. Coupon schedules and restaurant settings include non-public
-- operational/commercial fields, so they are server-only.
grant select on public.restaurants to anon, authenticated;
grant select on public.reviews to anon, authenticated;
drop policy if exists "Public can read restaurant settings" on public.restaurant_settings;
drop policy if exists "Public can read active coupons" on public.coupons;

-- Customer-facing account and order reads are scoped by the existing RLS
-- policies. Profile changes are limited to editable fields; a client cannot
-- promote its own profile by updating the role column.
grant select on public.profiles, public.orders, public.order_items, public.order_events to authenticated;
revoke update on public.profiles from public, anon, authenticated, service_role;
revoke update (id, full_name, phone, role, created_at)
  on public.profiles from public, anon, authenticated, service_role;
grant update (full_name, phone) on public.profiles to authenticated;

-- Keep RLS in force even for table owners that are not BYPASSRLS roles.
alter table public.restaurants force row level security;
alter table public.profiles force row level security;
alter table public.addresses force row level security;
alter table public.restaurant_staff force row level security;
alter table public.restaurant_settings force row level security;
alter table public.couriers force row level security;
alter table public.coupons force row level security;
alter table public.orders force row level security;
alter table public.order_items force row level security;
alter table public.order_events force row level security;
alter table public.deliveries force row level security;
alter table public.reviews force row level security;
alter table public.audit_log force row level security;

-- The auth.users trigger is the only supported path for creating a profile.
-- Pin its search path and keep the SECURITY DEFINER function out of the public
-- RPC surface. Trigger execution itself does not require clients to call it.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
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
revoke execute on function public.handle_new_user() from public, anon, authenticated, service_role;

-- Restrict future object grants made by the role used for application
-- migrations. Public clients get no automatic table, sequence, or RPC access;
-- service_role receives only the CRUD privileges needed by server code.
alter default privileges for role postgres in schema public
  revoke all privileges on tables from public, anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant select, insert, update, delete on tables to service_role;
alter default privileges for role postgres in schema public
  revoke all privileges on sequences from public, anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant usage, select on sequences to service_role;
alter default privileges for role postgres
  revoke execute on functions from public;
alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated, service_role;
