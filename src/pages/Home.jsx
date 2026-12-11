import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import Icon from '../components/Icon'
import ProductCard from '../components/ProductCard'
import { CatalogError, ProductGridSkeleton } from '../components/CatalogStatus'
import { newestProducts } from '../lib/catalog'
import { categoryColor, categoryEmoji } from '../lib/categoryColors'
import { formatPrice } from '../lib/money'
import { useCatalog } from '../lib/useCatalog'

function Heading({ eyebrow, title, to, linkText = 'View all' }) {
  return (
    <div className="mt-14 flex items-end justify-between gap-4">
      <div>
        <p className="font-jp text-xs tracking-[0.3em] text-accent">{eyebrow}</p>
        <h2 className="mt-2 font-display text-2xl font-bold tracking-tight md:text-3xl">{title}</h2>
      </div>
      <Link
        to={to}
        className="flex min-h-11 shrink-0 items-center gap-1 text-sm font-bold text-silver hover:text-accent"
      >
        {linkText}
        <Icon name="arrowRight" className="h-4 w-4" />
      </Link>
    </div>
  )
}

export default function Home() {
  const { products, categories, loading, error, retry } = useCatalog()
  const featured = newestProducts(products, 4)

  return (
    <div>
      <Storefront featured={featured} />

      {error && <CatalogError error={error} onRetry={retry} />}

      {/* Browse by category */}
      {categories.length > 0 && (
        <>
          <Heading eyebrow="カテゴリー" title="Shop by category" to="/shop" />
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {categories.map(c => {
              const inCategory = products.filter(p => p.categories?.slug === c.slug)
              const photos = inCategory.map(p => p.images?.[0]).filter(Boolean).slice(0, 3)
              const color = categoryColor(c.slug)
              return (
                <Link
                  key={c.slug}
                  to={`/shop?category=${c.slug}`}
                  className="group flex items-center justify-between gap-4 overflow-hidden rounded-3xl border border-line bg-panel p-4 transition hover:border-accent/50"
                >
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 font-display text-lg font-bold">
                      <span className="h-2 w-2 rounded-full" style={{ background: color }} aria-hidden="true" />
                      {c.name}
                    </p>
                    <p className="mt-1 text-sm text-silver">
                      {inCategory.length} {inCategory.length === 1 ? 'product' : 'products'}
                    </p>
                    <p className="mt-4 flex items-center gap-1 text-sm font-bold text-accent">
                      Browse
                      <Icon name="arrowRight" className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </p>
                  </div>
                  <div className="flex shrink-0 -space-x-6" aria-hidden="true">
                    {photos.length > 0 ? (
                      photos.map((src, n) => (
                        <img
                          key={src}
                          src={src}
                          alt=""
                          loading="lazy"
                          className="h-20 w-20 rounded-2xl border-2 border-panel bg-tile object-contain p-1.5 shadow-lg transition-transform group-hover:-translate-y-1 sm:h-24 sm:w-24"
                          style={{ transitionDelay: `${n * 40}ms` }}
                        />
                      ))
                    ) : (
                      <span className="grid h-20 w-20 place-items-center rounded-2xl bg-raised text-4xl">
                        {categoryEmoji(c.slug)}
                      </span>
                    )}
                  </div>
                </Link>
              )
            })}
          </div>
        </>
      )}

      {/* New arrivals: the newest products */}
      {!error && (
        <>
          <Heading eyebrow="新着" title="New arrivals" to="/shop" />
          {loading ? (
            <ProductGridSkeleton count={4} />
          ) : featured.length > 0 ? (
            <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
              {featured.map(p => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded-3xl border border-line bg-panel px-6 py-10 text-center text-silver">
              New products are on the way. Check back soon!
            </p>
          )}
        </>
      )}
    </div>
  )
}

// Hero: the store pitch on one side, a carousel of the newest products on the
// other. Shows just the pitch while products load (or if there are none yet).
function Storefront({ featured }) {
  const [i, setI] = useState(0)
  const count = featured.length

  // Auto-advance the carousel (skipped if the user prefers reduced motion)
  useEffect(() => {
    if (count < 2) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = setInterval(() => setI(n => (n + 1) % count), 5000)
    return () => clearInterval(id)
  }, [count])

  const item = count > 0 ? featured[i % count] : null

  return (
    <section className="relative overflow-hidden rounded-[2rem] border border-line bg-panel">
      {/* Neon glow and big katakana watermark */}
      <div
        className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-accent/25 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-accent/10 blur-3xl"
        aria-hidden="true"
      />
      <p
        className="pointer-events-none absolute -left-2 bottom-0 select-none font-jp text-[7rem] leading-none text-fg/[0.04] md:text-[10rem]"
        aria-hidden="true"
      >
        オタク
      </p>

      <div className="relative grid grid-cols-1 items-center gap-6 p-6 md:grid-cols-2 md:p-10">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-line bg-ink/40 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.2em] text-silver">
            <span className="h-1.5 w-1.5 rounded-full bg-glow shadow-[0_0_8px_var(--color-glow)]" aria-hidden="true" />
            Otaku Store GH
          </p>
          <h1 className="mt-5 font-display text-[2rem] font-extrabold leading-[1.05] tracking-tight sm:text-4xl md:text-5xl">
            Anime gear,
            <br />
            <span className="bg-gradient-to-r from-accent to-glow bg-clip-text text-transparent">
              picked with care.
            </span>
          </h1>
          <p className="mt-4 max-w-sm text-silver">
            Bracelets, rings, hoodies and more for fans in Ghana. Priced in cedis.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/shop"
              className="flex min-h-12 items-center gap-2 rounded-full bg-accent px-6 font-bold text-on-accent shadow-[0_8px_30px_-8px_var(--color-accent)] transition-transform active:scale-95"
            >
              Shop now
              <Icon name="arrowRight" className="h-4 w-4" />
            </Link>
            <Link
              to="/wishlist"
              className="flex min-h-12 items-center gap-2 rounded-full border border-line px-6 font-bold hover:border-fg/30"
            >
              <Icon name="heart" className="h-4 w-4" />
              Wishlist
            </Link>
          </div>
        </div>

        {item && (
          <div>
            <Link
              key={item.id}
              to={`/product/${item.slug}`}
              className="group block animate-fade-up overflow-hidden rounded-3xl bg-tile"
            >
              <div className="aspect-[4/3]">
                {item.images?.[0] ? (
                  <img
                    src={item.images[0]}
                    alt={item.name}
                    className="h-full w-full object-contain p-6 mix-blend-multiply transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
                  />
                ) : (
                  <span className="grid h-full place-items-center text-8xl" aria-hidden="true">
                    {categoryEmoji(item.categories?.slug)}
                  </span>
                )}
              </div>
              <div className="flex items-end justify-between gap-3 bg-[#111113] px-5 py-4 text-white">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#ff4255]">New in</p>
                  <p className="mt-1 truncate font-bold">{item.name}</p>
                </div>
                <p className="shrink-0 font-display font-bold">{formatPrice(item.price_pesewas, item.currency)}</p>
              </div>
            </Link>

            {count > 1 && (
              <div className="mt-2 flex justify-center">
                {featured.map((p, n) => (
                  <button
                    key={p.id}
                    onClick={() => setI(n)}
                    aria-label={`Show new arrival ${n + 1}`}
                    aria-pressed={n === i % count}
                    className="grid h-11 w-8 place-items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <span
                      className={`h-1.5 rounded-full transition-all duration-300 ${n === i % count ? 'w-6 bg-accent' : 'w-1.5 bg-fg/30'}`}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
