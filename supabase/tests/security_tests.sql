-- security_tests.sql: run in the Supabase SQL Editor, ONE TEST PER RUN. All end in rollback.
-- Before Tests D to G: create the users customer@test.com and your admin account, then promote the admin.
-- Replace YOUR_EMAIL_HERE with your admin email.

-- TEST A: anonymous reads products. Expected: exactly 3 rows, NO "Unpublished Hoodie"
begin;
set local role anon;
select name from public.products;
rollback;

-- TEST B: anonymous reads private data. Expected: permission denied
begin;
set local role anon;
select * from public.product_private;
rollback;

-- TEST C: anonymous writes. Expected: permission denied
begin;
set local role anon;
insert into public.products (name, slug, price_pesewas, fulfilment_type)
values ('Hack', 'hack', 1, 'ready_stock');
rollback;

-- TEST D: customer tries to make themselves admin. Expected: permission denied for table user_roles
-- Run it again with this line in place of the update:
--   insert into public.user_roles (user_id, role) values (gen_random_uuid(), 'admin');
begin;
select set_config('request.jwt.claims',
  json_build_object('sub', (select id from auth.users where email = 'customer@test.com'),
                    'role', 'authenticated')::text, true);
set local role authenticated;
update public.user_roles set role = 'admin';
rollback;

-- TEST E: customer sees only their own data. Expected: profiles_visible = 1, am_i_admin = false, products_visible = 3
begin;
select set_config('request.jwt.claims',
  json_build_object('sub', (select id from auth.users where email = 'customer@test.com'),
                    'role', 'authenticated')::text, true);
set local role authenticated;
select count(*) as profiles_visible from public.profiles;
select public.is_admin() as am_i_admin;
select count(*) as products_visible from public.products;
rollback;

-- TEST F part 1: customer reads supplier costs. Expected: 0
begin;
select set_config('request.jwt.claims',
  json_build_object('sub', (select id from auth.users where email = 'customer@test.com'),
                    'role', 'authenticated')::text, true);
set local role authenticated;
select count(*) from public.product_private;
rollback;

-- TEST F part 2: customer writes a product. Expected: row-level security error
begin;
select set_config('request.jwt.claims',
  json_build_object('sub', (select id from auth.users where email = 'customer@test.com'),
                    'role', 'authenticated')::text, true);
set local role authenticated;
insert into public.products (name, slug, price_pesewas, fulfilment_type)
values ('Hack', 'hack', 1, 'ready_stock');
rollback;

-- TEST G: admin can do everything. Expected: am_i_admin = true, products_visible = 4, private_rows = 4
begin;
select set_config('request.jwt.claims',
  json_build_object('sub', (select id from auth.users where email = 'YOUR_EMAIL_HERE'),
                    'role', 'authenticated')::text, true);
set local role authenticated;
select public.is_admin() as am_i_admin;
select count(*) as products_visible from public.products;
select count(*) as private_rows from public.product_private;
rollback;

-- ===== Orders (migration 007). Tests J and K use the demo data from 004. =====

-- TEST H: anonymous places an order. Expected: permission denied for function place_order
begin;
set local role anon;
select public.place_order('[]'::jsonb, 'Hacker', '0241234567', 'Somewhere', 'momo');
rollback;

-- TEST I: customer writes the orders table directly. Expected: permission denied for table orders
begin;
select set_config('request.jwt.claims',
  json_build_object('sub', (select id from auth.users where email = 'customer@test.com'),
                    'role', 'authenticated')::text, true);
set local role authenticated;
insert into public.orders (user_id, payment_method, customer_name, phone, delivery_address, subtotal_pesewas)
values ((select auth.uid()), 'momo', 'Hacker', '0241234567', 'Somewhere', 1);
rollback;

-- TEST J: customer sends a fake price. Expected: subtotal_pesewas = 5000 (2 x the real 2500), reserved = 2
begin;
select set_config('request.jwt.claims',
  json_build_object('sub', (select id from auth.users where email = 'customer@test.com'),
                    'role', 'authenticated')::text, true);
set local role authenticated;
select public.place_order(
  jsonb_build_array(jsonb_build_object(
    'variant_id', (select v.id from public.product_variants v
                   join public.products p on p.id = v.product_id
                   where p.slug = 'katana-keychain'),
    'qty', 2, 'price_pesewas', 1)),
  'Test Customer', '0241234567', 'East Legon, Accra', 'momo');
select subtotal_pesewas from public.orders order by created_at desc limit 1;
reset role;
select reserved from public.inventory i
join public.product_variants v on v.id = i.variant_id
join public.products p on p.id = v.product_id
where p.slug = 'katana-keychain';
rollback;

-- TEST K: customer buys all 10 in stock, then 1 more. Expected: error "Only 0 left of Katana Keychain..."
begin;
select set_config('request.jwt.claims',
  json_build_object('sub', (select id from auth.users where email = 'customer@test.com'),
                    'role', 'authenticated')::text, true);
set local role authenticated;
select public.place_order(
  jsonb_build_array(jsonb_build_object(
    'variant_id', (select v.id from public.product_variants v
                   join public.products p on p.id = v.product_id
                   where p.slug = 'katana-keychain'),
    'qty', 10)),
  'Test Customer', '0241234567', 'East Legon, Accra', 'momo');
select public.place_order(
  jsonb_build_array(jsonb_build_object(
    'variant_id', (select v.id from public.product_variants v
                   join public.products p on p.id = v.product_id
                   where p.slug = 'katana-keychain'),
    'qty', 1)),
  'Test Customer', '0241234567', 'East Legon, Accra', 'momo');
rollback;

-- TEST L: customer changes an order's status. Expected: error "Only admins can change orders."
begin;
select set_config('request.jwt.claims',
  json_build_object('sub', (select id from auth.users where email = 'customer@test.com'),
                    'role', 'authenticated')::text, true);
set local role authenticated;
select public.admin_update_order_status(gen_random_uuid(), 'paid');
rollback;

-- ===== Wishlist (migration 008) =====

-- TEST M: customer adds to someone else's wishlist. Expected: new row violates row-level security policy
begin;
select set_config('request.jwt.claims',
  json_build_object('sub', (select id from auth.users where email = 'customer@test.com'),
                    'role', 'authenticated')::text, true);
set local role authenticated;
insert into public.wishlist_items (user_id, product_id)
values (gen_random_uuid(), (select id from public.products limit 1));
rollback;

-- ===== Customer cancel (migration 009) =====

-- TEST N: customer cancels an order that is not theirs. Expected: error "Order not found."
begin;
select set_config('request.jwt.claims',
  json_build_object('sub', (select id from auth.users where email = 'customer@test.com'),
                    'role', 'authenticated')::text, true);
set local role authenticated;
select public.cancel_my_order(gen_random_uuid());
rollback;
