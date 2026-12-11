# Database migrations

This folder contains the SQL that sets up the Otaku Store GH database. The migration
runner (`scripts/migrate.mjs`) applies the files in `supabase/migrations/` in filename
order and records each file it has applied, so a file only runs once.

## Migration files, in the order they run

1. **001_tables.sql** — Creates the main tables: `user_roles`, `profiles`, `categories`,
   `products`, `product_variants`, `inventory`, and `product_private`. It also adds a few
   indexes.
2. **002_functions_and_triggers.sql** — Adds helper functions (`set_updated_at`,
   `is_admin`, `handle_new_user`) and triggers. In particular, a new signup automatically
   gets a profile and a `customer` role.
3. **003_grants_and_rls.sql** — Sets grants and turns on Row Level Security (RLS). This is
   what stops the public from reading private data and stops customers from editing
   products or giving themselves the admin role.
4. **004_demo_seed.sql** — Demo data only. The migrate runner skips this file unless you
   pass `--with-seed`. It includes an "Unpublished Hoodie" that must never be visible to
   the public.
5. **005_storage_policies.sql** — Creates the public `product-images` storage bucket and
   allows only admins to upload, replace, or delete images.
6. **006_google_display_name.sql** — Updates the signup trigger so people who sign in
   with Google get their Google name as their display name. New users are still always
   `customer`.
7. **007_orders.sql** — Adds `orders` and `order_items`. Customers can only read their
   own orders and can never write these tables directly. Orders are created only by the
   `place_order` function, which uses the real prices from the database, checks stock and
   reserves it. Only admins can change an order's status (`admin_update_order_status`);
   shipping an order takes its items out of stock and cancelling puts them back on sale.
8. **008_wishlist.sql** — Adds `wishlist_items` (one row per user and product). Customers
   can only see, add and remove their own rows; unpublished products stay hidden.
9. **009_customer_cancel_order.sql** — Adds `cancel_my_order`, so customers can cancel
   their own orders while still unpaid. It releases the reserved stock. Paid orders can only
   be cancelled by an admin.
10. **010_paystack.sql** — Adds online payment through Paystack: the `paystack` payment
    method, `paystack_reference` and `paid_at` on orders, and two functions only the
    `paystack` Edge Function (service role) can run. It records a payment after checking
    the amount against the order.

## Paystack (online payment)

Online payment runs in the Edge Function `supabase/functions/paystack/index.ts`. The
Paystack **secret key lives only in Supabase's function secrets**: never in `.env.local`,
never in a `VITE_` variable, never in the app code, and never pasted into a chat.

One-time setup, in your own terminal in this folder:

1. Apply the migration: `npm run db:migrate`
2. Log in to the Supabase CLI: `npx supabase login`
3. Save your secret key (start with the **test** key, `sk_test_...`):
   `npx supabase secrets set --project-ref awtpjszaihupuuwlzenw PAYSTACK_SECRET_KEY=sk_test_...`
4. Deploy the function:
   `npx supabase functions deploy paystack --project-ref awtpjszaihupuuwlzenw --no-verify-jwt`
5. In the Paystack dashboard (Settings → API Keys & Webhooks), set the **Test Webhook URL** to
   `https://awtpjszaihupuuwlzenw.supabase.co/functions/v1/paystack`

When the site is online, also tell the function its address so Paystack can send
customers back to it (keep localhost for testing):
`npx supabase secrets set --project-ref awtpjszaihupuuwlzenw SITE_URL=https://your-site.com,http://localhost:5173`

Going live: repeat step 3 with the `sk_live_...` key and set the **Live Webhook URL** to
the same address. No redeploy is needed.

`--no-verify-jwt` is needed because Paystack's webhook does not log in to Supabase. The
function checks the customer's login itself, and checks each webhook's signature.

## Your connection string

Open `.env.db.local` and paste your database connection string yourself, immediately
after `DATABASE_URL=` (no spaces or quotes needed). That file is git-ignored. Never share
the connection string, and never put it in the app code.

## Commands

- `npm run db:migrate` — Applies the structure and security migrations (everything except 004).
- `npm run db:migrate -- --dry-run` — Shows which files would run, without changing anything.
- `npm run db:migrate -- --with-seed` — Also applies the demo data migration (004).

The runner asks you to type `YES` before it changes anything. It never prints your
database password.

## Do not edit applied migrations

Once a migration file has been applied, never edit it. The runner has already recorded it
as done, so your edits will not run on databases that already applied it, and different
databases will end up with different schemas. If you need a change, add a new numbered
file instead, for example `006_add_column_to_products.sql`.

## Security tests

`supabase/tests/security_tests.sql` is not run by the migrate script. Open it in the
Supabase SQL Editor and run **one test per run**. Each test is wrapped in `begin;` and
`rollback;`, so it does not leave changes behind. Read the comment above each test to see
the expected result.
