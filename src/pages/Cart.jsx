import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import Icon from '../components/Icon'
import { useCart } from '../context/CartContext'
import { MAX_QTY, refreshCartLines } from '../lib/cart'
import { formatPrice } from '../lib/money'

export default function Cart() {
  const { items, count, subtotalPesewas, setQty, removeItem, applyRefresh } = useCart()
  const [notice, setNotice] = useState('')
  const [checked, setChecked] = useState(false)

  // Once per visit: refresh prices and drop anything no longer for sale.
  // `items` is read once on purpose, so this does not re-run on every change.
  useEffect(() => {
    let cancelled = false
    async function refresh() {
      try {
        const { fresh, removedNames } = await refreshCartLines(items)
        if (cancelled) return
        if (removedNames.length > 0) {
          setNotice(`No longer available, so removed: ${removedNames.join(', ')}.`)
        }
        applyRefresh(fresh, items.map(i => i.variantId))
      } catch {
        // Offline or the request failed: keep showing the saved cart
      }
      if (!cancelled) setChecked(true)
    }
    refresh()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (items.length === 0) {
    return (
      <section className="py-10 text-center">
        <h1 className="font-display text-3xl font-bold">Your cart</h1>
        {notice && <p className="mt-4 text-sm text-silver">{notice}</p>}
        <p className="mt-4 text-silver">Your cart is empty.</p>
        <Link
          to="/shop"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 font-bold text-on-accent"
        >
          Browse the shop
          <Icon name="arrowRight" className="h-4 w-4" />
        </Link>
      </section>
    )
  }

  const currency = items[0].currency
  const hasPreOrder = items.some(i => i.fulfilmentType === 'pre_order')

  return (
    <section>
      <h1 className="font-display text-3xl font-bold">Your cart</h1>
      <p className="text-silver">
        {count} {count === 1 ? 'item' : 'items'}
      </p>

      {notice && (
        <p className="mt-4 rounded-xl border border-line bg-panel p-3 text-sm text-silver" role="status">
          {notice}
        </p>
      )}

      <ul className="mt-6 space-y-3">
        {items.map(item => (
          <li key={item.variantId} className="flex gap-3 rounded-2xl border border-line bg-panel p-3">
            <Link to={`/product/${item.slug}`} className="shrink-0">
              {item.image ? (
                <img src={item.image} alt="" className="h-20 w-20 rounded-xl bg-white object-contain" />
              ) : (
                <div className="grid h-20 w-20 place-items-center rounded-xl bg-fg/5 text-silver">
                  <Icon name="store" />
                </div>
              )}
            </Link>

            <div className="flex min-w-0 flex-1 flex-col">
              <Link to={`/product/${item.slug}`} className="line-clamp-2 font-semibold leading-tight">
                {item.name}
              </Link>
              {item.variantName && <p className="text-xs text-silver">{item.variantName}</p>}
              <p className="text-xs text-silver">
                {item.fulfilmentType === 'pre_order'
                  ? `Pre-order${item.leadTimeText ? ` · ${item.leadTimeText}` : ''}`
                  : 'Ready to ship'}
              </p>

              <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
                <div className="flex items-center rounded-full border border-line">
                  <button
                    type="button"
                    onClick={() => setQty(item.variantId, item.qty - 1)}
                    disabled={item.qty <= 1}
                    aria-label={`One less ${item.name}`}
                    className="grid h-11 w-11 place-items-center text-lg disabled:opacity-30"
                  >
                    −
                  </button>
                  <span className="w-6 text-center font-semibold" aria-live="polite">
                    {item.qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQty(item.variantId, item.qty + 1)}
                    disabled={item.qty >= MAX_QTY}
                    aria-label={`One more ${item.name}`}
                    className="grid h-11 w-11 place-items-center text-lg disabled:opacity-30"
                  >
                    +
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-bold">
                    {formatPrice(item.unitPesewas * item.qty, item.currency)}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeItem(item.variantId)}
                    className="min-h-11 text-sm text-crimson"
                  >
                    Remove
                  </button>
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-6 rounded-2xl border border-line bg-panel p-4">
        <div className="flex items-center justify-between">
          <span className="text-silver">Subtotal</span>
          <span className="text-xl font-bold">{formatPrice(subtotalPesewas, currency)}</span>
        </div>
        <p className="mt-1 text-xs text-silver">
          Delivery is worked out at checkout.
          {hasPreOrder && ' Pre-order items ship when they arrive.'}
          {!checked && ' Checking latest prices...'}
        </p>
        <button
          type="button"
          disabled
          className="mt-4 w-full rounded-xl bg-accent py-3 font-bold text-on-accent opacity-50"
        >
          Checkout coming soon
        </button>
      </div>
    </section>
  )
}
