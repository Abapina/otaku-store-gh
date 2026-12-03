import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import Icon from '../components/Icon'
import ProductCard from '../components/ProductCard'
import { DEMO_CATEGORIES, DEMO_PRODUCTS } from '../data/demoProducts'
import { categoryColor } from '../lib/categoryColors'
import { formatPrice } from '../lib/money'

const FEATURED = DEMO_PRODUCTS.filter(p => p.featured)

function Heading({ eyebrow, title, to, linkText = 'View all' }) {
  return (
    <div className="mt-10 flex items-end justify-between">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-accent">{eyebrow}</p>
        <h2 className="mt-1 font-display text-3xl font-bold">{title}</h2>
      </div>
      <Link to={to} className="flex items-center gap-1 text-sm font-semibold text-accent">
        {linkText}
        <Icon name="arrowRight" className="h-4 w-4" />
      </Link>
    </div>
  )
}

export default function Home() {
  const [i, setI] = useState(0)

  // Auto-advance the storefront carousel (skipped if the user prefers reduced motion)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = setInterval(() => setI(n => (n + 1) % FEATURED.length), 5000)
    return () => clearInterval(id)
  }, [])

  const item = FEATURED[i]
  const color = categoryColor(item.categorySlug)

  return (
    <div>
      {/* Storefront carousel */}
      <section
        className="relative overflow-hidden rounded-3xl border border-line p-4"
        style={{ background: `linear-gradient(160deg, ${color}55, var(--color-panel) 70%)` }}
      >
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 rounded-xl bg-black/40 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.25em] text-white">
            <Icon name="store" className="h-4 w-4" />
            Storefront
          </span>
          <span className="rounded-xl bg-black/40 px-3 py-1.5 text-xs font-bold text-white">
            {i + 1}/{FEATURED.length}
          </span>
        </div>

        <div className="mt-6 flex items-center gap-3">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-black/30 font-display text-2xl font-bold text-white">
            O
          </span>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-silver">Otaku Store GH</p>
            <p className="font-semibold">Anime gear, picked with care</p>
          </div>
        </div>

        <div key={item.id} className="my-4 grid place-items-center text-7xl animate-fade-up" aria-hidden="true">
          {item.emoji}
        </div>

        <Link
          key={item.id}
          to={`/product/${item.slug}`}
          className="block rounded-2xl border border-line bg-black/40 p-4 text-white animate-fade-up"
        >
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-silver">Featured</p>
          <div className="mt-1 flex items-end justify-between gap-3">
            <div>
              <p className="font-display text-xl font-bold leading-tight">{item.name}</p>
              <p className="text-sm text-silver">{item.categoryName}</p>
            </div>
            <p className="font-bold">{formatPrice(item.price_pesewas, item.currency)}</p>
          </div>
        </Link>

        <div className="mt-4 flex justify-center gap-2">
          {FEATURED.map((p, n) => (
            <button
              key={p.id}
              onClick={() => setI(n)}
              aria-label={`Show featured item ${n + 1}`}
              aria-pressed={n === i}
              className="grid h-11 w-11 place-items-center transition-all duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <span className={`h-2 rounded-full ${n === i ? 'w-6 bg-accent' : 'w-2 bg-fg/40'}`} />
            </button>
          ))}
        </div>
      </section>

      {/* Browse by category */}
      <Heading eyebrow="Browse by category" title="Find your style" to="/shop" />
      <div className="no-scrollbar -mx-4 mt-4 flex gap-3 overflow-x-auto px-4 pb-2">
        {DEMO_CATEGORIES.map(c => {
          const count = DEMO_PRODUCTS.filter(p => p.categorySlug === c.slug).length
          return (
            <Link
              key={c.slug}
              to={`/shop?category=${c.slug}`}
              className="min-w-40 shrink-0 rounded-2xl border border-line bg-panel p-4"
              style={{ borderTop: `4px solid ${categoryColor(c.slug)}` }}
            >
              <p className="text-lg font-semibold">{c.name}</p>
              <p className="text-sm text-silver">{count} {count === 1 ? 'product' : 'products'}</p>
            </Link>
          )
        })}
      </div>

      {/* Featured products */}
      <Heading eyebrow="Featured" title="Featured Products" to="/shop" />
      <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        {FEATURED.map(p => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </div>
  )
}
