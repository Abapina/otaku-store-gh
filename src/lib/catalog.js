import { supabase } from './supabase'

function productFields({ withInnerCategory = false } = {}) {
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
    .select(productFields({ withInnerCategory: Boolean(categorySlug) }))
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

export function formatPrice(pesewas, currency = 'GHS') {
  if (pesewas == null) return ''

  return new Intl.NumberFormat('en-GH', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(pesewas / 100)
}
