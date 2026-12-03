import { useRef, useState } from 'react'
import { Link } from 'react-router'
import Icon from './Icon'
import { categoryColor, categoryEmoji } from '../lib/categoryColors'
import { hasOptions } from '../lib/catalog'
import { lineFromProduct, singleActiveVariant } from '../lib/cart'
import { useCart } from '../context/CartContext'
import { useWishlist } from '../context/WishlistContext'
import { formatPrice } from '../lib/money'

// Presentational card. It receives a product object and shows it.
// product: a row from getProducts() in lib/catalog.js:
//   { name, slug, price_pesewas, compare_at_price_pesewas, currency,
//     fulfilment_type, lead_time_text, images[], categories{name, slug},
//     product_variants[] }
export default function ProductCard({ product }) {
  const wishlist = useWishlist()
  const liked = wishlist.has(product.id)
  const { addItem } = useCart()
  const [justAdded, setJustAdded] = useState(false)
  const variant = singleActiveVariant(product)

  function handleAdd() {
    addItem(lineFromProduct(product, variant))
    setJustAdded(true)
    setTimeout(() => setJustAdded(false), 1500)
  }
  const [slide, setSlide] = useState(0)
  const imageTrackRef = useRef(null)
  const categorySlug = product.categories?.slug
  const color = categoryColor(categorySlug)
  const images = product.images ?? []
  const discount = product.compare_at_price_pesewas
    ? Math.round((1 - product.price_pesewas / product.compare_at_price_pesewas) * 100)
    : 0
  const isPreOrder = product.fulfilment_type === 'pre_order'

  return (
    <article className="flex flex-col overflow-hidden rounded-3xl border border-line bg-panel transition-transform duration-200 hover:-translate-y-1 motion-reduce:transition-none motion-reduce:hover:translate-y-0">
      <div className="relative">
        <Link to={`/product/${product.slug}`} className="block">
          {images.length > 0 ? (
            <div
              ref={imageTrackRef}
              className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto bg-white"
              onScroll={e => setSlide(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
            >
              {images.map(src => (
                <img
                  key={src}
                  src={src}
                  alt={product.name}
                  loading="lazy"
                  className="aspect-square w-full shrink-0 snap-center object-contain"
                />
              ))}
            </div>
          ) : (
            <div
              className="grid aspect-square place-items-center text-6xl"
              style={{ background: `linear-gradient(135deg, ${color}33, ${color}0d)` }}
              aria-hidden="true"
            >
              {categoryEmoji(categorySlug)}
            </div>
          )}
        </Link>

        {isPreOrder && (
          <span className="absolute left-3 top-3 flex items-center gap-1 rounded-lg bg-black/70 px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-white">
            <Icon name="clock" className="h-3 w-3" />
            Pre-order
          </span>
        )}

        <button
          onClick={() => wishlist.toggle(product.id)}
          aria-pressed={liked}
          aria-label={liked ? 'Remove from wishlist' : 'Add to wishlist'}
          className="absolute right-3 top-3 grid h-11 w-11 place-items-center rounded-full bg-black/60 text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <Icon name="heart" className={`h-4 w-4 ${liked ? 'animate-pop' : ''}`} filled={liked} />
        </button>

        {images.length > 1 && (
          <div className="absolute inset-x-0 bottom-2 flex justify-center gap-1">
            {images.map((src, i) => (
              <button
                key={src}
                type="button"
                aria-label={`Show image ${i + 1} of ${images.length}`}
                aria-current={i === slide ? 'true' : undefined}
                onClick={() =>
                  imageTrackRef.current?.scrollTo({
                    left: i * imageTrackRef.current.clientWidth,
                    behavior: 'smooth',
                  })
                }
                className="grid h-11 w-11 place-items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <span className={`h-2 rounded-full bg-black/70 transition-[width] ${i === slide ? 'w-5' : 'w-2'}`} />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-3">
        <p className="text-[11px] font-bold uppercase tracking-widest" style={{ color }}>
          {product.categories?.name}
        </p>
        <h3 className="mt-1 line-clamp-2 min-h-10 font-semibold leading-tight">{product.name}</h3>

        <p className="mt-1 text-xs text-silver">
          {isPreOrder ? 'Pre-order' : 'Ready to ship'}
          {product.lead_time_text ? ` · ${product.lead_time_text}` : ''}
        </p>

        <div className="mt-2 flex flex-wrap items-center gap-x-2">
          <span className="font-bold">
            {formatPrice(product.price_pesewas, product.currency)}
          </span>
          {product.compare_at_price_pesewas && (
            <>
              <span className="text-xs text-silver line-through">
                {formatPrice(product.compare_at_price_pesewas, product.currency)}
              </span>
              <span className="rounded bg-crimson/20 px-1.5 py-0.5 text-[11px] font-bold text-crimson">
                -{discount}%
              </span>
            </>
          )}
        </div>

        <div className="mt-auto pt-3">
          {hasOptions(product) ? (
            <Link
              to={`/product/${product.slug}`}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-line bg-fg/5 py-2.5 text-sm font-semibold transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Select options
              <Icon name="arrowRight" className="h-4 w-4" />
            </Link>
          ) : (
            <button
              onClick={handleAdd}
              disabled={!variant}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent py-2.5 text-sm font-bold text-on-accent transition-transform active:scale-95 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <Icon name="cart" className="h-4 w-4" />
              <span aria-live="polite">
                {!variant ? 'Unavailable' : justAdded ? 'Added!' : 'Add to cart'}
              </span>
            </button>
          )}
        </div>
      </div>
    </article>
  )
}
