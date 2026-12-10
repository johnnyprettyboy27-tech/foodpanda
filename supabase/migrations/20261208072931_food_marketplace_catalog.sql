-- Public sample catalog only. No ordering, account or payment data is stored here.
create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  cuisine text not null,
  rating numeric(2,1) not null check (rating between 0 and 5),
  reviews text not null,
  time text not null,
  fee text not null,
  minimum text not null,
  image text not null,
  badge text not null default '',
  category text not null,
  price text not null,
  menu jsonb not null default '[]'::jsonb check (jsonb_typeof(menu) = 'array'),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index restaurants_active_category_idx on public.restaurants (category) where is_active;
alter table public.restaurants enable row level security;
create policy "Public can read active restaurants" on public.restaurants for select to anon, authenticated using (is_active = true);
grant select on public.restaurants to anon, authenticated;
