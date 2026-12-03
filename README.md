# Otaku Store GH

An online store for anime-inspired clothes and accessories, priced in Ghana cedis.

Built with React 19, Vite, Tailwind CSS v4, React Router, and Supabase (Postgres, Auth,
Storage).

## Getting started

1. Install dependencies:

   ```sh
   npm install
   ```

2. Copy `.env.example` to `.env.local` and fill in your Supabase project URL and anon key:

   ```
   VITE_SUPABASE_URL=
   VITE_SUPABASE_ANON_KEY=
   ```

3. Set up the database. See [supabase/README.md](supabase/README.md) for the migration
   runner (`npm run db:migrate`) and the security tests.

4. Start the dev server:

   ```sh
   npm run dev
   ```

## Scripts

| Command              | What it does                                  |
| -------------------- | --------------------------------------------- |
| `npm run dev`        | Start the dev server                          |
| `npm run build`      | Build for production into `dist/`             |
| `npm run preview`    | Serve the production build locally            |
| `npm run lint`       | Run ESLint                                    |
| `npm run db:migrate` | Apply database migrations (see supabase docs) |

## Project layout

```
src/
  components/   Shared UI (ProductCard, Icon, layouts)
  context/      AuthContext: session, sign in/up, and the user's role
  lib/          Supabase client, catalog queries, money formatting, theme
  pages/        Route pages (Home, Shop, ProductDetail, Cart, Account, admin/...)
  data/         Temporary demo data, to be replaced by Supabase queries
supabase/
  migrations/   Numbered SQL migrations (tables, RLS, storage policies, seed)
  tests/        Security tests to run in the Supabase SQL Editor
scripts/
  migrate.mjs   Migration runner
```

## Money

Prices are stored as integer **pesewas** (`price_pesewas`). `src/lib/money.js` formats
them for display only. Totals that matter must be calculated on the server.
