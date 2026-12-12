import { useEffect, useState } from 'react'
import { formatPrice } from '../../lib/money'
import {
  NEXT_STATUSES,
  PAYMENT_LABELS,
  STATUS_LABELS,
  STATUS_STYLES,
  adminListOrders,
  adminUpdateStatus,
  formatDate,
} from '../../lib/orders'

const FILTERS = [
  ['', 'All'],
  ['pending', 'Awaiting payment'],
  ['paid', 'Paid'],
  ['shipped', 'On the way'],
  ['delivered', 'Delivered'],
  ['cancelled', 'Cancelled'],
]

// Button text for each move an admin can make
const ACTION_LABELS = {
  paid: 'Mark paid',
  shipped: 'Mark shipped',
  delivered: 'Mark delivered',
  cancelled: 'Cancel order',
}

export default function AdminOrders() {
  const [filter, setFilter] = useState('pending')
  const [orders, setOrders] = useState(null)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    adminListOrders(filter || null)
      .then(o => {
        if (cancelled) return
        setError('')
        setOrders(o)
      })
      .catch(() => {
        if (!cancelled) setError('Could not load orders.')
      })
    return () => {
      cancelled = true
    }
  }, [filter, reloadKey])

  async function changeStatus(order, status) {
    if (status === 'cancelled') {
      // A second click confirms, instead of a browser pop-up
      if (busyId !== `confirm-${order.id}`) {
        setBusyId(`confirm-${order.id}`)
        return
      }
    }
    setBusyId(order.id)
    setError('')
    try {
      await adminUpdateStatus(order.id, status)
      setReloadKey(k => k + 1)
    } catch (err) {
      setError(err.message)
    }
    setBusyId(null)
  }

  return (
    <section>
      <h1 className="font-display text-3xl font-bold">Orders</h1>
      <p className="text-sm text-silver">
        Shipping an order takes its items out of stock. Cancelling puts them back on sale.
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        {FILTERS.map(([value, label]) => (
          <button
            key={value}
            onClick={() => {
              setFilter(value)
              setOrders(null)
            }}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${
              filter === value ? 'bg-accent text-on-accent' : 'border border-line text-silver'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <p className="mt-4 text-sm text-red-400">{error}</p>}
      {!orders && !error && <p className="mt-6 text-silver">Loading...</p>}
      {orders?.length === 0 && <p className="mt-6 text-silver">No orders here.</p>}

      <ul className="mt-6 space-y-3">
        {orders?.map(o => (
          <li key={o.id} className="rounded-2xl border border-line bg-panel p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-semibold">
                  #{o.order_number} · {formatPrice(o.subtotal_pesewas, o.currency)}
                </p>
                <p className="text-xs text-silver">
                  {formatDate(o.created_at)} · {PAYMENT_LABELS[o.payment_method]}
                </p>
                {o.paid_at && (
                  <p className={`text-xs font-semibold ${o.status === 'cancelled' ? 'text-crimson' : 'text-silver'}`}>
                    Paid online {formatDate(o.paid_at)}
                    {o.status === 'cancelled' && ' · cancelled after paying: refund in Paystack'}
                  </p>
                )}
                {o.extra_payment_references?.length > 0 && (
                  <p className="text-xs font-semibold text-crimson">
                    Paid {o.extra_payment_references.length + 1} times: refund{' '}
                    {o.extra_payment_references.join(', ')} in Paystack
                  </p>
                )}
              </div>
              <span className={`rounded-full px-2 py-1 text-xs font-bold ${STATUS_STYLES[o.status]}`}>
                {STATUS_LABELS[o.status]}
              </span>
            </div>

            <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <p className="font-semibold">{o.customer_name}</p>
                <a href={`tel:${o.phone}`} className="text-accent underline">{o.phone}</a>
                <p className="whitespace-pre-line text-silver">{o.delivery_address}</p>
                {o.notes && <p className="mt-1 whitespace-pre-line italic text-silver">“{o.notes}”</p>}
              </div>
              <ul className="space-y-1">
                {o.order_items.map(i => (
                  <li key={i.id} className="flex justify-between gap-2">
                    <span>
                      {i.qty} × {i.product_name}
                      {i.variant_name && <span className="text-silver"> ({i.variant_name})</span>}
                      {i.fulfilment_type === 'pre_order' && <span className="text-silver"> · Pre-order</span>}
                    </span>
                    <span className="text-silver">{formatPrice(i.line_total_pesewas, o.currency)}</span>
                  </li>
                ))}
              </ul>
            </div>

            {NEXT_STATUSES[o.status].length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {NEXT_STATUSES[o.status].map(s => {
                  const confirming = s === 'cancelled' && busyId === `confirm-${o.id}`
                  return (
                    <button
                      key={s}
                      onClick={() => changeStatus(o, s)}
                      disabled={busyId === o.id}
                      className={`rounded-xl px-4 py-2 text-sm font-semibold disabled:opacity-50 ${
                        s === 'cancelled'
                          ? 'border border-crimson text-crimson'
                          : 'bg-accent text-on-accent'
                      }`}
                    >
                      {confirming ? 'Click again to cancel' : ACTION_LABELS[s]}
                    </button>
                  )
                })}
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
