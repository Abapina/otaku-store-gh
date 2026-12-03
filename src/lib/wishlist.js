// Wishlist database calls. RLS limits every query to the signed-in user's rows.
import { supabase } from './supabase'

// Same fields ProductCard needs (see lib/catalog.js)
const CARD_FIELDS =
  'id, name, slug, description, price_pesewas, compare_at_price_pesewas, currency, fulfilment_type, lead_time_text, images, is_active, created_at, categories(id, name, slug), product_variants(id, is_active)'

export async function getWishlistIds(userId) {
  const { data, error } = await supabase
    .from('wishlist_items')
    .select('product_id')
    .eq('user_id', userId)
  if (error) throw error
  return data.map(r => r.product_id)
}

// The saved products to show as cards. Works logged in or out, because
// anyone may read published products; unpublished ones are hidden by RLS.
export async function getProductsByIds(ids) {
  if (ids.length === 0) return []
  const { data, error } = await supabase.from('products').select(CARD_FIELDS).in('id', ids)
  if (error) throw error
  return data
}

// Adds several products at once; ones already saved are skipped
export async function addToWishlist(userId, productIds) {
  if (productIds.length === 0) return
  const { error } = await supabase
    .from('wishlist_items')
    .upsert(
      productIds.map(product_id => ({ user_id: userId, product_id })),
      { onConflict: 'user_id,product_id', ignoreDuplicates: true }
    )
  if (error) throw error
}

export async function removeFromWishlist(userId, productId) {
  const { error } = await supabase
    .from('wishlist_items')
    .delete()
    .eq('user_id', userId)
    .eq('product_id', productId)
  if (error) throw error
}
