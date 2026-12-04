import { useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { useAuth } from '../context/AuthContext'
import { formatPrice } from '../lib/money'
import {
  PAYMENT_LABELS,
  STATUS_LABELS,
  STATUS_STYLES,
  cancelMyOrder,
  formatDate,
  getOrder,
} from '../lib/orders'

const NEXT_STEP = {
  pending: {
    momo: 'Thank you! We will call you soon to confirm your order and send our MoMo number for payment.',
    cash_on_delivery: 'Thank you! We will call you soon to confirm your order and arrange delivery.',
  },
  paid: 'Payment received. We are getting your order ready.',
  shipped: 'Your order is on the way.',
  delivered: 'Delivered. Enjoy!',
  cancelled: 'This order was cancelled.',
}

export default function OrderDetail() {
  const { id } = useParams()
  const { user, loading } = useAuth()
  const [order, setOrder] = useState(undefined) // undefined = loading, null = not found
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [confirming, setConfirming] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [cancelError, setCancelError] = useState('')

  const userId = user?.id
  useEffect(() => {
    if (!userId) return
    let cancelled = false
    getOrder(id)
      .then(o => {
        if (!cancelled) setOrder(o)
      })
      .catch(() => {
        if (!cancelled) setError('Could not load this order.')
      })
    return () => {
      cancelled = true
    }
  }, [id, userId, reloadKey])

  if (loading) return <p className="text-silver">Loading...</p>
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(`/order/${id}`)}`} replace />
  if (error) return <p className="text-red-400">{error}</p>
  if (order === undefined) return <p className="text-silver">Loading order...</p>
  // RLS hides other people's orders, so "not found" covers those too
  if (order === null) {
    return (
      <section>
        <p className="text-silver">Order not found.</p>
        <Link to="/account" className="mt-4 inline-block text-accent">My account</Link>
      </section>
    )
  }

  async function handleCancel() {
    // First click asks, second click cancels (no browser pop-up)
    if (!confirming) return setConfirming(true)
    setCancelling(true)
    setCancelError('')
    try {
      await cancelMyOrder(order.id)
      setReloadKey(k => k + 1)
    } catch (err) {
      setCancelError(err.message)
    }
    setCancelling(false)
    setConfirming(false)
  }

  const step = NEXT_STEP[order.status]
  const nextStep = typeof step === 'string' ? step : step[order.payment_method]

  return (
    <section className="mx-auto max-w-xl">
      <Link to="/account" className="text-sm text-silver underline">My orders</Link>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold">Order #{order.order_number}</h1>
        <span className={`rounded-full px-3 py-1 text-sm font-bold ${STATUS_STYLES[order.status]}`}>
          {STATUS_LABELS[order.status]}
        </span>
      </div>
      <p className="text-sm text-silver">Placed {formatDate(order.created_at)}</p>

      <p className="mt-4 rounded-2xl border border-line bg-panel p-4">{nextStep}</p>

      {order.status === 'pending' && (
        <div className="mt-3">
          <button
            type="button"
            onClick={handleCancel}
            disabled={cancelling}
            className="rounded-xl border border-crimson px-4 py-2 text-sm font-semibold text-crimson disabled:opacity-50"
          >
            {cancelling ? 'Cancelling...' : confirming ? 'Tap again to cancel this order' : 'Cancel order'}
          </button>
          {confirming && !cancelling && (
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="ml-3 text-sm text-silver underline"
            >
              Keep my order
            </button>
          )}
          {cancelError && <p className="mt-2 text-sm text-red-400">{cancelError}</p>}
        </div>
      )}

      <div className="mt-4 rounded-2xl border border-line bg-panel p-4">
        <ul className="space-y-2 text-sm">
          {order.order_items.map(i => (
            <li key={i.id} className="flex justify-between gap-3">
              <span>
                {i.qty} × {i.product_name}
                {i.variant_name && <span className="text-silver"> ({i.variant_name})</span>}
                {i.fulfilment_type === 'pre_order' && (
                  <span className="text-silver"> · Pre-order</span>
                )}
              </span>
              <span>{formatPrice(i.line_total_pesewas, order.currency)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex justify-between border-t border-line pt-3 font-bold">
          <span>Subtotal</span>
          <span>{formatPrice(order.subtotal_pesewas, order.currency)}</span>
        </div>
      </div>

      <dl className="mt-4 space-y-2 rounded-2xl border border-line bg-panel p-4 text-sm">
        <div>
          <dt className="text-silver">Payment</dt>
          <dd>{PAYMENT_LABELS[order.payment_method]}</dd>
        </div>
        <div>
          <dt className="text-silver">Deliver to</dt>
          <dd>
            {order.customer_name} · {order.phone}
            <br />
            <span className="whitespace-pre-line">{order.delivery_address}</span>
          </dd>
        </div>
        {order.notes && (
          <div>
            <dt className="text-silver">Notes</dt>
            <dd className="whitespace-pre-line">{order.notes}</dd>
          </div>
        )}
      </dl>
    </section>
  )
}
