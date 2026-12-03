import { useEffect, useState } from 'react'
import { formatPrice } from '../../lib/money'
import { cedisToPesewas, getVariants, pesewasToCedis, saveVariant } from '../../lib/adminProducts'

const inputClass =
  'w-full rounded-lg border border-line bg-ink px-3 py-2 text-sm outline-none focus:border-accent'

// Options (sizes, colours...) for one product, each with its own price and stock.
// Options are hidden, never deleted: past orders and shoppers' carts point at them.
export default function AdminVariants({ productId, productPrice, currency, isPreOrder }) {
  const [variants, setVariants] = useState(null)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    getVariants(productId)
      .then(v => {
        if (cancelled) return
        setError('')
        setVariants(v)
      })
      .catch(() => {
        if (!cancelled) setError('Could not load options.')
      })
    return () => {
      cancelled = true
    }
  }, [productId, reloadKey])

  const reload = () => setReloadKey(k => k + 1)
  const activeCount = variants?.filter(v => v.is_active).length ?? 0

  return (
    <section className="mt-10 border-t border-line pt-8">
      <h2 className="font-display text-2xl font-bold">Options and stock</h2>
      <p className="mt-1 text-sm text-silver">
        Add an option for each size or style. With one option, shoppers add straight to cart;
        with more, they choose first. Each option saves on its own.
      </p>

      {error && <p className="mt-4 text-sm text-red-400">{error}</p>}
      {!variants && !error && <p className="mt-4 text-silver">Loading...</p>}
      {variants?.some(v => v.is_active && v.name === 'Default') && activeCount > 1 && (
        <p className="mt-4 rounded-xl border border-line p-3 text-sm text-silver">
          Tip: shoppers will see an option called “Default”. Rename it to your first size, or hide it.
        </p>
      )}
      {variants && activeCount === 0 && (
        <p className="mt-4 rounded-xl border border-crimson p-3 text-sm">
          No visible options, so this product cannot be bought. Add or show one below.
        </p>
      )}

      <ul className="mt-4 space-y-3">
        {variants?.map(v => (
          <VariantRow
            key={`${v.id}-${reloadKey}`}
            variant={v}
            productId={productId}
            productPrice={productPrice}
            currency={currency}
            isPreOrder={isPreOrder}
            onSaved={reload}
          />
        ))}
      </ul>

      {variants && (
        <AddVariant
          key={`add-${reloadKey}`}
          productId={productId}
          isPreOrder={isPreOrder}
          onSaved={reload}
        />
      )}
    </section>
  )
}

// Turns the text inputs into values to save, or returns { error }
function readDraft(draft) {
  const name = draft.name.trim()
  const price = draft.price.trim() === '' ? null : cedisToPesewas(draft.price)
  const onHand = Number(draft.onHand)
  const reorderThreshold = Number(draft.reorderThreshold)
  if (!name) return { error: 'Give the option a name, like "M" or "Black".' }
  if (draft.price.trim() !== '' && price === null) {
    return { error: 'Enter a valid price, like 95 or 95.50, or leave it empty.' }
  }
  if (!Number.isInteger(onHand) || onHand < 0 || !Number.isInteger(reorderThreshold) || reorderThreshold < 0) {
    return { error: 'Stock numbers must be whole numbers, 0 or more.' }
  }
  return {
    fields: { name, sku: draft.sku.trim() || null, price_pesewas: price, is_active: draft.isActive },
    stock: { onHand, reorderThreshold },
  }
}

function VariantRow({ variant, productId, productPrice, currency, isPreOrder, onSaved }) {
  const initial = {
    name: variant.name,
    sku: variant.sku ?? '',
    price: pesewasToCedis(variant.price_pesewas),
    onHand: String(variant.on_hand),
    reorderThreshold: String(variant.reorder_threshold),
    isActive: variant.is_active,
  }
  const [draft, setDraft] = useState(initial)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const dirty = Object.keys(initial).some(k => initial[k] !== draft[k])
  const update = (field, value) => setDraft(d => ({ ...d, [field]: value }))

  async function save(next = draft) {
    setError('')
    const result = readDraft(next)
    if (result.error) return setError(result.error)
    setSaving(true)
    try {
      await saveVariant({ id: variant.id, productId, fields: result.fields, stock: result.stock })
      onSaved()
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <li className={`rounded-2xl border border-line bg-panel p-4 ${draft.isActive ? '' : 'opacity-60'}`}>
      <div className="grid gap-3 sm:grid-cols-3">
        <Small label="Option name">
          <input className={inputClass} value={draft.name} onChange={e => update('name', e.target.value)} />
        </Small>
        <Small label="SKU (optional)">
          <input className={inputClass} value={draft.sku} onChange={e => update('sku', e.target.value)} />
        </Small>
        <Small label="Price (GH₵)" hint={`Empty = product price (${formatPrice(productPrice, currency)})`}>
          <input
            className={inputClass}
            inputMode="decimal"
            value={draft.price}
            onChange={e => update('price', e.target.value)}
          />
        </Small>
        {!isPreOrder && (
          <>
            <Small label="In stock" hint={variant.reserved > 0 ? `${variant.reserved} reserved by open orders` : ''}>
              <input
                className={inputClass}
                type="number"
                min={variant.reserved}
                step="1"
                value={draft.onHand}
                onChange={e => update('onHand', e.target.value)}
              />
            </Small>
            <Small label="Low stock alert at">
              <input
                className={inputClass}
                type="number"
                min="0"
                step="1"
                value={draft.reorderThreshold}
                onChange={e => update('reorderThreshold', e.target.value)}
              />
            </Small>
          </>
        )}
      </div>

      {error && <p className="mt-3 text-sm text-red-400">{error}</p>}

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => save()}
          disabled={!dirty || saving}
          className="rounded-xl bg-accent px-4 py-2 text-sm font-bold text-on-accent disabled:opacity-40"
        >
          {saving ? 'Saving...' : 'Save'}
        </button>
        <button
          type="button"
          onClick={() => {
            // Hiding or showing saves straight away, keeping any other edits
            const next = { ...draft, isActive: !draft.isActive }
            setDraft(next)
            save(next)
          }}
          disabled={saving}
          className="rounded-xl border border-line px-4 py-2 text-sm font-semibold disabled:opacity-40"
        >
          {draft.isActive ? 'Hide' : 'Show'}
        </button>
        {dirty && !saving && (
          <button
            type="button"
            onClick={() => {
              setDraft(initial)
              setError('')
            }}
            className="px-2 text-sm text-silver underline"
          >
            Undo changes
          </button>
        )}
        {!draft.isActive && <span className="self-center text-xs text-silver">Hidden from shoppers</span>}
      </div>
    </li>
  )
}

function AddVariant({ productId, isPreOrder, onSaved }) {
  const empty = { name: '', sku: '', price: '', onHand: '0', reorderThreshold: '0', isActive: true }
  const [draft, setDraft] = useState(empty)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const update = (field, value) => setDraft(d => ({ ...d, [field]: value }))

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    const result = readDraft(draft)
    if (result.error) return setError(result.error)
    setSaving(true)
    try {
      await saveVariant({ productId, fields: result.fields, stock: result.stock })
      onSaved()
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 rounded-2xl border border-dashed border-line p-4">
      <p className="font-semibold">Add an option</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <Small label="Option name">
          <input
            className={inputClass}
            placeholder="e.g. L"
            value={draft.name}
            onChange={e => update('name', e.target.value)}
          />
        </Small>
        <Small label="Price (GH₵, optional)">
          <input
            className={inputClass}
            inputMode="decimal"
            value={draft.price}
            onChange={e => update('price', e.target.value)}
          />
        </Small>
        {!isPreOrder && (
          <Small label="In stock">
            <input
              className={inputClass}
              type="number"
              min="0"
              step="1"
              value={draft.onHand}
              onChange={e => update('onHand', e.target.value)}
            />
          </Small>
        )}
      </div>
      {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
      <button
        disabled={saving}
        className="mt-3 rounded-xl border border-accent px-4 py-2 text-sm font-bold text-accent disabled:opacity-40"
      >
        {saving ? 'Adding...' : 'Add option'}
      </button>
    </form>
  )
}

function Small({ label, hint, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-silver">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-silver">{hint}</span>}
    </label>
  )
}
