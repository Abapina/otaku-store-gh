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
    <article className="group flex flex-col rounded-3xl border border-line bg-panel p-2 transition duration-200 hover:-translate-y-1 hover:border-accent/50 hover:shadow-[0_12px_40px_-16px_var(--color-accent)] motion-reduce:transition-none motion-reduce:hover:translate-y-0">
      <div className="relative overflow-hidden rounded-2xl bg-tile">
        <Link to={`/product/${product.slug}`} className="block">
          {images.length > 0 ? (
            <div
              ref={imageTrackRef}
              className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto"
              onScroll={e => setSlide(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
            >
              {images.map(src => (
                <img
                  key={src}
                  src={src}
                  alt={product.name}
                  loading="lazy"
                  className="aspect-square w-full shrink-0 snap-center object-contain p-3 mix-blend-multiply transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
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

        {discount > 0 && (
          <span className="absolute left-2 top-2 rounded-full bg-crimson px-2 py-1 text-[11px] font-extrabold text-white">
            -{discount}%
          </span>
        )}

        <button
          onClick={() => wishlist.toggle(product.id)}
          aria-pressed={liked}
          aria-label={liked ? 'Remove from wishlist' : 'Add to wishlist'}
          className="absolute right-1 top-1 grid h-11 w-11 place-items-center rounded-full text-[#111113] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <span className={`grid h-8 w-8 place-items-center rounded-full bg-white/90 shadow-sm ${liked ? 'text-crimson' : ''}`}>
            <Icon name="heart" className={`h-4 w-4 ${liked ? 'animate-pop' : ''}`} filled={liked} />
          </span>
        </button>

        {images.length > 1 && (
          <div className="absolute inset-x-0 bottom-0 flex justify-center">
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
                className="grid h-9 w-6 place-items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <span className={`h-1.5 rounded-full transition-[width] ${i === slide ? 'w-4 bg-[#111113]' : 'w-1.5 bg-[#111113]/30'}`} />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col px-2 pb-1 pt-3">
        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-silver">
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} aria-hidden="true" />
          {product.categories?.name}
        </p>
        <h3 className="mt-1.5 line-clamp-2 min-h-10 font-bold leading-tight">
          <Link to={`/product/${product.slug}`} className="hover:text-accent">
            {product.name}
          </Link>
        </h3>

        <div className="mt-2 flex flex-wrap items-baseline gap-x-2">
          <span className="font-display text-base font-bold md:text-lg">
            {formatPrice(product.price_pesewas, product.currency)}
          </span>
          {product.compare_at_price_pesewas && (
            <span className="text-xs text-silver line-through">
              {formatPrice(product.compare_at_price_pesewas, product.currency)}
            </span>
          )}
        </div>

        <p className={`mt-1 flex items-center gap-1 text-xs ${isPreOrder ? 'text-silver' : 'text-glow'}`}>
          <Icon name={isPreOrder ? 'clock' : 'check'} className="h-3.5 w-3.5 shrink-0" />
          {isPreOrder ? (product.lead_time_text || 'Pre-order') : 'In stock, ships now'}
        </p>

        <div className="mt-auto pt-3">
          {hasOptions(product) ? (
            <Link
              to={`/product/${product.slug}`}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-raised py-2.5 text-sm font-bold transition hover:bg-accent hover:text-on-accent active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Select options
              <Icon name="arrowRight" className="h-4 w-4" />
            </Link>
          ) : (
            <button
              onClick={handleAdd}
              disabled={!variant}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-raised py-2.5 text-sm font-bold transition hover:bg-accent hover:text-on-accent active:scale-95 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
