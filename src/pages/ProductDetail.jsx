import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import NotFound from './NotFound.jsx'
import { getProductBySlug } from '../lib/catalog.js'
import { formatPrice } from '../lib/money.js'
import { categoryColor, categoryEmoji } from '../lib/categoryColors.js'

function ProductDetail() {
  const { slug } = useParams()
  const [product, setProduct] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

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
  const hasDiscount =
    product.compare_at_price_pesewas != null &&
    product.compare_at_price_pesewas > product.price_pesewas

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

          <h1 className="text-3xl font-semibold text-white">{product.name}</h1>

          <div className="flex items-baseline gap-3">
            <span className="text-2xl font-semibold text-white">
              {formatPrice(product.price_pesewas, product.currency)}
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

          {product.variants.length > 0 && (
            <div className="space-y-2">
              <h2 className="font-medium text-white">Options</h2>
              <ul className="space-y-2">
                {product.variants.map((variant) => (
                  <li
                    key={variant.id}
                    className="flex items-center justify-between gap-4 rounded-lg border border-panel px-4 py-3 text-sm"
                  >
                    <div>
                      <p className="text-white">{variant.name}</p>
                      {variant.sku && <p className="text-xs text-silver">{variant.sku}</p>}
                    </div>
                    {variant.price_pesewas != null && (
                      <span className="text-silver">
                        {formatPrice(variant.price_pesewas, product.currency)}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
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
