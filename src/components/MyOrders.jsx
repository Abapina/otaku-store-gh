import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { formatPrice } from '../lib/money'
import { STATUS_LABELS, STATUS_STYLES, formatDate, getMyOrders } from '../lib/orders'

// The signed-in customer's orders, newest first. Shown on the Account page.
export default function MyOrders({ userId }) {
  const [orders, setOrders] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    getMyOrders(userId)
      .then(o => {
        if (!cancelled) setOrders(o)
      })
      .catch(() => {
        if (!cancelled) setError('Could not load your orders.')
      })
    return () => {
      cancelled = true
    }
  }, [userId])

  return (
    <div className="mt-8 rounded-2xl border border-fg/15 bg-panel p-4">
      <h2 className="text-xl font-extrabold">My orders</h2>
      {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
      {!orders && !error && <p className="mt-2 text-sm text-silver">Loading...</p>}
      {orders?.length === 0 && (
        <div className="mt-2">
          <p className="text-sm text-silver">No orders yet.</p>
          <Link
            to="/shop"
            className="mt-3 flex min-h-11 items-center justify-center rounded-xl border border-accent/60 font-semibold text-accent transition-colors hover:bg-accent hover:text-on-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Start shopping
          </Link>
        </div>
      )}
      {orders?.length > 0 && <ul className="mt-3 space-y-2">
        {orders?.map(o => {
          const count = o.order_items.reduce((sum, i) => sum + i.qty, 0)
          return (
            <li key={o.id}>
              <Link
                to={`/order/${o.id}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-fg/10 bg-raised p-3 transition-colors hover:border-accent/60"
              >
                <div>
                  <p className="font-semibold">#{o.order_number}</p>
                  <p className="text-xs text-silver">
                    {formatDate(o.created_at)} · {count} {count === 1 ? 'item' : 'items'} ·{' '}
                    {formatPrice(o.subtotal_pesewas, o.currency)}
                  </p>
                </div>
                <span className={`shrink-0 rounded-full px-2 py-1 text-xs font-bold ${STATUS_STYLES[o.status]}`}>
                  {STATUS_LABELS[o.status]}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>}
    </div>
  )
}
