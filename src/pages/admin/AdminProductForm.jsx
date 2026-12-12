import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import {
  cedisToPesewas,
  getAllCategories,
  getProductForEdit,
  pesewasToCedis,
  saveProduct,
  slugify,
  uploadProductImage,
} from '../../lib/adminProducts'
import AdminVariants from './AdminVariants'

const inputClass =
  'w-full rounded-xl border border-line bg-panel px-4 py-3 outline-none focus:border-accent'

const EMPTY = {
  name: '',
  slug: '',
  description: '',
  categoryId: '',
  price: '',
  compareAtPrice: '',
  fulfilmentType: 'ready_stock',
  leadTimeText: '',
  images: [],
  isActive: false,
  onHand: '0',
  reorderThreshold: '0',
}

// Used for both /admin/products/new and /admin/products/:id/edit.
// The key makes React start fresh when moving between the two.
export default function AdminProductForm() {
  const { id } = useParams()
  return <ProductForm key={id ?? 'new'} id={id} />
}

function ProductForm({ id }) {
  const navigate = useNavigate()
  const isEdit = Boolean(id)

  const [form, setForm] = useState(EMPTY)
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [slugTouched, setSlugTouched] = useState(isEdit)
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const [cats, product] = await Promise.all([
          getAllCategories(),
          isEdit ? getProductForEdit(id) : null,
        ])
        if (cancelled) return
        setCategories(cats)
        if (isEdit) {
          if (!product) {
            setNotFound(true)
          } else {
            const variants = [...(product.product_variants ?? [])].sort(
              (a, b) => new Date(a.created_at) - new Date(b.created_at)
            )
            const first = variants[0]
            const inv = Array.isArray(first?.inventory) ? first.inventory[0] : first?.inventory
            setForm({
              name: product.name,
              slug: product.slug,
              description: product.description ?? '',
              categoryId: product.category_id ?? '',
              price: pesewasToCedis(product.price_pesewas),
              compareAtPrice: pesewasToCedis(product.compare_at_price_pesewas),
              fulfilmentType: product.fulfilment_type,
              leadTimeText: product.lead_time_text ?? '',
              images: product.images ?? [],
              isActive: product.is_active,
              onHand: String(inv?.on_hand ?? 0),
              reorderThreshold: String(inv?.reorder_threshold ?? 0),
            })
          }
        }
      } catch {
        if (!cancelled) setError('Could not load the form. Check your connection and try again.')
      }
      if (!cancelled) setLoading(false)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [id, isEdit])

  function update(field, value) {
    setForm(f => {
      const next = { ...f, [field]: value }
      // New products: keep the slug in step with the name until the admin edits it
      if (field === 'name' && !slugTouched) next.slug = slugify(value)
      return next
    })
  }

  async function handleImages(e) {
    const files = [...e.target.files]
    e.target.value = '' // lets the same file be picked again later
    if (files.length === 0) return
    setError('')
    setUploading(true)
    try {
      for (const file of files) {
        const url = await uploadProductImage(file)
        setForm(f => ({ ...f, images: [...f.images, url] }))
      }
    } catch (err) {
      setError(err.message)
    }
    setUploading(false)
  }

  function removeImage(url) {
    setForm(f => ({ ...f, images: f.images.filter(i => i !== url) }))
  }

  function moveImageFirst(url) {
    setForm(f => ({ ...f, images: [url, ...f.images.filter(i => i !== url)] }))
  }

  // Checks the form and returns the values to save, or an error message
  function validate() {
    const name = form.name.trim()
    const slug = slugify(form.slug)
    const price = cedisToPesewas(form.price)
    const compareAt = form.compareAtPrice.trim() === '' ? null : cedisToPesewas(form.compareAtPrice)
    const onHand = Number(form.onHand)
    const reorderThreshold = Number(form.reorderThreshold)

    if (!name) return { error: 'Enter a product name.' }
    if (!slug) return { error: 'Enter a slug (letters, numbers and dashes).' }
    if (price === null) return { error: 'Enter a valid price, like 55 or 55.50.' }
    if (form.compareAtPrice.trim() !== '' && compareAt === null) {
      return { error: 'Enter a valid "was" price, or leave it empty.' }
    }
    if (compareAt !== null && compareAt <= price) {
      return { error: 'The "was" price must be higher than the price.' }
    }
    if (!Number.isInteger(onHand) || onHand < 0 || !Number.isInteger(reorderThreshold) || reorderThreshold < 0) {
      return { error: 'Stock numbers must be whole numbers, 0 or more.' }
    }

    return {
      fields: {
        name,
        slug,
        description: form.description.trim() || null,
        category_id: form.categoryId || null,
        price_pesewas: price,
        compare_at_price_pesewas: compareAt,
        fulfilment_type: form.fulfilmentType,
        lead_time_text:
          form.fulfilmentType === 'pre_order' ? form.leadTimeText.trim() || null : null,
        images: form.images,
        is_active: form.isActive,
      },
      // New products get a first option with this stock. When editing,
      // stock is managed per option in the "Options and stock" panel.
      stock: isEdit ? null : { onHand, reorderThreshold },
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    const result = validate()
    if (result.error) {
      setError(result.error)
      return
    }
    setSaving(true)
    try {
      await saveProduct({ id, fields: result.fields, stock: result.stock })
      navigate('/admin/products')
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  if (loading) return <p className="text-silver">Loading...</p>
  if (notFound) {
    return (
      <section>
        <p className="text-silver">Product not found.</p>
        <Link to="/admin/products" className="mt-4 inline-block text-accent">Back to products</Link>
      </section>
    )
  }

  const isPre = form.fulfilmentType === 'pre_order'

  return (
    <section className="max-w-2xl">
      <Link to="/admin/products" className="text-sm text-silver underline">Back to products</Link>
      <h1 className="mt-2 font-display text-3xl font-bold">
        {isEdit ? 'Edit product' : 'Add product'}
      </h1>

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <Field label="Name">
          <input
            className={inputClass}
            value={form.name}
            onChange={e => update('name', e.target.value)}
            required
          />
        </Field>

        <Field label="Slug" hint={`Used in the link: /product/${slugify(form.slug) || '...'}`}>
          <input
            className={inputClass}
            value={form.slug}
            onChange={e => {
              setSlugTouched(true)
              update('slug', e.target.value)
            }}
            required
          />
        </Field>

        <Field label="Description">
          <textarea
            className={`${inputClass} min-h-28`}
            value={form.description}
            onChange={e => update('description', e.target.value)}
          />
        </Field>

        <Field label="Category">
          <select
            className={inputClass}
            value={form.categoryId}
            onChange={e => update('categoryId', e.target.value)}
          >
            <option value="">No category</option>
            {categories.map(c => (
              <option key={c.id} value={c.id}>
                {c.name}{c.is_active ? '' : ' (hidden)'}
              </option>
            ))}
          </select>
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Price (GH₵)">
            <input
              className={inputClass}
              inputMode="decimal"
              placeholder="55.00"
              value={form.price}
              onChange={e => update('price', e.target.value)}
              required
            />
          </Field>
          <Field label="Was price (GH₵)" hint="Optional. Shows the item as on sale.">
            <input
              className={inputClass}
              inputMode="decimal"
              placeholder="70.00"
              value={form.compareAtPrice}
              onChange={e => update('compareAtPrice', e.target.value)}
            />
          </Field>
        </div>

        <Field label="Fulfilment">
          <div className="flex gap-2">
            {[
              ['ready_stock', 'Ready stock'],
              ['pre_order', 'Pre-order'],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => update('fulfilmentType', value)}
                className={`rounded-full px-4 py-2 text-sm font-semibold ${
                  form.fulfilmentType === value
                    ? 'bg-accent text-on-accent'
                    : 'border border-line text-silver'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </Field>

        {isPre ? (
          <Field label="Lead time" hint='Shown to shoppers, e.g. "Arrives in 3-4 weeks".'>
            <input
              className={inputClass}
              value={form.leadTimeText}
              onChange={e => update('leadTimeText', e.target.value)}
            />
          </Field>
        ) : isEdit ? null : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="In stock">
              <input
                className={inputClass}
                type="number"
                min="0"
                step="1"
                value={form.onHand}
                onChange={e => update('onHand', e.target.value)}
              />
            </Field>
            <Field label="Low stock alert at" hint="Flag as low stock at or below this number.">
              <input
                className={inputClass}
                type="number"
                min="0"
                step="1"
                value={form.reorderThreshold}
                onChange={e => update('reorderThreshold', e.target.value)}
              />
            </Field>
          </div>
        )}

        <Field label="Photos" hint="The first photo is the main one. Max 5 MB each.">
          {form.images.length > 0 && (
            <ul className="mb-3 grid grid-cols-3 gap-3 sm:grid-cols-4">
              {form.images.map((url, i) => (
                <li key={url} className="overflow-hidden rounded-xl border border-line bg-panel">
                  <img src={url} alt="" className="aspect-square w-full object-cover" />
                  <div className="flex justify-between gap-1 p-1 text-xs">
                    {i === 0 ? (
                      <span className="px-1 text-accent">Main</span>
                    ) : (
                      <button type="button" onClick={() => moveImageFirst(url)} className="px-1 text-silver underline">
                        Make main
                      </button>
                    )}
                    <button type="button" onClick={() => removeImage(url)} className="px-1 text-crimson">
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            multiple
            onChange={handleImages}
            disabled={uploading}
            className="text-sm text-silver file:mr-3 file:rounded-xl file:border-0 file:bg-panel file:px-4 file:py-2 file:font-semibold file:text-fg"
          />
          {uploading && <p className="mt-2 text-sm text-silver">Uploading...</p>}
        </Field>

        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={form.isActive}
            onChange={e => update('isActive', e.target.checked)}
            className="h-5 w-5 accent-accent"
          />
          <span>Published (visible in the store)</span>
        </label>

        {error && <p className="text-sm text-red-400">{error}</p>}

        <button
          disabled={saving || uploading}
          className="w-full rounded-xl bg-accent py-3 font-bold text-on-accent disabled:opacity-50"
        >
          {saving ? 'Saving...' : isEdit ? 'Save changes' : 'Create product'}
        </button>
        {!isEdit && (
          <p className="text-center text-xs text-silver">
            After creating, open Edit to add sizes or other options.
          </p>
        )}
      </form>

      {isEdit && (
        <AdminVariants
          productId={id}
          productPrice={cedisToPesewas(form.price) ?? 0}
          currency="GHS"
          isPreOrder={isPre}
        />
      )}
    </section>
  )
}

function Field({ label, hint, children }) {
  return (
    <div>
      <p className="mb-1 text-sm font-semibold">{label}</p>
      {children}
      {hint && <p className="mt-1 text-xs text-silver">{hint}</p>}
    </div>
  )
}
