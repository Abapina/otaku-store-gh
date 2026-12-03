// Cart helpers. The cart itself lives in context/CartContext.jsx.
import { supabase } from './supabase'

export const MAX_QTY = 10

// Builds a cart line from a product and one of its variants.
// A variant's own price wins; otherwise the product price is used.
export function lineFromProduct(product, variant) {
  return {
    variantId: variant.id,
    productId: product.id,
    slug: product.slug,
    name: product.name,
    // "Default" is the automatic variant, so there is nothing to show
    variantName: variant.name && variant.name !== 'Default' ? variant.name : '',
    image: product.images?.[0] ?? '',
    unitPesewas: variant.price_pesewas ?? product.price_pesewas,
    currency: product.currency,
    fulfilmentType: product.fulfilment_type,
    leadTimeText: product.lead_time_text ?? '',
  }
}

// The only variant a shopper can buy without choosing, or null when the
// product has several options (or none for sale).
export function singleActiveVariant(product) {
  const active = (product.product_variants ?? []).filter(v => v.is_active)
  return active.length === 1 ? active[0] : null
}

// Re-reads every cart line from the database, so the cart shows current
// names and prices. RLS only returns variants that are active AND belong to
// a published product, so anything missing here is no longer for sale.
// Returns { fresh, removedNames }.
export async function refreshCartLines(items) {
  if (items.length === 0) return { fresh: [], removedNames: [] }

  const { data, error } = await supabase
    .from('product_variants')
    .select(
      'id, name, price_pesewas, products(id, slug, name, images, price_pesewas, currency, fulfilment_type, lead_time_text)'
    )
    .in('id', items.map(i => i.variantId))
  if (error) throw error

  const byId = new Map(data.filter(v => v.products).map(v => [v.id, v]))
  const fresh = []
  const removedNames = []
  for (const item of items) {
    const variant = byId.get(item.variantId)
    if (variant) {
      fresh.push({ ...lineFromProduct(variant.products, variant), qty: item.qty })
    } else {
      removedNames.push(item.name)
    }
  }
  return { fresh, removedNames }
}
