import { supabase } from './supabase'

function productFields({ withInnerCategory = false, withVariants = false } = {}) {
  return [
    'id',
    'name',
    'slug',
    'description',
    'price_pesewas',
    'compare_at_price_pesewas',
    'currency',
    'fulfilment_type',
    'lead_time_text',
    'images',
    'is_active',
    'created_at',
    `categories${withInnerCategory ? '!inner' : ''}(id, name, slug)`,
    ...(withVariants ? ['product_variants(id, is_active)'] : []),
  ].join(', ')
}

export async function getCategories() {
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, slug, sort_order')
    .eq('is_active', true)
    .order('sort_order', { ascending: true })

  if (error) throw error
  return data ?? []
}

export async function getProducts({ categorySlug } = {}) {
  let query = supabase
    .from('products')
    .select(productFields({ withInnerCategory: Boolean(categorySlug), withVariants: true }))
    .eq('is_active', true)
    .order('created_at', { ascending: true })

  if (categorySlug) {
    query = query.eq('categories.slug', categorySlug)
  }

  const { data, error } = await query

  if (error) throw error
  return data ?? []
}

export async function getProductBySlug(slug) {
  const { data, error } = await supabase
    .from('products')
    .select(productFields())
    .eq('slug', slug)
    .eq('is_active', true)
    .maybeSingle()

  if (error) throw error
  if (!data) return null

  const { data: variants, error: variantsError } = await supabase
    .from('product_variants')
    .select('id, sku, name, price_pesewas')
    .eq('product_id', data.id)
    .eq('is_active', true)
    .order('created_at', { ascending: true })

  if (variantsError) throw variantsError

  return { ...data, variants: variants ?? [] }
}

// True when a product (from getProducts) has more than one active variant,
// so the shopper must pick one on the product page before adding to cart.
export function hasOptions(product) {
  const variants = product.product_variants ?? []
  return variants.filter(v => v.is_active).length > 1
}

// The newest products first, for the Home page's featured section.
export function newestProducts(products, count = 4) {
  return [...products]
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, count)
}
