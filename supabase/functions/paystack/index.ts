// Paystack payments for Otaku Store GH (Supabase Edge Function "paystack").
//
// One function, three jobs:
//   1. { action: "start", order_id }   signed-in customer starts paying an order.
//      Returns { url } of Paystack's payment page.
//   2. { action: "verify", order_id, reference? }   after Paystack sends the
//      customer back. Asks Paystack whether the payment went through.
//   3. Paystack webhook (request has an x-paystack-signature header). Paystack
//      tells us about a successful charge, even if the customer closed the tab.
//
// Safety:
// * The amount always comes from the order in the database (place_order
//   worked it out from real prices). Nothing the browser sends sets a price.
// * A payment is only recorded after Paystack's own API confirms it, and
//   confirm_paystack_payment() checks the amount and currency again.
// * The secret key lives only in this function's secrets (PAYSTACK_SECRET_KEY),
//   never in the website code.
//
// Secrets (set with `supabase secrets set ...`):
//   PAYSTACK_SECRET_KEY  sk_test_... while testing, sk_live_... when you go live
//   SITE_URL             optional, comma-separated site addresses Paystack may
//                        send customers back to. Default: http://localhost:5173
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.

import { createClient } from 'npm:@supabase/supabase-js@2'

const PAYSTACK_API = 'https://api.paystack.co'
const SECRET = Deno.env.get('PAYSTACK_SECRET_KEY') ?? ''
const SITE_URLS = (Deno.env.get('SITE_URL') ?? 'http://localhost:5173')
  .split(',')
  .map(s => s.trim().replace(/\/+$/, ''))
  .filter(Boolean)

const admin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false } },
)

// Browsers may only call this function from our own site (SITE_URL).
// Paystack's webhook is a server call and does not use CORS at all.
let allowOrigin = SITE_URLS[0] ?? ''
function cors() {
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(), 'Content-Type': 'application/json' },
  })
}

// "Pay now" clicked again within this time reuses nothing and is refused,
// so one customer cannot flood Paystack with new transactions.
const START_COOLDOWN_MS = 20_000

// Errors meant for the customer
class UserError extends Error {}
// Problems that retrying will not fix (the webhook then answers 200 so
// Paystack stops resending, and the problem is logged for you to look at)
class FinalError extends Error {}

async function paystack(path: string, init: RequestInit = {}) {
  const res = await fetch(`${PAYSTACK_API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${SECRET}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  })
  const body = await res.json().catch(() => null)
  if (!res.ok || !body?.status) {
    console.error('Paystack error', res.status, body?.message)
    throw new Error(`Paystack request failed (${res.status})`)
  }
  return body.data
}

// Ask Paystack about a payment and record it if it succeeded.
// expectedOrderId: when a customer asks, the payment must belong to their order.
async function verifyAndRecord(reference: string, expectedOrderId?: string) {
  const tx = await paystack(`/transaction/verify/${encodeURIComponent(reference)}`)
  if (tx.status !== 'success') return { status: tx.status as string } // abandoned, failed, ongoing...

  let meta = tx.metadata
  if (typeof meta === 'string') {
    try {
      meta = JSON.parse(meta)
    } catch {
      meta = null
    }
  }
  const orderId = meta?.order_id
  if (!orderId) {
    if (expectedOrderId) throw new UserError('That payment is not for this order.')
    return { status: 'ignored' } // a Paystack payment that is not a store order
  }
  if (expectedOrderId && orderId !== expectedOrderId) {
    throw new UserError('That payment belongs to a different order.')
  }

  const { data, error } = await admin.rpc('confirm_paystack_payment', {
    p_order_id: orderId,
    p_reference: reference,
    p_amount_pesewas: tx.amount,
    p_currency: tx.currency,
  })
  if (error) {
    // P0001 = our own checks in SQL (wrong amount, not a Paystack order...)
    const Err = error.code === 'P0001' ? FinalError : Error
    throw new Err(`Could not record payment ${reference}: ${error.message}`)
  }
  return { status: data === 'not_pending' ? 'paid_after_cancel' : 'paid' }
}

// Compare two strings without leaking where they differ
function sameText(a: string, b: string) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

async function hmacSha512Hex(key: string, message: string) {
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(key),
    { name: 'HMAC', hash: 'SHA-512' },
    false,
    ['sign'],
  )
  const sig = await crypto.subtle.sign('HMAC', cryptoKey, new TextEncoder().encode(message))
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('')
}

async function handleWebhook(req: Request) {
  const raw = await req.text()
  const signature = req.headers.get('x-paystack-signature') ?? ''
  if (!sameText(await hmacSha512Hex(SECRET, raw), signature)) {
    return new Response('Bad signature', { status: 401 })
  }

  const event = JSON.parse(raw)
  if (event?.event === 'charge.success' && event.data?.reference) {
    try {
      // Check with Paystack's API too, rather than trusting the message alone
      await verifyAndRecord(String(event.data.reference))
    } catch (e) {
      console.error('Webhook could not record payment', e)
      // Paystack retries on errors; only ask it to when a retry could help
      if (!(e instanceof FinalError)) return new Response('Error', { status: 500 })
    }
  }
  return new Response('OK', { status: 200 })
}

async function handleCustomer(req: Request) {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  const { data: auth } = await admin.auth.getUser(token)
  const user = auth?.user
  if (!user) return json({ error: 'Please log in again.' }, 401)

  const body = await req.json().catch(() => ({}))
  const { action, order_id: orderId, reference } = body ?? {}
  if (typeof orderId !== 'string') return json({ error: 'Missing order.' }, 400)

  // Only the customer's OWN order
  const { data: order, error } = await admin
    .from('orders')
    .select('id, order_number, user_id, status, payment_method, subtotal_pesewas, currency, paid_at, paystack_reference, paystack_started_at')
    .eq('id', orderId)
    .eq('user_id', user.id)
    .maybeSingle()
  if (error) throw error
  if (!order) return json({ error: 'Order not found.' }, 404)
  if (order.payment_method !== 'paystack') {
    return json({ error: 'This order is not paid online.' }, 400)
  }

  if (action === 'start') {
    if (order.paid_at) return json({ error: 'This order is already paid.' }, 400)
    if (order.status !== 'pending') return json({ error: 'This order can no longer be paid.' }, 400)
    if (!(order.subtotal_pesewas > 0)) return json({ error: 'This order has nothing to pay.' }, 400)
    if (!user.email) return json({ error: 'Your account needs an email address to pay online.' }, 400)
    const startedAgo = Date.now() - new Date(order.paystack_started_at ?? 0).getTime()
    if (startedAgo < START_COOLDOWN_MS) {
      return json({ error: 'Payment was just started. Please wait a few seconds and try again.' }, 429)
    }

    // Send the customer back to the site they came from, if it is one of ours
    const origin = (req.headers.get('Origin') ?? '').replace(/\/+$/, '')
    const site = SITE_URLS.includes(origin) ? origin : SITE_URLS[0]

    // A new reference each time: Paystack refuses to reuse one
    const ref = `OTK${order.order_number}-${crypto.randomUUID().slice(0, 8)}`
    const tx = await paystack('/transaction/initialize', {
      method: 'POST',
      body: JSON.stringify({
        email: user.email,
        amount: order.subtotal_pesewas, // pesewas, as Paystack expects
        currency: order.currency,
        reference: ref,
        callback_url: `${site}/order/${order.id}`,
        channels: ['mobile_money', 'card'],
        metadata: { order_id: order.id, order_number: order.order_number },
      }),
    })

    const { error: refError } = await admin.rpc('set_paystack_reference', {
      p_order_id: order.id,
      p_reference: ref,
    })
    if (refError) throw refError

    return json({ url: tx.authorization_url })
  }

  if (action === 'verify') {
    if (order.paid_at) return json({ status: 'paid' })
    const ref = typeof reference === 'string' && reference ? reference : order.paystack_reference
    if (!ref) return json({ status: 'not_started' })
    return json(await verifyAndRecord(ref, order.id))
  }

  return json({ error: 'Unknown action.' }, 400)
}

Deno.serve(async req => {
  const origin = (req.headers.get('Origin') ?? '').replace(/\/+$/, '')
  allowOrigin = SITE_URLS.includes(origin) ? origin : (SITE_URLS[0] ?? '')
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors() })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  if (!SECRET) {
    console.error('PAYSTACK_SECRET_KEY is not set')
    return json({ error: 'Online payment is not set up yet.' }, 503)
  }

  try {
    if (req.headers.has('x-paystack-signature')) return await handleWebhook(req)
    return await handleCustomer(req)
  } catch (e) {
    if (e instanceof UserError) return json({ error: e.message }, 400)
    console.error(e)
    return json({ error: 'Something went wrong with the payment. Please try again.' }, 500)
  }
})
