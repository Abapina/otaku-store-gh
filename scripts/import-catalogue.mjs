// scripts/import-catalogue.mjs
// Adds the products in catalogue/catalogue.json (exported from catalogue.xlsx) to the
// store as HIDDEN DRAFTS, uploading their photos from catalogue/photos.
// Run it YOURSELF in your own terminal (never let an AI tool run it or read .env.db.local):
//   npm run catalogue:import -- --dry-run   -> checks the file and photos, shows what WOULD happen
//   npm run catalogue:import                -> does it (asks before writing)
//
// It needs SUPABASE_SERVICE_ROLE_KEY in .env.db.local (Supabase dashboard > Project
// Settings > API keys > service_role / secret key). That key skips every security rule, so it
// lives only in .env.db.local (git-ignored), is NEVER printed and NEVER goes in the app.
//
// Rules it follows:
// - Every product is saved with is_active = false: shoppers cannot see it until you
//   publish it in the admin panel.
// - A product with no price in the sheet gets price 0 for now. Set the real price before
//   publishing.
// - A product with no fulfilment gets "pre_order" for now.
// - A product whose slug already exists is skipped, so running it twice adds nothing twice.
// - If anything fails half-way through a product, that product and its uploaded photos
//   are removed again.

import { readFileSync, existsSync, statSync } from 'node:fs'
import { join, dirname, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomUUID } from 'node:crypto'
import { createInterface } from 'node:readline/promises'
import { createClient } from '@supabase/supabase-js'

const here = dirname(fileURLToPath(import.meta.url))
const catalogueDir = join(here, '..', 'catalogue')
const photosDir = join(catalogueDir, 'photos')
const BUCKET = 'product-images'
const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const TYPES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' }

const dryRun = process.argv.slice(2).includes('--dry-run')

// Same as slugify() in src/lib/adminProducts.js
function slugify(text) {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

// 25 or 25.5 (cedis, from the sheet) -> 2500 or 2550 pesewas. null stays null.
function toPesewas(cedis) {
  if (cedis == null) return null
  const pesewas = Math.round(Number(cedis) * 100)
  if (!Number.isFinite(pesewas) || pesewas < 0) throw new Error(`"${cedis}" is not a valid price`)
  return pesewas
}

function fail(message) {
  console.error(message)
  process.exit(1)
}

// ---------- 1. Check the file and the photos (no network) ----------

const jsonPath = join(catalogueDir, 'catalogue.json')
if (!existsSync(jsonPath)) fail('catalogue/catalogue.json is missing.')
const { products } = JSON.parse(readFileSync(jsonPath, 'utf8'))

const problems = []
const seenSlugs = new Set()
for (const p of products) {
  p.slug = slugify(p.name)
  if (seenSlugs.has(p.slug)) problems.push(`${p.name}: another product has the same slug "${p.slug}"`)
  seenSlugs.add(p.slug)
  if (!p.category) problems.push(`${p.name}: no category`)
  if (p.photos.length === 0) problems.push(`${p.name}: no photos`)
  for (const file of p.photos) {
    const path = join(photosDir, file)
    if (!existsSync(path)) problems.push(`${p.name}: photo "${file}" not found in catalogue/photos`)
    else if (statSync(path).size > MAX_IMAGE_BYTES) problems.push(`${p.name}: photo "${file}" is over 5 MB`)
    else if (!TYPES[extname(file).toLowerCase()]) problems.push(`${p.name}: photo "${file}" is not JPG, PNG or WEBP`)
  }
  try {
    p.pricePesewas = toPesewas(p.price) ?? 0
    p.wasPesewas = toPesewas(p.was_price)
    p.costPesewas = toPesewas(p.supplier_cost)
    for (const o of p.options) o.pricePesewas = toPesewas(o.price)
  } catch (e) {
    problems.push(`${p.name}: ${e.message}`)
  }
  p.fulfilmentType = p.fulfilment === 'Ready stock' ? 'ready_stock' : 'pre_order'
}
if (problems.length) fail('Fix these first:\n' + problems.map(x => '  - ' + x).join('\n'))

console.log(`catalogue.json: ${products.length} products, all photos found.`)

// ---------- 2. Connect ----------

const url = process.env.VITE_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url) fail('VITE_SUPABASE_URL is missing from .env.local.')
if (!key) fail('SUPABASE_SERVICE_ROLE_KEY is missing. Add it to .env.db.local (see the top of this script).')

let host = 'unknown host'
try { host = new URL(url).host } catch { /* ignore */ }

const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })

const { data: categories, error: catError } = await supabase.from('categories').select('id, name')
if (catError) fail(`Could not read categories: ${catError.message}`)
const categoryId = new Map(categories.map(c => [c.name.trim().toLowerCase(), c.id]))

const { data: existing, error: existingError } = await supabase
  .from('products')
  .select('slug')
  .in('slug', products.map(p => p.slug))
if (existingError) fail(`Could not read products: ${existingError.message}`)
const existingSlugs = new Set(existing.map(r => r.slug))

const missingCats = [...new Set(products.map(p => p.category).filter(c => !categoryId.has(c.trim().toLowerCase())))]
if (missingCats.length) fail(`These categories are not in the store yet. Add them in the admin panel first: ${missingCats.join(', ')}`)

const toAdd = products.filter(p => !existingSlugs.has(p.slug))
const toSkip = products.filter(p => existingSlugs.has(p.slug))

console.log(`Target: ${host}`)
console.log(`Will add ${toAdd.length} product(s) as hidden drafts:`)
for (const p of toAdd) {
  const opts = p.options.length ? `options: ${p.options.map(o => o.name).join(', ')}` : 'no options'
  const price = p.price == null ? 'price 0 for now' : `GH₵ ${p.price}`
  console.log(`  + ${p.name}  [${p.category}, ${p.photos.length} photo(s), ${opts}, ${price}]`)
}
for (const p of toSkip) console.log(`  = ${p.name}  (already in the store, skipped)`)

if (dryRun) {
  console.log('\nDry run: nothing was changed.')
  process.exit(0)
}
if (toAdd.length === 0) {
  console.log('Nothing to add.')
  process.exit(0)
}

const rl = createInterface({ input: process.stdin, output: process.stdout })
const answer = await rl.question('\nType "yes" to add them: ')
rl.close()
if (answer.trim().toLowerCase() !== 'yes') fail('Stopped. Nothing was changed.')

// ---------- 3. Add each product ----------

async function addProduct(p) {
  const uploaded = []
  let productId = null
  try {
    const images = []
    for (const file of p.photos) {
      const ext = extname(file).toLowerCase()
      const path = `products/${randomUUID()}${ext === '.jpeg' ? '.jpg' : ext}`
      const { error } = await supabase.storage
        .from(BUCKET)
        .upload(path, readFileSync(join(photosDir, file)), { contentType: TYPES[ext] })
      if (error) throw new Error(`upload of ${file} failed: ${error.message}`)
      uploaded.push(path)
      images.push(supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl)
    }

    const { data: row, error: productError } = await supabase
      .from('products')
      .insert({
        category_id: categoryId.get(p.category.trim().toLowerCase()),
        name: p.name,
        slug: p.slug,
        description: p.description,
        price_pesewas: p.pricePesewas,
        compare_at_price_pesewas: p.wasPesewas,
        fulfilment_type: p.fulfilmentType,
        lead_time_text: p.lead_time,
        images,
        is_active: false,
      })
      .select('id')
      .single()
    if (productError) throw new Error(`product insert failed: ${productError.message}`)
    productId = row.id

    const { error: privateError } = await supabase.from('product_private').insert({
      product_id: productId,
      supplier_cost_pesewas: p.costPesewas,
      supplier_name: p.supplier_name,
      supplier_url: p.supplier_link,
      internal_notes: p.notes,
    })
    if (privateError) throw new Error(`private info insert failed: ${privateError.message}`)

    // Products without options get one "Default" variant, like the admin form makes
    const variants = p.options.length
      ? p.options.map(o => ({ name: o.name, sku: o.sku || null, price_pesewas: o.pricePesewas, stock: o.in_stock, low: o.low_stock_at }))
      : [{ name: 'Default', sku: null, price_pesewas: null, stock: p.in_stock, low: p.low_stock_at }]
    for (const v of variants) {
      const { data: vrow, error: variantError } = await supabase
        .from('product_variants')
        .insert({ product_id: productId, name: v.name, sku: v.sku, price_pesewas: v.price_pesewas })
        .select('id')
        .single()
      if (variantError) throw new Error(`option "${v.name}" insert failed: ${variantError.message}`)
      const { error: stockError } = await supabase.from('inventory').insert({
        variant_id: vrow.id,
        on_hand: v.stock ?? 0,
        reorder_threshold: v.low ?? 0,
      })
      if (stockError) throw new Error(`stock for "${v.name}" failed: ${stockError.message}`)
    }
    return null
  } catch (e) {
    // Undo this product so a re-run starts clean (variants, stock and private info cascade)
    if (productId) await supabase.from('products').delete().eq('id', productId)
    if (uploaded.length) await supabase.storage.from(BUCKET).remove(uploaded)
    return e.message
  }
}

let added = 0
for (const p of toAdd) {
  const error = await addProduct(p)
  if (error) console.log(`  x ${p.name}: ${error} (rolled back)`)
  else {
    added++
    console.log(`  + ${p.name}`)
  }
}
console.log(`\nAdded ${added} of ${toAdd.length}. They are hidden: set prices in Admin > Products, then publish.`)
if (added < toAdd.length) process.exit(1)
