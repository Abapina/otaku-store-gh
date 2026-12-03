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
        <p className="font-medium text-white">Could not load this product.</p>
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

  const image = product.images?.[0]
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
      <Link to="/shop" className="inline-flex text-sm font-medium text-silver hover:text-white">
        Back to shop
      </Link>

      <div className="grid gap-8 md:grid-cols-2">
        <div className="aspect-square overflow-hidden rounded-xl border border-panel bg-panel">
          {image ? (
            <img src={image} alt={product.name} className="h-full w-full object-cover" />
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

        <div className="space-y-5">
          {product.categories?.name && (
            <p className="text-xs font-medium uppercase tracking-wide text-silver">
              {product.categories.name}
            </p>
          )}

          <div className="flex items-start justify-between gap-3">
            <h1 className="text-3xl font-semibold text-white">{product.name}</h1>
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
            <span className="text-2xl font-semibold text-white">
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

          <div className="rounded-lg border border-panel bg-panel p-4 text-sm">
            <p className="font-medium text-white">
              {product.fulfilment_type === 'pre_order' ? 'Pre-order' : 'Ready stock'}
            </p>
            {product.lead_time_text && (
              <p className="mt-1 text-silver">{product.lead_time_text}</p>
            )}
          </div>

          {product.variants.length > 1 && (
            <fieldset className="space-y-2">
              <legend className="mb-2 font-medium text-white">Options</legend>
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
                        : 'border border-line text-silver'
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
                  className="min-h-11 flex-1 rounded-xl bg-accent py-3 font-bold text-on-accent transition-transform active:scale-95"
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
      <div className="aspect-square rounded-xl bg-panel" />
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
