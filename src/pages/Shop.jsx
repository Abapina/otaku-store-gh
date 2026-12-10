import { useState } from 'react'
import { useSearchParams } from 'react-router'
import Icon from '../components/Icon'
import ProductCard from '../components/ProductCard'
import { CatalogError, ProductGridSkeleton } from '../components/CatalogStatus'
import { categoryColor } from '../lib/categoryColors'
import { useCatalog } from '../lib/useCatalog'

export default function Shop() {
  const { products, categories, loading, error, retry } = useCatalog()
  const [params, setParams] = useSearchParams()
  const category = params.get('category') ?? 'all'
  const [query, setQuery] = useState('')
  const [fulfilment, setFulfilment] = useState('all') // 'all' | 'ready_stock' | 'pre_order'

  function chooseCategory(slug) {
    setParams(slug === 'all' ? {} : { category: slug })
  }

  const shown = products.filter(
    p =>
      (category === 'all' || p.categories?.slug === category) &&
      (fulfilment === 'all' || p.fulfilment_type === fulfilment) &&
      p.name.toLowerCase().includes(query.trim().toLowerCase())
  )

  const activeName = categories.find(c => c.slug === category)?.name ?? 'All products'

  return (
    <section>
      <h1 className="font-display text-3xl font-extrabold tracking-tight md:text-4xl">Shop</h1>
      <p className="text-silver">
        {loading ? 'Loading products…' : `Browse ${products.length} products`}
      </p>

      <label className="mt-4 flex min-h-12 items-center gap-3 rounded-full border border-line bg-panel px-4 focus-within:border-accent">
        <Icon name="search" className="h-5 w-5 shrink-0 text-silver" />
        <input
          type="search"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search products..."
          aria-label="Search products"
          className="min-w-0 flex-1 bg-transparent py-3 text-base outline-none placeholder:text-silver"
        />
      </label>

      <div className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-2">
        <button
          onClick={() => chooseCategory('all')}
          className={`min-h-11 shrink-0 rounded-full border px-5 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
            category === 'all' ? 'border-accent bg-accent text-on-accent' : 'border-line'
          }`}
        >
          All
        </button>
        {categories.map(c => {
          const color = categoryColor(c.slug)
          const active = category === c.slug
          return (
            <button
              key={c.slug}
              onClick={() => chooseCategory(c.slug)}
              className="min-h-11 shrink-0 rounded-full border px-5 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              style={
                active
                  ? { background: color, borderColor: color, color: 'var(--color-on-accent)' }
                  : { borderColor: `${color}88`, color }
              }
            >
              {c.name}
            </button>
          )
        })}
      </div>

      <div className="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto border-t border-line px-4 pt-3">
        {[
          { id: 'ready_stock', label: 'In stock' },
          { id: 'pre_order', label: 'Pre-orders' },
        ].map(f => (
          <button
            key={f.id}
            onClick={() => setFulfilment(fulfilment === f.id ? 'all' : f.id)}
            aria-pressed={fulfilment === f.id}
            className={`min-h-11 shrink-0 rounded-full border px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
              fulfilment === f.id ? 'border-accent bg-accent/20 text-accent' : 'border-line text-silver'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <h2 className="mt-8 font-display text-2xl font-bold tracking-tight">{activeName}</h2>
      {!loading && !error && (
        <p className="text-silver">{shown.length} {shown.length === 1 ? 'item' : 'items'}</p>
      )}

      {error && <CatalogError error={error} onRetry={retry} />}

      {loading && <ProductGridSkeleton count={8} />}

      {!loading && !error && (
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
          {shown.map(p => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}

      {!loading && !error && shown.length === 0 && (
        <div className="mt-10 rounded-3xl border border-line bg-panel px-6 py-10 text-center">
          <h3 className="font-display text-2xl font-semibold">Nothing here yet</h3>
          <p className="mt-2 text-silver">
            No products match those filters. Try a different search or browse everything.
          </p>
          <button
            type="button"
            onClick={() => {
              setParams({})
              setQuery('')
              setFulfilment('all')
            }}
            className="mt-5 min-h-11 rounded-full bg-accent px-5 py-2 font-semibold text-on-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Browse all products
          </button>
        </div>
      )}
    </section>
  )
}
