-- 009_customer_cancel_order.sql: customers can cancel their OWN orders while
-- they are still unpaid ("pending"). Paid orders involve money, so only an
-- admin can cancel those (admin_update_order_status from 007).
-- Cancelling puts reserved ready-stock items back on sale, exactly like an admin cancel.

create function public.cancel_my_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
begin
  if (select auth.uid()) is null then
    raise exception 'Please log in.';
  end if;

  -- Only YOUR order, locked so an admin cannot change it at the same moment
  select status into v_status
  from public.orders
  where id = p_order_id and user_id = (select auth.uid())
  for update;

  if not found then
    raise exception 'Order not found.';
  end if;

  if v_status <> 'pending' then
    raise exception 'This order can no longer be cancelled online. Please contact us.';
  end if;

  -- Put the reserved items back on sale (same order of locking as 007)
  update public.inventory i
  set reserved = greatest(i.reserved - x.qty, 0)
  from (
    select variant_id, qty from public.order_items
    where order_id = p_order_id and fulfilment_type = 'ready_stock' and variant_id is not null
    order by variant_id
  ) x
  where i.variant_id = x.variant_id;

  update public.orders set status = 'cancelled' where id = p_order_id;
end;
$$;

revoke execute on function public.cancel_my_order(uuid) from public, anon;
grant execute on function public.cancel_my_order(uuid) to authenticated;
