-- 007_orders.sql: orders, order items, and the two functions that change them.
--
-- How it stays safe:
-- * Customers can READ their own orders but can never INSERT or UPDATE the
--   tables directly (no grants). The only way in is place_order(), which runs
--   on the server, looks up the real prices, checks stock and reserves it,
--   all in one transaction. Prices sent from the browser are never used.
-- * Only admins can change an order's status, through admin_update_order_status().
--
-- Payment is manual for now: MoMo transfer or cash on delivery, confirmed by an admin.
--
-- Stock life cycle for READY-STOCK items (pre-orders never touch stock):
--   place order -> inventory.reserved += qty
--   shipped     -> on_hand -= qty and reserved -= qty (the item has left)
--   cancelled   -> reserved -= qty (back on sale)

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number bigint generated always as identity (start with 1001) unique,
  user_id uuid not null references auth.users(id) on delete restrict,
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'shipped', 'delivered', 'cancelled')),
  payment_method text not null check (payment_method in ('momo', 'cash_on_delivery')),
  customer_name text not null check (char_length(customer_name) between 2 and 100),
  phone text not null check (phone ~ '^\+?[0-9]{9,15}$'),
  delivery_address text not null check (char_length(delivery_address) between 5 and 300),
  notes text check (notes is null or char_length(notes) <= 500),
  subtotal_pesewas integer not null check (subtotal_pesewas >= 0),
  currency text not null default 'GHS',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Each line keeps a COPY of the name and price at the time of the order, so
-- later product edits never change what the customer agreed to pay.
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  variant_id uuid references public.product_variants(id) on delete set null,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  variant_name text,
  fulfilment_type text not null check (fulfilment_type in ('ready_stock', 'pre_order')),
  unit_price_pesewas integer not null check (unit_price_pesewas >= 0),
  qty integer not null check (qty between 1 and 10),
  line_total_pesewas integer not null check (line_total_pesewas >= 0)
);

create index on public.orders (user_id, created_at desc);
create index on public.orders (status, created_at desc);
create index on public.order_items (order_id);

create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

-- LOCK 1: grants. Read-only for signed-in users; nothing at all for anon.
revoke all on public.orders, public.order_items from anon, authenticated;
grant select on public.orders, public.order_items to authenticated;

-- LOCK 2: row level security. Your own orders, or every order if admin.
alter table public.orders      enable row level security;
alter table public.order_items enable row level security;

create policy "Read own orders or admin" on public.orders
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

create policy "Read own order items or admin" on public.order_items
  for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.orders o
      where o.id = order_items.order_id and o.user_id = (select auth.uid())
    )
  );

-- place_order: the ONLY way to create an order.
-- p_items is a JSON array like [{"variant_id": "...", "qty": 2}, ...].
-- Returns the new order's id. Errors raised here use friendly messages that
-- the app shows to the customer as they are.
create function public.place_order(
  p_items jsonb,
  p_customer_name text,
  p_phone text,
  p_delivery_address text,
  p_payment_method text,
  p_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_order_id uuid;
  v_subtotal integer := 0;
  v_count integer;
  v_line record;
  v_available integer;
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[\s-]', '', 'g');
begin
  if v_user_id is null then
    raise exception 'Please log in to place an order.';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'Your cart is empty.';
  end if;
  v_count := jsonb_array_length(p_items);
  if v_count = 0 then
    raise exception 'Your cart is empty.';
  end if;
  if v_count > 20 then
    raise exception 'Too many different items in one order (max 20).';
  end if;
  if (select count(distinct e ->> 'variant_id') from jsonb_array_elements(p_items) e) <> v_count then
    raise exception 'Your cart has the same item twice. Please refresh your cart.';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_items) e
    -- CASE makes Postgres check the type BEFORE converting to a number
    where case
      when jsonb_typeof(e -> 'qty') is distinct from 'number' then true
      else (e ->> 'qty')::numeric not between 1 and 10
        or (e ->> 'qty')::numeric <> trunc((e ->> 'qty')::numeric)
    end
  ) then
    raise exception 'Each item quantity must be a whole number from 1 to 10.';
  end if;

  if coalesce(p_payment_method, '') not in ('momo', 'cash_on_delivery') then
    raise exception 'Choose a payment method.';
  end if;
  if char_length(trim(coalesce(p_customer_name, ''))) not between 2 and 100 then
    raise exception 'Enter your name.';
  end if;
  if v_phone !~ '^\+?[0-9]{9,15}$' then
    raise exception 'Enter a valid phone number.';
  end if;
  if char_length(trim(coalesce(p_delivery_address, ''))) not between 5 and 300 then
    raise exception 'Enter your delivery address.';
  end if;
  if char_length(coalesce(p_notes, '')) > 500 then
    raise exception 'Notes are too long (max 500 characters).';
  end if;

  insert into public.orders (
    user_id, payment_method, customer_name, phone, delivery_address, notes, subtotal_pesewas
  ) values (
    v_user_id, p_payment_method, trim(p_customer_name), v_phone, trim(p_delivery_address),
    nullif(trim(coalesce(p_notes, '')), ''), 0
  )
  returning id into v_order_id;

  -- Go through the items in a fixed order (by variant id). Two orders placed
  -- at the same moment then lock stock rows in the same order and can never
  -- deadlock each other.
  for v_line in
    select
      (e ->> 'variant_id')::uuid as variant_id,
      (e ->> 'qty')::integer as qty
    from jsonb_array_elements(p_items) e
    order by 1
  loop
    declare
      v_variant record;
    begin
      select
        v.id, v.name as variant_name, p.id as product_id, p.name as product_name,
        p.fulfilment_type, coalesce(v.price_pesewas, p.price_pesewas) as price
      into v_variant
      from public.product_variants v
      join public.products p on p.id = v.product_id
      where v.id = v_line.variant_id and v.is_active and p.is_active;

      if not found then
        raise exception 'An item in your cart is no longer available. Please refresh your cart.';
      end if;

      if v_variant.fulfilment_type = 'ready_stock' then
        -- "for update" locks this stock row until the order is saved, so two
        -- shoppers can never both buy the last one
        select on_hand - reserved into v_available
        from public.inventory
        where variant_id = v_variant.id
        for update;

        if coalesce(v_available, 0) < v_line.qty then
          raise exception 'Only % left of %. Please lower the quantity.',
            greatest(coalesce(v_available, 0), 0), v_variant.product_name;
        end if;

        update public.inventory
        set reserved = reserved + v_line.qty
        where variant_id = v_variant.id;
      end if;

      insert into public.order_items (
        order_id, variant_id, product_id, product_name, variant_name, fulfilment_type,
        unit_price_pesewas, qty, line_total_pesewas
      ) values (
        v_order_id, v_variant.id, v_variant.product_id, v_variant.product_name,
        nullif(v_variant.variant_name, 'Default'), v_variant.fulfilment_type,
        v_variant.price, v_line.qty, v_variant.price * v_line.qty
      );

      v_subtotal := v_subtotal + v_variant.price * v_line.qty;
    end;
  end loop;

  update public.orders set subtotal_pesewas = v_subtotal where id = v_order_id;

  return v_order_id;
end;
$$;

revoke execute on function public.place_order(jsonb, text, text, text, text, text)
  from public, anon;
grant execute on function public.place_order(jsonb, text, text, text, text, text)
  to authenticated;

-- admin_update_order_status: admins move an order along and stock follows.
-- Allowed moves:
--   pending -> paid, shipped, cancelled
--   paid    -> shipped, cancelled
--   shipped -> delivered
-- delivered and cancelled are final.
create function public.admin_update_order_status(p_order_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current text;
begin
  if not public.is_admin() then
    raise exception 'Only admins can change orders.';
  end if;

  -- Lock the order so two admins clicking at once cannot both apply a change
  select status into v_current from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found.';
  end if;

  if p_status is null or not (
    (v_current = 'pending' and p_status in ('paid', 'shipped', 'cancelled'))
    or (v_current = 'paid' and p_status in ('shipped', 'cancelled'))
    or (v_current = 'shipped' and p_status = 'delivered')
  ) then
    raise exception 'An order that is % cannot be marked %.', v_current, p_status;
  end if;

  if p_status = 'shipped' then
    -- The items have left: take them out of stock and out of "reserved".
    -- Sorted by variant id, like place_order, so locks never deadlock.
    update public.inventory i
    set on_hand = i.on_hand - x.qty,
        reserved = i.reserved - x.qty
    from (
      select variant_id, qty from public.order_items
      where order_id = p_order_id and fulfilment_type = 'ready_stock' and variant_id is not null
      order by variant_id
    ) x
    where i.variant_id = x.variant_id;
  elsif p_status = 'cancelled' then
    -- Put the reserved items back on sale
    update public.inventory i
    set reserved = greatest(i.reserved - x.qty, 0)
    from (
      select variant_id, qty from public.order_items
      where order_id = p_order_id and fulfilment_type = 'ready_stock' and variant_id is not null
      order by variant_id
    ) x
    where i.variant_id = x.variant_id;
  end if;

  update public.orders set status = p_status where id = p_order_id;
end;
$$;

revoke execute on function public.admin_update_order_status(uuid, text) from public, anon;
grant execute on function public.admin_update_order_status(uuid, text) to authenticated;
