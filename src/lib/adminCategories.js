// Admin-only category changes. RLS ("Admins manage categories") checks every write.
import { supabase } from './supabase'

export async function getCategoriesForAdmin() {
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, slug, description, sort_order, is_active, products(count)')
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true })
  if (error) throw error
  return data.map(c => ({ ...c, productCount: c.products?.[0]?.count ?? 0 }))
}

function friendly(error, fallback) {
  if (error?.code === '23505') return 'That slug is already used by another category.'
  return fallback
}

export async function createCategory(fields) {
  const { error } = await supabase.from('categories').insert(fields)
  if (error) throw new Error(friendly(error, 'Could not add the category.'))
}

export async function updateCategory(id, fields) {
  const { data, error } = await supabase.from('categories').update(fields).eq('id', id).select('id')
  // RLS can silently block an update, so also check that a row changed
  if (error || !data?.length) throw new Error(friendly(error, 'Could not save the category.'))
}

// Saves a new order: each category's sort_order becomes its position in the list
export async function saveCategoryOrder(ids) {
  const results = await Promise.all(
    ids.map((id, i) => supabase.from('categories').update({ sort_order: i + 1 }).eq('id', id))
  )
  if (results.some(r => r.error)) throw new Error('Could not save the new order.')
}
