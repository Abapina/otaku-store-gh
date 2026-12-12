// Admin-only helpers for creating and editing products.
// Every write here is checked by the database (RLS + is_admin()); if a
// non-admin calls these, Supabase rejects the write.
import { supabase } from './supabase'

const BUCKET = 'product-images'
const MAX_IMAGE_BYTES = 5 * 1024 * 1024 // 5 MB
// The same types the product-images bucket accepts (migration 012). No SVG.
export const IMAGE_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' }

// "Naruto Hoodie!" -> "naruto-hoodie"
export function slugify(text) {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '') // strip accents
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

// Turns what the admin typed ("55", "55.5", "55.50") into whole pesewas (5550).
// Works on the text itself, not floats, so 0.1 + 0.2 style rounding errors
// can never change a price. Returns null if the text is not a valid amount.
export function cedisToPesewas(text) {
  const value = String(text).trim()
  if (!/^\d+(\.\d{1,2})?$/.test(value)) return null
  const [whole, fraction = ''] = value.split('.')
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
}

// 5550 -> "55.50", for filling the form when editing.
export function pesewasToCedis(pesewas) {
  if (pesewas == null) return ''
  return (pesewas / 100).toFixed(2)
}

// All categories, including hidden ones (admins can read those through RLS).
export async function getAllCategories() {
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, is_active')
    .order('sort_order', { ascending: true })
  if (error) throw error
  return data ?? []
}

// One product with its variants and their stock, for the edit form.
export async function getProductForEdit(id) {
  const { data, error } = await supabase
    .from('products')
    .select(
      'id, category_id, name, slug, description, price_pesewas, compare_at_price_pesewas, fulfilment_type, lead_time_text, images, is_active, product_variants(id, name, created_at, inventory(on_hand, reorder_threshold))'
    )
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  return data
}

// Uploads one image file and returns its public URL.
export async function uploadProductImage(file) {
  const ext = IMAGE_TYPES[file.type]
  if (!ext) {
    throw new Error(`"${file.name}" must be a JPG, PNG, WebP or GIF image.`)
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error(`"${file.name}" is larger than 5 MB.`)
  }
  // The extension comes from the checked type, never from the file name
  // A random name means two uploads can never overwrite each other
  const path = `products/${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { contentType: file.type })
  if (error) throw new Error(`Could not upload "${file.name}".`)
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}

// Friendlier messages for the database errors an admin is likely to hit.
function friendlyError(error, fallback) {
  if (error?.code === '23505') return 'That slug is already used by another product.'
  if (error?.code === '23514') return 'A value was rejected by the database. Check the prices.'
  return fallback
}

// Creates or updates a product, then makes sure it has a default variant with
// a stock row. `fields` are the products columns; `stock` is
// { onHand, reorderThreshold } or null to leave stock alone.
// Returns the product id.
//
// Note: these are separate requests, not one transaction. If a later step
// fails, the product row is still saved (new products start as drafts, so
// shoppers never see a half-saved one) and saving again finishes the job.
export async function saveProduct({ id, fields, stock }) {
  let productId = id

  if (productId) {
    const { data, error } = await supabase
      .from('products')
      .update(fields)
      .eq('id', productId)
      .select('id')
    // RLS can silently block an update, so also check that a row changed
    if (error || !data?.length) throw new Error(friendlyError(error, 'Could not save the product.'))
  } else {
    const { data, error } = await supabase
      .from('products')
      .insert(fields)
      .select('id')
      .single()
    if (error) throw new Error(friendlyError(error, 'Could not create the product.'))
    productId = data.id
  }

  if (!stock) return productId

  // Find the product's first variant, or create a "Default" one
  const { data: variants, error: variantsError } = await supabase
    .from('product_variants')
    .select('id')
    .eq('product_id', productId)
    .order('created_at', { ascending: true })
    .limit(1)
  if (variantsError) throw new Error('Product saved, but its stock could not be loaded.')

  let variantId = variants[0]?.id
  if (!variantId) {
    const { data, error } = await supabase
      .from('product_variants')
      .insert({ product_id: productId, name: 'Default' })
      .select('id')
      .single()
    if (error) throw new Error('Product saved, but its variant could not be created. Save again to retry.')
    variantId = data.id
  }

  // Insert the stock row, or update it if it already exists
  const { error: stockError } = await supabase.from('inventory').upsert({
    variant_id: variantId,
    on_hand: stock.onHand,
    reorder_threshold: stock.reorderThreshold,
  })
  if (stockError) {
    throw new Error(
      stockError.code === '23514'
        ? 'Product saved, but stock cannot go below what is already reserved by orders.'
        : 'Product saved, but its stock could not be updated. Save again to retry.'
    )
  }

  return productId
}

// ---------- Options (variants) and their stock ----------

// All of a product's options, oldest first, with their stock row
export async function getVariants(productId) {
  const { data, error } = await supabase
    .from('product_variants')
    .select('id, name, sku, price_pesewas, is_active, created_at, inventory(on_hand, reserved, reorder_threshold)')
    .eq('product_id', productId)
    .order('created_at', { ascending: true })
  if (error) throw error
  return data.map(v => {
    const inv = Array.isArray(v.inventory) ? v.inventory[0] : v.inventory
    return {
      ...v,
      on_hand: inv?.on_hand ?? 0,
      reserved: inv?.reserved ?? 0,
      reorder_threshold: inv?.reorder_threshold ?? 0,
    }
  })
}

function variantError(error, fallback) {
  if (error?.code === '23505') return 'That SKU is already used by another option.'
  if (error?.code === '23514') return 'Stock cannot go below what is already reserved by orders.'
  return fallback
}

// Creates or updates one option and its stock row.
// fields: { name, sku, price_pesewas, is_active }; stock: { onHand, reorderThreshold }
export async function saveVariant({ id, productId, fields, stock }) {
  let variantId = id
  if (variantId) {
    const { data, error } = await supabase
      .from('product_variants')
      .update(fields)
      .eq('id', variantId)
      .select('id')
    if (error || !data?.length) throw new Error(variantError(error, 'Could not save this option.'))
  } else {
    const { data, error } = await supabase
      .from('product_variants')
      .insert({ ...fields, product_id: productId })
      .select('id')
      .single()
    if (error) throw new Error(variantError(error, 'Could not add this option.'))
    variantId = data.id
  }

  // Only on_hand and reorder_threshold are sent, so "reserved" is never touched
  const { error } = await supabase.from('inventory').upsert({
    variant_id: variantId,
    on_hand: stock.onHand,
    reorder_threshold: stock.reorderThreshold,
  })
  if (error) throw new Error(variantError(error, 'Option saved, but its stock could not be updated.'))
}

