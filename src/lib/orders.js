// Orders: placing them, reading them, and (admins) moving them along.
// The database does the real work and checks (see supabase/migrations/007_orders.sql).
import { supabase } from './supabase'

export const STATUS_LABELS = {
  pending: 'Awaiting payment',
  paid: 'Paid',
  shipped: 'On the way',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}

export const STATUS_STYLES = {
  pending: 'bg-accent/20 text-accent',
  paid: 'bg-sky-500/20 text-sky-400',
  shipped: 'bg-violet-500/20 text-violet-400',
  delivered: 'bg-green-500/20 text-green-400',
  cancelled: 'bg-fg/10 text-silver',
}

export const PAYMENT_LABELS = {
  paystack: 'Pay now: Mobile Money or card',
  cash_on_delivery: 'Cash on delivery',
  momo: 'Mobile Money (manual)', // older orders only; no longer offered
}

// What checkout offers, in this order
export const CHECKOUT_METHODS = ['paystack', 'cash_on_delivery']

// The moves an admin may make from each status (the database enforces the same list)
export const NEXT_STATUSES = {
  pending: ['paid', 'shipped', 'cancelled'],
  paid: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
}

// "024 123-4567" -> "0241234567". Same rule as the database.
export function cleanPhone(text) {
  return text.replace(/[\s-]/g, '')
}

export function isValidPhone(text) {
  return /^\+?[0-9]{9,15}$/.test(cleanPhone(text))
}

// Errors we raise ourselves in SQL (code P0001) are written for customers,
// so show them as they are. Anything else gets a general message.
function friendly(error, fallback) {
  return error?.code === 'P0001' ? error.message : fallback
}

const ORDER_FIELDS =
  'id, order_number, status, payment_method, customer_name, phone, delivery_address, notes, subtotal_pesewas, currency, paid_at, extra_payment_references, created_at, order_items(id, product_name, variant_name, fulfilment_type, unit_price_pesewas, qty, line_total_pesewas)'

// Sends only variant ids and quantities: prices are looked up by the server.
// Returns the new order's id.
export async function placeOrder(cartItems, details) {
  const { data, error } = await supabase.rpc('place_order', {
    p_items: cartItems.map(i => ({ variant_id: i.variantId, qty: i.qty })),
    p_customer_name: details.name.trim(),
    p_phone: cleanPhone(details.phone),
    p_delivery_address: details.address.trim(),
    p_payment_method: details.paymentMethod,
    p_notes: details.notes.trim() || null,
  })
  if (error) throw new Error(friendly(error, 'Could not place your order. Please try again.'))
  return data
}

// RLS: customers get their own orders only; admins get any
export async function getOrder(id) {
  const { data, error } = await supabase.from('orders').select(ORDER_FIELDS).eq('id', id).maybeSingle()
  if (error) throw error
  return data
}

export async function getMyOrders(userId) {
  const { data, error } = await supabase
    .from('orders')
    .select('id, order_number, status, subtotal_pesewas, currency, created_at, order_items(qty)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

export async function adminListOrders(status) {
  let query = supabase.from('orders').select(ORDER_FIELDS).order('created_at', { ascending: false })
  if (status) query = query.eq('status', status)
  const { data, error } = await query
  if (error) throw error
  return data ?? []
}

export async function adminUpdateStatus(orderId, status) {
  const { error } = await supabase.rpc('admin_update_order_status', {
    p_order_id: orderId,
    p_status: status,
  })
  if (error) throw new Error(friendly(error, 'Could not update this order.'))
}

// Paystack (supabase/functions/paystack). The server works out the amount
// from the order in the database and checks payments with Paystack itself.
async function callPaystack(body) {
  const { data, error } = await supabase.functions.invoke('paystack', { body })
  if (error) {
    // The function sends { error } with a message written for customers
    const message = await error.context?.json?.().then(b => b?.error).catch(() => null)
    throw new Error(message || 'Could not reach the payment service. Please try again.')
  }
  return data
}

// Returns the address of Paystack's payment page for this order
export async function startPaystack(orderId) {
  const data = await callPaystack({ action: 'start', order_id: orderId })
  if (!data?.url) throw new Error('Could not start the payment. Please try again.')
  return data.url
}

// Asks the server to check a payment with Paystack. Returns its status,
// for example 'paid', 'abandoned' or 'failed'.
export async function verifyPaystack(orderId, reference) {
  const data = await callPaystack({ action: 'verify', order_id: orderId, reference })
  return data?.status
}

// Customers may cancel their own order while it is unpaid (checked by the database)
export async function cancelMyOrder(orderId) {
  const { error } = await supabase.rpc('cancel_my_order', { p_order_id: orderId })
  if (error) throw new Error(friendly(error, 'Could not cancel this order. Please contact us.'))
}

export function formatDate(iso) {
  return new Date(iso).toLocaleString('en-GH', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}
