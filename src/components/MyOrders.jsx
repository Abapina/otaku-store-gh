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
    <div className="mt-10">
      <h2 className="text-xl font-extrabold">My orders</h2>
      {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
      {!orders && !error && <p className="mt-2 text-sm text-silver">Loading...</p>}
      {orders?.length === 0 && (
        <p className="mt-2 text-sm text-silver">
          No orders yet. <Link to="/shop" className="text-accent underline">Start shopping</Link>
        </p>
      )}
      <ul className="mt-3 space-y-2">
        {orders?.map(o => {
          const count = o.order_items.reduce((sum, i) => sum + i.qty, 0)
          return (
            <li key={o.id}>
              <Link
                to={`/order/${o.id}`}
                className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-panel p-3"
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
      </ul>
    </div>
  )
}
