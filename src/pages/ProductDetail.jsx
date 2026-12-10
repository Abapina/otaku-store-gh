import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import NotFound from './NotFound.jsx'
import { getProductBySlug } from '../lib/catalog.js'
import { formatPrice } from '../lib/money.js'
import { categoryColor, categoryEmoji } from '../lib/categoryColors.js'
import { MAX_QTY, lineFromProduct } from '../lib/cart.js'
import { useCart } from '../context/CartContext.jsx'
import { useWishlist } from '../context/WishlistContext.jsx'
import Icon from '../components/Icon.jsx'

function ProductDetail() {
  const { slug } = useParams()
  const [product, setProduct] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [selectedId, setSelectedId] = useState(null)
  const [qty, setQty] = useState(1)
  const [added, setAdded] = useState(false)
  const [photo, setPhoto] = useState(0)
  const { addItem } = useCart()
  const wishlist = useWishlist()

  useEffect(() => {
    let ignore = false

    async function loadProduct() {
      if (!slug) {
        if (!ignore) {
          setProduct(null)
          setLoading(false)
        }
        return
      }

      setLoading(true)
      setError(null)
      setProduct(null)
      setPhoto(0)

      try {
        const row = await getProductBySlug(slug)
        if (!ignore) setProduct(row)
      } catch (loadError) {
        if (!ignore) setError(loadError)
      } finally {
        if (!ignore) setLoading(false)
      }
    }

    loadProduct()

    return () => {
      ignore = true
    }
  }, [slug, reloadKey])

  if (loading) return <ProductDetailSkeleton />

  if (error) {
    return (
      <div className="rounded-lg border border-crimson bg-panel p-4 text-silver" role="alert">
        <p className="font-medium text-fg">Could not load this product.</p>
        <p className="mt-1 text-sm">{error.message}</p>
        <button
          type="button"
          className="mt-3 rounded-full bg-crimson px-4 py-2 text-sm font-medium text-white"
          onClick={() => setReloadKey((key) => key + 1)}
        >
          Try again
        </button>
      </div>
    )
  }

  if (!product) return <NotFound />

  const images = product.images ?? []
  const image = images[photo] ?? images[0]
  const color = categoryColor(product.categories?.slug)
  // The chosen option, or the first one until the shopper picks
  const selected = product.variants.find(v => v.id === selectedId) ?? product.variants[0]
  const price = selected?.price_pesewas ?? product.price_pesewas
  const hasDiscount =
    product.compare_at_price_pesewas != null &&
    product.compare_at_price_pesewas > price

  function handleAdd() {
    addItem(lineFromProduct(product, selected), qty)
    setAdded(true)
  }

  return (
    <article className="space-y-6">
      <Link to="/shop" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-silver hover:text-fg">
        <Icon name="arrowRight" className="h-4 w-4 rotate-180" />
        Back to shop
      </Link>

      <div className="grid gap-8 md:grid-cols-2 md:gap-12">
        <div>
        <div className="aspect-square overflow-hidden rounded-3xl bg-tile">
          {image ? (
            <img
              key={image}
              src={image}
              alt={product.name}
              className="h-full w-full animate-fade-up object-contain p-6 mix-blend-multiply"
            />
          ) : (
            <div
              className="flex h-full items-center justify-center text-8xl"
              style={{ background: `linear-gradient(135deg, ${color}33, ${color}0d)` }}
              aria-hidden="true"
            >
              {categoryEmoji(product.categories?.slug)}
            </div>
          )}
        </div>
        {images.length > 1 && (
          <div className="mt-3 flex gap-3">
            {images.map((src, n) => (
              <button
                key={src}
                type="button"
                onClick={() => setPhoto(n)}
                aria-label={`Show photo ${n + 1} of ${images.length}`}
                aria-pressed={n === photo}
                className={`h-20 w-20 overflow-hidden rounded-2xl bg-tile p-1 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  n === photo ? 'ring-2 ring-accent' : 'opacity-60 hover:opacity-100'
                }`}
              >
                <img src={src} alt="" className="h-full w-full object-contain mix-blend-multiply" />
              </button>
            ))}
          </div>
        )}
        </div>

        <div className="space-y-5">
          {product.categories?.name && (
            <Link
              to={`/shop?category=${product.categories.slug}`}
              className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-silver hover:text-fg"
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} aria-hidden="true" />
              {product.categories.name}
            </Link>
          )}

          <div className="flex items-start justify-between gap-3">
            <h1 className="font-display text-3xl font-bold leading-tight tracking-tight text-fg md:text-4xl">{product.name}</h1>
            <button
              type="button"
              onClick={() => wishlist.toggle(product.id)}
              aria-pressed={wishlist.has(product.id)}
              aria-label={wishlist.has(product.id) ? 'Remove from wishlist' : 'Add to wishlist'}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line text-crimson"
            >
              <Icon
                name="heart"
                filled={wishlist.has(product.id)}
                className={`h-5 w-5 ${wishlist.has(product.id) ? 'animate-pop' : ''}`}
              />
            </button>
          </div>

          <div className="flex items-baseline gap-3">
            <span className="font-display text-3xl font-bold text-accent">
              {formatPrice(price, product.currency)}
            </span>
            {hasDiscount && (
              <span className="text-silver line-through">
                {formatPrice(product.compare_at_price_pesewas, product.currency)}
              </span>
            )}
          </div>

          <p className="leading-relaxed text-silver">
            {product.description || 'No description yet.'}
          </p>

          <div className="flex items-center gap-3 rounded-2xl border border-line bg-panel p-4 text-sm">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-raised text-glow">
              <Icon name={product.fulfilment_type === 'pre_order' ? 'clock' : 'check'} className="h-5 w-5" />
            </span>
            <div>
              <p className="font-bold text-fg">
                {product.fulfilment_type === 'pre_order' ? 'Pre-order' : 'In stock'}
              </p>
              {product.lead_time_text && (
                <p className="text-silver">{product.lead_time_text}</p>
              )}
            </div>
          </div>

          {product.variants.length > 1 && (
            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-bold uppercase tracking-widest text-silver">Options</legend>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((variant) => (
                  <button
                    key={variant.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(variant.id)
                      setAdded(false)
                    }}
                    aria-pressed={variant.id === selected.id}
                    className={`min-h-11 rounded-full px-4 py-2 text-sm font-semibold ${
                      variant.id === selected.id
                        ? 'bg-accent text-on-accent'
                        : 'border border-line text-fg hover:border-fg/40'
                    }`}
                  >
                    {variant.name}
                    {variant.price_pesewas != null &&
                      ` · ${formatPrice(variant.price_pesewas, product.currency)}`}
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          {selected ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="flex items-center rounded-full border border-line">
                  <button
                    type="button"
                    onClick={() => setQty(q => Math.max(1, q - 1))}
                    disabled={qty <= 1}
                    aria-label="One less"
                    className="grid h-11 w-11 place-items-center text-lg disabled:opacity-30"
                  >
                    −
                  </button>
                  <span className="w-6 text-center font-semibold" aria-live="polite">{qty}</span>
                  <button
                    type="button"
                    onClick={() => setQty(q => Math.min(MAX_QTY, q + 1))}
                    disabled={qty >= MAX_QTY}
                    aria-label="One more"
                    className="grid h-11 w-11 place-items-center text-lg disabled:opacity-30"
                  >
                    +
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleAdd}
                  className="min-h-12 flex-1 rounded-full bg-accent py-3 font-bold text-on-accent shadow-[0_8px_30px_-8px_var(--color-accent)] transition-transform active:scale-95"
                >
                  {product.fulfilment_type === 'pre_order' ? 'Pre-order now' : 'Add to cart'}
                </button>
              </div>
              {added && (
                <p className="text-sm text-silver" role="status">
                  Added to your cart.{' '}
                  <Link to="/cart" className="font-semibold text-accent underline">
                    View cart
                  </Link>
                </p>
              )}
            </div>
          ) : (
            <p className="text-silver">This item is not available to buy right now.</p>
          )}
        </div>
      </div>
    </article>
  )
}

function ProductDetailSkeleton() {
  return (
    <div className="grid animate-pulse gap-8 md:grid-cols-2" aria-hidden="true">
      <div className="aspect-square rounded-3xl bg-panel" />
      <div className="space-y-4">
        <div className="h-4 w-1/4 rounded bg-panel" />
        <div className="h-8 w-3/4 rounded bg-panel" />
        <div className="h-6 w-1/3 rounded bg-panel" />
        <div className="h-24 rounded bg-panel" />
      </div>
    </div>
  )
}

export default ProductDetail
