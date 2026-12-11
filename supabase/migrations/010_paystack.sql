-- 010_paystack.sql: online payment (Mobile Money or card) through Paystack.
--
-- How it stays safe:
-- * The amount charged always comes from orders.subtotal_pesewas, which
--   place_order() works out from database prices. The browser never sends it.
-- * Only the "paystack" Supabase function can record a payment. It uses the
--   service role, checks the payment with Paystack's API first, then calls
--   confirm_paystack_payment(), which customers and admins cannot run.
-- * Customers still cannot write the orders table themselves (007).
--
-- The old 'momo' method (we call you, you send MoMo) stays valid so existing
-- orders keep working; the shop no longer offers it at checkout.

alter table public.orders
  drop constraint orders_payment_method_check;
alter table public.orders
  add constraint orders_payment_method_check
  check (payment_method in ('momo', 'paystack', 'cash_on_delivery'));

-- The latest Paystack reference started for this order, and when it was paid
alter table public.orders
  add column paystack_reference text unique,
  add column paid_at timestamptz;

-- place_order: unchanged from 007 except that 'paystack' is now allowed.
create or replace function public.place_order(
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

  if coalesce(p_payment_method, '') not in ('momo', 'paystack', 'cash_on_delivery') then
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

-- confirm_paystack_payment: called ONLY by the paystack Supabase function
-- (service role) after Paystack's API has confirmed the payment succeeded.
-- Checks the amount and currency against the order once more.
-- Returns what happened: 'paid', 'already_paid', or 'not_pending' (for example
-- the customer cancelled while paying: the money arrived, so an admin should
-- refund or reopen it; paid_at is still recorded so it shows in Admin).
create function public.confirm_paystack_payment(
  p_order_id uuid,
  p_reference text,
  p_amount_pesewas integer,
  p_currency text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order record;
begin
  select id, status, payment_method, subtotal_pesewas, currency, paid_at
  into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'Order not found.';
  end if;
  if v_order.payment_method <> 'paystack' then
    raise exception 'This order is not paid through Paystack.';
  end if;
  if p_amount_pesewas is distinct from v_order.subtotal_pesewas
     or upper(coalesce(p_currency, '')) <> v_order.currency then
    raise exception 'Payment amount does not match the order.';
  end if;

  if v_order.paid_at is not null then
    return 'already_paid';
  end if;

  update public.orders
  set paid_at = now(),
      paystack_reference = p_reference,
      status = case when status = 'pending' then 'paid' else status end
  where id = p_order_id;

  return case when v_order.status = 'pending' then 'paid' else 'not_pending' end;
end;
$$;

revoke execute on function public.confirm_paystack_payment(uuid, text, integer, text)
  from public, anon, authenticated;
grant execute on function public.confirm_paystack_payment(uuid, text, integer, text)
  to service_role;

-- set_paystack_reference: also service role only. Saves the reference of a
-- payment the function has just started, so it can be checked later.
create function public.set_paystack_reference(p_order_id uuid, p_reference text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.orders
  set paystack_reference = p_reference
  where id = p_order_id and status = 'pending' and paid_at is null;
$$;

revoke execute on function public.set_paystack_reference(uuid, text)
  from public, anon, authenticated;
grant execute on function public.set_paystack_reference(uuid, text) to service_role;
