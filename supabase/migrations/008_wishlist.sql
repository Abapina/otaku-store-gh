-- 008_wishlist.sql: each signed-in customer's saved products.
-- One row per (user, product). Customers can only see, add and remove their OWN rows.
-- Unpublished products stay hidden: the products table's own RLS hides them
-- when the app joins wishlist rows to products.

create table public.wishlist_items (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

create index on public.wishlist_items (user_id, created_at desc);

-- LOCK 1: grants. No update (there is nothing to edit), nothing for anon.
revoke all on public.wishlist_items from anon, authenticated;
grant select, insert, delete on public.wishlist_items to authenticated;

-- LOCK 2: row level security. Only your own rows, and you can only add rows for yourself.
alter table public.wishlist_items enable row level security;

create policy "Read own wishlist" on public.wishlist_items
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Add to own wishlist" on public.wishlist_items
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "Remove from own wishlist" on public.wishlist_items
  for delete to authenticated
  using (user_id = (select auth.uid()));
