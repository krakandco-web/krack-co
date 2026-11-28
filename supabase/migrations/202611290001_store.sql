begin;

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null default '',
  phone text,
  created_at timestamptz not null default now()
);

create table public.staff_roles (
  user_id uuid primary key references auth.users on delete cascade,
  role text not null check (role in ('admin', 'staff'))
);

create function public.is_store_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists(select 1 from public.staff_roles where user_id = auth.uid() and role = 'admin') $$;
revoke all on function public.is_store_admin() from public;
grant execute on function public.is_store_admin() to authenticated;

create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  full_name text not null check (length(trim(full_name)) between 1 and 160),
  phone text not null check (phone ~ '^[+]?[0-9]{10,15}$'),
  line1 text not null check (length(trim(line1)) between 1 and 160),
  line2 text not null default '',
  city text not null check (length(trim(city)) between 1 and 100),
  state text not null check (length(trim(state)) between 1 and 100),
  pin text not null check (pin ~ '^[1-9][0-9]{5}$'),
  country_code text not null default 'IN' check (country_code = 'IN'),
  unique (user_id)
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  description text not null default '',
  display_order integer not null default 0,
  active boolean not null default false
);

create table public.collections (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  description text not null default '',
  active boolean not null default false
);

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact_name text,
  email text,
  phone text,
  active boolean not null default true
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  description text not null,
  category_id uuid not null references public.categories,
  collection_id uuid references public.collections,
  supplier_id uuid not null references public.suppliers,
  active boolean not null default false,
  featured boolean not null default false,
  created_at timestamptz not null default now()
);
create index products_category on public.products(category_id);
create index products_supplier on public.products(supplier_id);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products on delete cascade,
  path text not null check (path ~ '^[a-zA-Z0-9_/-]+[.](webp|png|jpe?g)$'),
  alt_text text not null,
  display_order integer not null default 0,
  unique (product_id, display_order)
);

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products on delete cascade,
  sku text unique not null,
  pack_size text not null,
  price_paise integer not null check (price_paise between 1 and 10000000),
  active boolean not null default false,
  display_order integer not null default 0
);
create index variants_product on public.product_variants(product_id, display_order);

create table public.inventory (
  variant_id uuid primary key references public.product_variants on delete cascade,
  on_hand integer not null default 0 check (on_hand >= 0),
  reserved integer not null default 0 check (reserved between 0 and on_hand)
);

create table public.shipping_rates (
  pin_prefix text primary key check (pin_prefix ~ '^[0-9]{1,6}$'),
  fee_paise integer not null check (fee_paise between 0 and 100000),
  cod_enabled boolean not null default false,
  active boolean not null default false
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  checkout_key uuid unique not null,
  user_id uuid references auth.users on delete set null,
  guest_token_hash text not null,
  request_hash text not null check (request_hash ~ '^[a-f0-9]{64}$'),
  email text not null,
  address jsonb not null,
  subtotal_paise integer not null check (subtotal_paise > 0),
  shipping_paise integer not null check (shipping_paise >= 0),
  total_paise integer generated always as (subtotal_paise + shipping_paise) stored,
  payment_method text not null check (payment_method in ('cod', 'razorpay')),
  status text not null check (status in ('awaiting_payment','confirmed','cancelled','fulfilled')),
  created_at timestamptz not null default now()
);
create index orders_user_created on public.orders(user_id, created_at desc);

create table public.order_fulfillments (
  order_id uuid not null references public.orders,
  supplier_id uuid not null references public.suppliers,
  status text not null default 'pending' check (status in ('pending','processing','shipped','delivered','cancelled')),
  carrier text,
  tracking_number text,
  primary key (order_id, supplier_id)
);

create table public.order_items (
  order_id uuid not null,
  variant_id uuid not null references public.product_variants,
  supplier_id uuid not null,
  sku text not null,
  product_name text not null,
  pack_size text not null,
  quantity integer not null check (quantity between 1 and 99),
  unit_price_paise integer not null check (unit_price_paise > 0),
  primary key (order_id, variant_id),
  foreign key (order_id, supplier_id) references public.order_fulfillments
);

create table public.payments (
  order_id uuid primary key references public.orders,
  gateway_order_id text unique,
  gateway_payment_id text unique,
  status text not null check (status in ('pending','captured','cod_due','cod_collected','cancelled')),
  verified_at timestamptz
);

create table public.payment_events (
  id text primary key,
  received_at timestamptz not null default now()
);

create table public.newsletter_subscribers (
  email text primary key check (email = lower(email)),
  consent_at timestamptz not null default now()
);

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  subject text not null,
  message text not null,
  created_at timestamptz not null default now()
);

do $$
declare tbl text;
begin
  foreach tbl in array array['profiles','staff_roles','addresses','categories','collections','suppliers','products','product_images','product_variants','inventory','shipping_rates','orders','order_fulfillments','order_items','payments','payment_events','newsletter_subscribers','contact_messages'] loop
    execute format('alter table public.%I enable row level security', tbl);
    execute format('revoke all on public.%I from anon, authenticated', tbl);
    execute format('grant all on public.%I to service_role', tbl);
  end loop;

  foreach tbl in array array['categories','collections','suppliers','products','product_images','product_variants','inventory','shipping_rates'] loop
    execute format('grant select,insert,update,delete on public.%I to authenticated', tbl);
    execute format('create policy admin_manage on public.%I to authenticated using ((select public.is_store_admin())) with check ((select public.is_store_admin()))', tbl);
  end loop;
end $$;

grant select on public.categories, public.collections, public.products, public.product_images, public.product_variants to anon;
revoke select on public.products from anon, authenticated;
grant select (id, slug, name, description, category_id, collection_id, active, featured, created_at) on public.products to anon, authenticated;
create policy public_categories on public.categories for select to anon, authenticated using (active);
create policy public_collections on public.collections for select to anon, authenticated using (active);
create policy public_products on public.products for select to anon, authenticated using (
  active and exists (select 1 from public.categories c where c.id = category_id and c.active)
);
create policy public_images on public.product_images for select to anon, authenticated using (
  exists (select 1 from public.products p where p.id = product_id and p.active)
);
create policy public_variants on public.product_variants for select to anon, authenticated using (
  active and exists (select 1 from public.products p where p.id = product_id and p.active)
);

grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.addresses to authenticated;
create policy own_profile on public.profiles to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy own_address on public.addresses to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select (id, status, payment_method, subtotal_paise, shipping_paise, total_paise, created_at, user_id) on public.orders to authenticated;
grant select (order_id, status, carrier, tracking_number) on public.order_fulfillments to authenticated;
grant select (order_id, sku, product_name, pack_size, quantity, unit_price_paise) on public.order_items to authenticated;
grant select (order_id, status, verified_at) on public.payments to authenticated;
create policy own_orders on public.orders for select to authenticated using (user_id = (select auth.uid()) or (select public.is_store_admin()));
create policy own_fulfillment on public.order_fulfillments for select to authenticated using (exists(select 1 from public.orders o where o.id = order_id));
create policy own_order_items on public.order_items for select to authenticated using (exists(select 1 from public.orders o where o.id = order_id));
create policy own_payments on public.payments for select to authenticated using (exists(select 1 from public.orders o where o.id = order_id));

commit;

