import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { supabase } from '../../lib/supabase'

function Stat({ label, value }) {
  return (
    <div className="rounded-2xl border border-line bg-panel p-4">
      <p className="text-sm text-silver">{label}</p>
      <p className="mt-1 font-display text-3xl font-bold">{value}</p>
    </div>
  )
}

export default function AdminDashboard() {
  const [stats, setStats] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    async function load() {
      // RLS: admins can read every product, including unpublished drafts
      const [{ data, error }, pendingOrders] = await Promise.all([
        supabase.from('products').select('id, is_active, fulfilment_type'),
        // head: true asks only for the count, not the rows
        supabase.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      ])
      if (cancelled) return
      if (error) {
        setError('Could not load dashboard data.')
        return
      }
      setStats({
        total: data.length,
        published: data.filter(p => p.is_active).length,
        drafts: data.filter(p => !p.is_active).length,
        preorders: data.filter(p => p.fulfilment_type === 'pre_order').length,
        // '—' if orders cannot be read (for example before migration 007 is run)
        pendingOrders: pendingOrders.error ? '—' : (pendingOrders.count ?? 0),
      })
    }
    load()
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <section>
      <h1 className="font-display text-3xl font-bold">Dashboard</h1>

      {error && <p className="mt-4 text-sm text-red-400">{error}</p>}
      {!stats && !error && <p className="mt-4 text-silver">Loading...</p>}

      {stats && (
        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
          <Stat label="Products" value={stats.total} />
          <Stat label="Published" value={stats.published} />
          <Stat label="Drafts" value={stats.drafts} />
          <Stat label="Pre-order items" value={stats.preorders} />
          <Stat label="Orders awaiting payment" value={stats.pendingOrders} />
        </div>
      )}

      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          to="/admin/orders"
          className="inline-block rounded-xl bg-accent px-5 py-3 font-bold text-on-accent"
        >
          Manage orders
        </Link>
        <Link
          to="/admin/products"
          className="inline-block rounded-xl border border-line px-5 py-3 font-bold"
        >
          Manage products
        </Link>
      </div>
    </section>
  )
}
