import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { useAuth } from './AuthContext'
import { addToWishlist, getWishlistIds, removeFromWishlist } from '../lib/wishlist'

// Which products are saved ("hearted").
// Logged out: kept in this browser. Logged in: kept in the database, and any
// hearts saved while logged out are copied to the account on login.

const GUEST_KEY = 'otaku-wishlist-guest-v1'
const EMPTY = new Set()

const WishlistContext = createContext(null)

function loadGuest() {
  try {
    const saved = JSON.parse(localStorage.getItem(GUEST_KEY))
    return new Set(Array.isArray(saved) ? saved.filter(id => typeof id === 'string') : [])
  } catch {
    return new Set()
  }
}

function saveGuest(ids) {
  if (ids.size === 0) localStorage.removeItem(GUEST_KEY)
  else localStorage.setItem(GUEST_KEY, JSON.stringify([...ids]))
}

export function WishlistProvider({ children }) {
  const { user } = useAuth()
  const userId = user?.id ?? null

  const [guestIds, setGuestIds] = useState(loadGuest)
  // The account's saved ids, tagged with whose they are so a stale list is never shown
  const [account, setAccount] = useState({ userId: null, ids: new Set() })
  const [error, setError] = useState('')

  // On login: load the account's wishlist and move any guest hearts into it
  useEffect(() => {
    if (!userId) return
    let cancelled = false
    async function load() {
      try {
        const guest = [...loadGuest()]
        if (guest.length > 0) {
          await addToWishlist(userId, guest)
          localStorage.removeItem(GUEST_KEY)
        }
        const ids = await getWishlistIds(userId)
        if (cancelled) return
        if (guest.length > 0) setGuestIds(new Set())
        setAccount({ userId, ids: new Set(ids) })
      } catch {
        if (!cancelled) setAccount({ userId, ids: new Set() })
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [userId])

  const ids = userId ? (account.userId === userId ? account.ids : EMPTY) : guestIds

  const value = useMemo(() => {
    function setAccountIds(update) {
      setAccount(a => (a.userId === userId ? { userId, ids: update(new Set(a.ids)) } : a))
    }

    return {
      ids,
      count: ids.size,
      error,
      has: productId => ids.has(productId),

      async toggle(productId) {
        setError('')
        const adding = !ids.has(productId)

        if (!userId) {
          setGuestIds(current => {
            const next = new Set(current)
            if (adding) next.add(productId)
            else next.delete(productId)
            saveGuest(next)
            return next
          })
          return
        }

        // Update the screen straight away, and undo it if the save fails
        setAccountIds(s => {
          if (adding) s.add(productId)
          else s.delete(productId)
          return s
        })
        try {
          if (adding) await addToWishlist(userId, [productId])
          else await removeFromWishlist(userId, productId)
        } catch {
          setAccountIds(s => {
            if (adding) s.delete(productId)
            else s.add(productId)
            return s
          })
          setError('Could not update your wishlist. Please try again.')
        }
      },
    }
  }, [ids, userId, error])

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useWishlist() {
  const ctx = useContext(WishlistContext)
  if (!ctx) throw new Error('useWishlist must be used inside <WishlistProvider>')
  return ctx
}
