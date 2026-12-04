import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import Icon from '../components/Icon'
import ProductCard from '../components/ProductCard'
import { ProductGridSkeleton } from '../components/CatalogStatus'
import { useAuth } from '../context/AuthContext'
import { useWishlist } from '../context/WishlistContext'
import { getProductsByIds } from '../lib/wishlist'

export default function Wishlist() {
  const { user } = useAuth()
  const { ids } = useWishlist()
  const [products, setProducts] = useState(null)
  const [error, setError] = useState('')

  // Reload when a product is added; removals just filter the list below
  const idsKey = [...ids].sort().join(',')
  useEffect(() => {
    let cancelled = false
    getProductsByIds(idsKey ? idsKey.split(',') : [])
      .then(p => {
        if (cancelled) return
        setError('')
        setProducts(p)
      })
      .catch(() => {
        if (!cancelled) setError('Could not load your wishlist.')
      })
    return () => {
      cancelled = true
    }
  }, [idsKey])

  const visible = (products ?? []).filter(p => ids.has(p.id))

  return (
    <section>
      <h1 className="font-display text-3xl font-bold">Wishlist</h1>
      {!user && ids.size > 0 && (
        <p className="mt-2 text-sm text-silver">
          Saved on this device.{' '}
          <Link to="/login?next=%2Fwishlist" className="text-accent underline">Log in</Link> to keep them in your account.
        </p>
      )}

      {error && <p className="mt-4 text-sm text-red-400">{error}</p>}
      {!products && !error && ids.size > 0 && <ProductGridSkeleton count={Math.min(ids.size, 4)} />}

      {products && visible.length === 0 && (
        <div className="py-10 text-center">
          <p className="text-silver">
            Nothing saved yet. Tap the <Icon name="heart" className="inline h-4 w-4" /> on any product
            to keep it here.
          </p>
          <Link
            to="/shop"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 font-bold text-on-accent"
          >
            Browse the shop
            <Icon name="arrowRight" className="h-4 w-4" />
          </Link>
        </div>
      )}

      {visible.length > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {visible.map(p => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </section>
  )
}
