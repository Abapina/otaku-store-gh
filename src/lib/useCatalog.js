import { useEffect, useState } from 'react'
import { getCategories, getProducts } from './catalog'

// Loads all active products and categories from Supabase.
// Returns { products, categories, loading, error, retry }.
export function useCatalog() {
  const [state, setState] = useState({
    products: [],
    categories: [],
    loading: true,
    error: null,
  })
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let ignore = false

    Promise.all([getProducts(), getCategories()])
      .then(([products, categories]) => {
        if (!ignore) setState({ products, categories, loading: false, error: null })
      })
      .catch(error => {
        if (!ignore) setState(s => ({ ...s, loading: false, error }))
      })

    return () => {
      ignore = true
    }
  }, [reloadKey])

  function retry() {
    setState(s => ({ ...s, loading: true, error: null }))
    setReloadKey(k => k + 1)
  }

  return { ...state, retry }
}
