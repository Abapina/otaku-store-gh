-- 012_security_hardening.sql: fixes from the 12 Dec 2026 security audit.
--
--   M3  Order abuse: at most 3 open unpaid orders and 5 new orders an hour per
--       customer, and unpaid online (Paystack) orders older than 24 hours are
--       cancelled automatically so they stop holding stock.
--   L1  Photo bucket: only JPEG, PNG, WebP or GIF, at most 5 MB (checked by
--       Supabase itself, not only by the admin page). No SVG.
--   L2  Profiles: name at most 100 characters, phone in a sensible format.
--   L4  A second successful payment for an already-paid order is recorded,
--       so Admin can see it and refund it.
--   L5  admin_audit_log: who changed products, prices, stock, categories,
--       roles and order status, and when.
--
-- Runs as one transaction (scripts/migrate.mjs). Safe to read top to bottom.

------------------------------------------------------------------------------
-- M3: order limits and expiry of stale unpaid online orders
------------------------------------------------------------------------------

-- Cancels unpaid Paystack orders older than 24 hours and puts their reserved
-- ready-stock back on sale. Cash-on-delivery orders are left for an admin.
-- Rows another transaction is busy with are skipped, never waited on.
create function public.expire_stale_unpaid_orders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ids uuid[];
begin
  select coalesce(array_agg(id), '{}') into v_ids
  from (
    select id from public.orders
    where status = 'pending'
      and payment_method = 'paystack'
      and paid_at is null
      and created_at < now() - interval '24 hours'
    order by id
    for update skip locked
  ) stale;

  if array_length(v_ids, 1) is null then
    return 0;
  end if;

  update public.inventory i
  set reserved = greatest(i.reserved - x.qty, 0)
  from (
    select variant_id, sum(qty)::integer as qty from public.order_items
    where order_id = any (v_ids) and fulfilment_type = 'ready_stock' and variant_id is not null
    group by variant_id
    order by variant_id
  ) x
  where i.variant_id = x.variant_id;

  update public.orders set status = 'cancelled' where id = any (v_ids);
  return array_length(v_ids, 1);
end;
$$;

revoke execute on function public.expire_stale_unpaid_orders() from public, anon, authenticated;
grant execute on function public.expire_stale_unpaid_orders() to service_role;

-- Runs before every new order (place_order is the only way to create one).
-- First frees stock held by stale orders, so the new order sees it, then
-- applies the per-customer limits. The messages are shown to the customer.
create function public.before_order_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.expire_stale_unpaid_orders();

  -- One customer placing two orders at the same instant is counted correctly
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 12));

  if (select count(*) from public.orders
      where user_id = new.user_id and status = 'pending' and paid_at is null) >= 3 then
    raise exception 'You already have 3 unpaid orders. Please pay for or cancel one before placing another.';
  end if;

  if (select count(*) from public.orders
      where user_id = new.user_id and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Too many orders in a short time. Please try again in an hour.';
  end if;

  return new;
end;
$$;

revoke execute on function public.before_order_insert() from public, anon, authenticated;

create trigger orders_before_insert before insert on public.orders
  for each row execute function public.before_order_insert();

------------------------------------------------------------------------------
-- L1: photo bucket limits, enforced by Supabase Storage itself
------------------------------------------------------------------------------

update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
where id = 'product-images';

------------------------------------------------------------------------------
-- L2: profile limits (NOT VALID: applies to every new save; existing rows are
-- left alone so this migration can never fail on old data)
------------------------------------------------------------------------------

alter table public.profiles
  add constraint profiles_display_name_length
    check (display_name is null or char_length(display_name) <= 100) not valid,
  add constraint profiles_phone_format
    check (phone is null or phone = '' or phone ~ '^\+?[0-9][0-9 -]{7,18}[0-9]$') not valid;

------------------------------------------------------------------------------
-- L4: record extra payments for an order that was already paid
------------------------------------------------------------------------------

alter table public.orders
  add column extra_payment_references text[] not null default '{}';

-- Same as 010, except: a successful payment with a NEW reference for an order
-- that is already paid is saved in extra_payment_references (once), and the
-- function returns 'duplicate'. Admin shows these so the money can be refunded.
create or replace function public.confirm_paystack_payment(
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
  select id, status, payment_method, subtotal_pesewas, currency, paid_at,
         paystack_reference, extra_payment_references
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
    if p_reference is distinct from v_order.paystack_reference
       and not (p_reference = any (v_order.extra_payment_references)) then
      update public.orders
      set extra_payment_references = array_append(extra_payment_references, p_reference)
      where id = p_order_id;
      return 'duplicate';
    end if;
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

------------------------------------------------------------------------------
-- L3 support: when the last online payment was started (used to slow down
-- repeated "Pay now" clicks in the paystack function)
------------------------------------------------------------------------------

alter table public.orders
  add column paystack_started_at timestamptz;

create or replace function public.set_paystack_reference(p_order_id uuid, p_reference text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.orders
  set paystack_reference = p_reference,
      paystack_started_at = now()
  where id = p_order_id and status = 'pending' and paid_at is null;
$$;

revoke execute on function public.set_paystack_reference(uuid, text)
  from public, anon, authenticated;
grant execute on function public.set_paystack_reference(uuid, text) to service_role;

------------------------------------------------------------------------------
-- L5: admin audit log
------------------------------------------------------------------------------

create table public.admin_audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid,                -- auth.uid() of who did it; null = database/service
  table_name text not null,
  action text not null,      -- INSERT, UPDATE, DELETE
  row_id text,
  changes jsonb not null     -- UPDATE: {"column": {"old": .., "new": ..}}; else the row
);

create index on public.admin_audit_log (at desc);

revoke all on public.admin_audit_log from anon, authenticated;
grant select on public.admin_audit_log to authenticated;
alter table public.admin_audit_log enable row level security;

-- Admins can read it. Nobody can write or edit it from the app: only the
-- trigger below (security definer) inserts rows.
create policy "Admins read audit log" on public.admin_audit_log
  for select to authenticated
  using (public.is_admin());

create function public.audit_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  v_new jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  v_changes jsonb;
begin
  if tg_op = 'UPDATE' then
    select coalesce(jsonb_object_agg(k, jsonb_build_object('old', v_old -> k, 'new', v_new -> k)), '{}')
    into v_changes
    from jsonb_object_keys(v_new) k
    where k not in ('updated_at') and (v_old -> k) is distinct from (v_new -> k);
    if v_changes = '{}' then
      return null;
    end if;
  else
    v_changes := coalesce(v_new, v_old);
  end if;

  insert into public.admin_audit_log (actor, table_name, action, row_id, changes)
  values (
    (select auth.uid()),
    tg_table_name,
    tg_op,
    coalesce(v_new, v_old) ->> case when tg_table_name = 'inventory' then 'variant_id'
                                    when tg_table_name in ('user_roles') then 'user_id'
                                    when tg_table_name = 'product_private' then 'product_id'
                                    else 'id' end,
    v_changes
  );
  return null;
end;
$$;

revoke execute on function public.audit_change() from public, anon, authenticated;

create trigger audit_products after insert or update or delete on public.products
  for each row execute function public.audit_change();
create trigger audit_product_variants after insert or update or delete on public.product_variants
  for each row execute function public.audit_change();
create trigger audit_categories after insert or update or delete on public.categories
  for each row execute function public.audit_change();
create trigger audit_product_private after insert or update or delete on public.product_private
  for each row execute function public.audit_change();
create trigger audit_user_roles after insert or update or delete on public.user_roles
  for each row execute function public.audit_change();

-- Stock: only the numbers an admin sets (not every reservation by a shopper)
create trigger audit_inventory after update on public.inventory
  for each row
  when (old.on_hand is distinct from new.on_hand
        or old.reorder_threshold is distinct from new.reorder_threshold)
  execute function public.audit_change();

-- Orders: status and payment changes (not the order being created)
create trigger audit_orders after update on public.orders
  for each row
  when (old.status is distinct from new.status
        or old.paid_at is distinct from new.paid_at
        or old.extra_payment_references is distinct from new.extra_payment_references)
  execute function public.audit_change();
