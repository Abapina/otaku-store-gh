import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { formatPrice } from '../lib/money'
import { CHECKOUT_METHODS, PAYMENT_LABELS, isValidPhone, placeOrder, startPaystack } from '../lib/orders'
import { supabase } from '../lib/supabase'

const inputClass =
  'w-full rounded-xl border border-line bg-panel px-4 py-3 outline-none focus:border-accent'

const PAYMENT_HINTS = {
  paystack: 'MTN, Telecel or AirtelTigo MoMo, or a bank card. Paid securely through Paystack.',
  cash_on_delivery: 'Pay the rider in cash when your order arrives.',
}

export default function Checkout() {
  const { user, loading } = useAuth()
  const { items, subtotalPesewas, clear } = useCart()
  const navigate = useNavigate()

  const [details, setDetails] = useState({
    name: '',
    phone: '',
    address: '',
    paymentMethod: 'paystack',
    notes: '',
  })
  const [placing, setPlacing] = useState(false)
  const [error, setError] = useState('')

  // Fill in name and phone from the profile, without overwriting typing
  const userId = user?.id
  useEffect(() => {
    if (!userId) return
    let cancelled = false
    supabase
      .from('profiles')
      .select('display_name, phone')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled || !data) return
        setDetails(d => ({
          ...d,
          name: d.name || data.display_name || '',
          phone: d.phone || data.phone || '',
        }))
      })
    return () => {
      cancelled = true
    }
  }, [userId])

  if (loading) return <p className="text-silver">Loading...</p>

  if (!user) {
    return (
      <section className="mx-auto max-w-sm py-10 text-center">
        <h1 className="font-display text-3xl font-bold">Checkout</h1>
        <p className="mt-4 text-silver">
          Log in or create an account to place your order. Your cart is saved.
        </p>
        <Link
          to="/login?next=%2Fcheckout"
          className="mt-6 inline-block rounded-xl bg-accent px-5 py-3 font-bold text-on-accent"
        >
          Log in
        </Link>
      </section>
    )
  }

  // Nothing to buy (also after a successful order, while moving to the next page)
  if (items.length === 0 && !placing) return <Navigate to="/cart" replace />

  function update(field, value) {
    setDetails(d => ({ ...d, [field]: value }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    if (details.name.trim().length < 2) return setError('Enter your name.')
    if (!isValidPhone(details.phone)) return setError('Enter a valid phone number, like 024 123 4567.')
    if (details.address.trim().length < 5) return setError('Enter your delivery address.')

    setPlacing(true)
    try {
      const orderId = await placeOrder(items, details)
      clear()
      if (details.paymentMethod === 'paystack') {
        try {
          // Off to Paystack's payment page; it sends the customer back to the order
          window.location.assign(await startPaystack(orderId))
          return
        } catch {
          // The order is saved: its page has a "Pay now" button to try again
        }
      }
      navigate(`/order/${orderId}`, { replace: true })
    } catch (err) {
      setError(err.message)
      setPlacing(false)
    }
  }

  const currency = items[0]?.currency ?? 'GHS'

  return (
    <section className="mx-auto max-w-xl">
      <Link to="/cart" className="text-sm text-silver underline">Back to cart</Link>
      <h1 className="mt-2 font-display text-3xl font-bold">Checkout</h1>

      <div className="mt-6 rounded-2xl border border-line bg-panel p-4">
        <h2 className="font-semibold">Your order</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {items.map(i => (
            <li key={i.variantId} className="flex justify-between gap-3">
              <span className="text-silver">
                {i.qty} × {i.name}
                {i.variantName && ` (${i.variantName})`}
              </span>
              <span>{formatPrice(i.unitPesewas * i.qty, i.currency)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex justify-between border-t border-line pt-3 font-bold">
          <span>Subtotal</span>
          <span>{formatPrice(subtotalPesewas, currency)}</span>
        </div>
        <p className="mt-1 text-xs text-silver">
          Final prices are confirmed when you place the order. Delivery cost is agreed when we call
          you and is not part of this payment.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">Full name</span>
          <input
            className={inputClass}
            value={details.name}
            onChange={e => update('name', e.target.value)}
            autoComplete="name"
            required
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-sm font-semibold">Phone number</span>
          <input
            className={inputClass}
            type="tel"
            placeholder="024 123 4567"
            value={details.phone}
            onChange={e => update('phone', e.target.value)}
            autoComplete="tel"
            required
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-sm font-semibold">Delivery address</span>
          <textarea
            className={`${inputClass} min-h-24`}
            placeholder="Area, street, landmark, GPS address"
            value={details.address}
            onChange={e => update('address', e.target.value)}
            autoComplete="street-address"
            required
          />
        </label>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Payment</legend>
          <div className="space-y-2">
            {CHECKOUT_METHODS.map(value => (
              <label
                key={value}
                className={`flex cursor-pointer gap-3 rounded-xl border p-3 ${
                  details.paymentMethod === value ? 'border-accent bg-accent/10' : 'border-line'
                }`}
              >
                <input
                  type="radio"
                  name="payment"
                  value={value}
                  checked={details.paymentMethod === value}
                  onChange={() => update('paymentMethod', value)}
                  className="mt-1 accent-accent"
                />
                <span>
                  <span className="block font-semibold">{PAYMENT_LABELS[value]}</span>
                  <span className="block text-sm text-silver">{PAYMENT_HINTS[value]}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <label className="block">
          <span className="mb-1 block text-sm font-semibold">Notes (optional)</span>
          <textarea
            className={`${inputClass} min-h-20`}
            maxLength={500}
            value={details.notes}
            onChange={e => update('notes', e.target.value)}
          />
        </label>

        {error && (
          <p className="text-sm text-red-400" role="alert">
            {error}{' '}
            {/(no longer available|left of|same item)/.test(error) && (
              <Link to="/cart" className="underline">Review your cart</Link>
            )}
          </p>
        )}

        <button
          disabled={placing}
          className="w-full rounded-xl bg-accent py-3 font-bold text-on-accent disabled:opacity-50"
        >
          {placing
            ? 'Placing order...'
            : details.paymentMethod === 'paystack'
              ? `Place order and pay ${formatPrice(subtotalPesewas, currency)}`
              : 'Place order'}
        </button>
      </form>
    </section>
  )
}
