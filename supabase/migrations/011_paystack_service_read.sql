-- 011_paystack_service_read.sql: let the paystack Edge Function READ orders.
--
-- The function signs in as service_role. This project removes default table
-- grants, so service_role could not even look up the order being paid
-- ("permission denied for table orders"). It only needs to read: every change
-- goes through confirm_paystack_payment() and set_paystack_reference() (010).
-- Safe to run more than once.

grant select on public.orders to service_role;
