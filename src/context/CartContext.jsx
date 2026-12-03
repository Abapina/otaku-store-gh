import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { MAX_QTY } from '../lib/cart'

// The shopping cart, shared by every page and saved in this browser.
//
// DISPLAY ONLY: prices stored here are a snapshot for showing totals. The
// real price must be worked out by the server at checkout, because anyone
// can edit localStorage in their browser.
//
// One line per VARIANT (the thing you actually buy):
// { variantId, productId, slug, name, variantName, image,
//   unitPesewas, currency, fulfilmentType, leadTimeText, qty }

const STORAGE_KEY = 'otaku-cart-v1'

const CartContext = createContext(null)

// Reads the saved cart, ignoring anything broken or tampered with
function loadCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY))
    if (!Array.isArray(saved)) return []
    return saved
      .filter(i => i && typeof i.variantId === 'string' && Number.isInteger(i.qty))
      .map(i => ({ ...i, qty: clampQty(i.qty) }))
  } catch {
    return []
  }
}

function clampQty(qty) {
  return Math.min(MAX_QTY, Math.max(1, Math.floor(qty)))
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(loadCart)

  // Save after every change
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  }, [items])

  // Keep several open tabs in sync
  useEffect(() => {
    function onStorage(e) {
      if (e.key === STORAGE_KEY) setItems(loadCart())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const value = useMemo(() => {
    return {
      items,
      count: items.reduce((sum, i) => sum + i.qty, 0),
      subtotalPesewas: items.reduce((sum, i) => sum + i.unitPesewas * i.qty, 0),

      // Adds qty of a line, or increases it if that variant is already in the cart
      addItem(line, qty = 1) {
        setItems(current => {
          const existing = current.find(i => i.variantId === line.variantId)
          if (existing) {
            return current.map(i =>
              i.variantId === line.variantId ? { ...i, ...line, qty: clampQty(i.qty + qty) } : i
            )
          }
          return [...current, { ...line, qty: clampQty(qty) }]
        })
      },

      setQty(variantId, qty) {
        setItems(current =>
          current.map(i => (i.variantId === variantId ? { ...i, qty: clampQty(qty) } : i))
        )
      },

      removeItem(variantId) {
        setItems(current => current.filter(i => i.variantId !== variantId))
      },

      // Applies fresh product data from the database (see lib/cart.js).
      // checkedIds: the variants that were looked up. Of those, ones missing
      // from `fresh` are no longer for sale and are dropped. Quantities always
      // come from the current cart, so taps made while loading are kept.
      applyRefresh(fresh, checkedIds) {
        const freshById = new Map(fresh.map(l => [l.variantId, l]))
        setItems(current =>
          current.flatMap(i => {
            if (!checkedIds.includes(i.variantId)) return [i]
            const line = freshById.get(i.variantId)
            return line ? [{ ...line, qty: i.qty }] : []
          })
        )
      },

      clear() {
        setItems([])
      },
    }
  }, [items])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCart() {
  const cart = useContext(CartContext)
  if (!cart) throw new Error('useCart must be used inside <CartProvider>')
  return cart
}
