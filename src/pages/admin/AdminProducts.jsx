import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { supabase } from '../../lib/supabase'
import { formatPrice } from '../../lib/money'

// Adds up stock across a product's variants. A one-to-one relation normally
// comes back as an object, but we accept an array too to be safe.
function stockOf(variants = []) {
  let onHand = 0
  let threshold = 0
  for (const v of variants) {
    const inv = Array.isArray(v.inventory) ? v.inventory[0] : v.inventory
    if (inv) {
      onHand += inv.on_hand
      threshold += inv.reorder_threshold
    }
  }
  return { onHand, threshold }
}

export default function AdminProducts() {
  const [products, setProducts] = useState(null)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)
  // Bumping this number tells the effect below to fetch the list again
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    async function load() {
      // RLS: only admins can read unpublished products, inventory and variants
      const { data, error } = await supabase
        .from('products')
        .select(
          'id, name, price_pesewas, currency, fulfilment_type, lead_time_text, is_active, categories(name), product_variants(inventory(on_hand, reorder_threshold))'
        )
        .order('created_at', { ascending: false })
      if (cancelled) return
      if (error) {
        setError('Could not load products.')
        return
      }
      setError('')
      setProducts(data)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  async function togglePublish(p) {
    setBusyId(p.id)
    const { data, error } = await supabase
      .from('products')
      .update({ is_active: !p.is_active })
      .eq('id', p.id)
      .select('id')
    setBusyId(null)
    // RLS can silently block an update, so also check that a row really changed
    if (error || !data || data.length === 0) {
      setError('Could not update this product.')
      return
    }
    setReloadKey(k => k + 1)
  }

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold">Products</h1>
        <Link
          to="/admin/products/new"
          className="rounded-xl bg-accent px-5 py-2.5 font-bold text-on-accent"
        >
          Add product
        </Link>
      </div>

      {error && <p className="mt-4 text-sm text-red-400">{error}</p>}
      {!products && !error && <p className="mt-4 text-silver">Loading...</p>}
      {products && products.length === 0 && (
        <p className="mt-6 text-silver">No products yet.</p>
      )}

      <ul className="mt-6 space-y-3">
        {products?.map(p => {
          const { onHand, threshold } = stockOf(p.product_variants)
          const isPre = p.fulfilment_type === 'pre_order'
          const low = !isPre && onHand <= threshold
          return (
            <li
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-panel p-4"
            >
              <div>
                <p className="font-semibold">{p.name}</p>
                <p className="text-sm text-silver">
                  {p.categories?.name ?? 'No category'} · {formatPrice(p.price_pesewas, p.currency)}
                </p>
                <div className="mt-2 flex flex-wrap gap-2 text-xs font-bold">
                  <span
                    className={`rounded-full px-2 py-1 ${
                      p.is_active ? 'bg-green-500/20 text-green-400' : 'bg-fg/10 text-silver'
                    }`}
                  >
                    {p.is_active ? 'Published' : 'Draft'}
                  </span>
                  <span className="rounded-full bg-accent/20 px-2 py-1 text-accent">
                    {isPre
                      ? `Pre-order${p.lead_time_text ? ` · ${p.lead_time_text}` : ''}`
                      : `Ready stock · ${onHand} in stock`}
                  </span>
                  {low && (
                    <span className="rounded-full bg-crimson/20 px-2 py-1 text-crimson">
                      Low stock
                    </span>
                  )}
                </div>
              </div>

              <div className="flex gap-2">
                <Link
                  to={`/admin/products/${p.id}/edit`}
                  className="rounded-xl border border-line px-4 py-2 text-sm font-semibold"
                >
                  Edit
                </Link>
                <button
                  onClick={() => togglePublish(p)}
                  disabled={busyId === p.id}
                  className="rounded-xl border border-line px-4 py-2 text-sm font-semibold disabled:opacity-50"
                >
                  {p.is_active ? 'Unpublish' : 'Publish'}
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
