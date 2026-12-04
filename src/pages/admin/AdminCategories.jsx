import { useEffect, useState } from 'react'
import { slugify } from '../../lib/adminProducts'
import {
  createCategory,
  getCategoriesForAdmin,
  saveCategoryOrder,
  updateCategory,
} from '../../lib/adminCategories'

const inputClass =
  'w-full rounded-lg border border-line bg-ink px-3 py-2 text-sm outline-none focus:border-accent'

// Categories are hidden, not deleted, so products never lose their category by accident.
export default function AdminCategories() {
  const [categories, setCategories] = useState(null)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [moving, setMoving] = useState(false)

  useEffect(() => {
    let cancelled = false
    getCategoriesForAdmin()
      .then(c => {
        if (cancelled) return
        setError('')
        setCategories(c)
      })
      .catch(() => {
        if (!cancelled) setError('Could not load categories.')
      })
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  const reload = () => setReloadKey(k => k + 1)

  async function move(index, direction) {
    const ids = categories.map(c => c.id)
    const target = index + direction
    ;[ids[index], ids[target]] = [ids[target], ids[index]]
    setMoving(true)
    setError('')
    try {
      await saveCategoryOrder(ids)
    } catch (err) {
      setError(err.message)
    }
    setMoving(false)
    reload()
  }

  return (
    <section className="max-w-3xl">
      <h1 className="font-display text-3xl font-bold">Categories</h1>
      <p className="text-sm text-silver">
        The shop shows visible categories in this order. A hidden category leaves the shop's category
        list, but its published products still show under "All". To hide a product, unpublish it.
      </p>

      {error && <p className="mt-4 text-sm text-red-400">{error}</p>}
      {!categories && !error && <p className="mt-4 text-silver">Loading...</p>}

      <ul className="mt-6 space-y-3">
        {categories?.map((c, i) => (
          <CategoryRow
            key={`${c.id}-${reloadKey}`}
            category={c}
            onSaved={reload}
            canMoveUp={i > 0 && !moving}
            canMoveDown={i < categories.length - 1 && !moving}
            onMoveUp={() => move(i, -1)}
            onMoveDown={() => move(i, 1)}
          />
        ))}
      </ul>

      {categories && (
        <AddCategory key={`add-${reloadKey}`} nextSortOrder={categories.length + 1} onSaved={reload} />
      )}
    </section>
  )
}

function CategoryRow({ category, onSaved, canMoveUp, canMoveDown, onMoveUp, onMoveDown }) {
  const initial = {
    name: category.name,
    slug: category.slug,
    description: category.description ?? '',
    isActive: category.is_active,
  }
  const [draft, setDraft] = useState(initial)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const dirty = Object.keys(initial).some(k => initial[k] !== draft[k])
  const update = (field, value) => setDraft(d => ({ ...d, [field]: value }))

  async function save(next = draft) {
    setError('')
    const name = next.name.trim()
    const slug = slugify(next.slug)
    if (!name) return setError('Enter a name.')
    if (!slug) return setError('Enter a slug (letters, numbers and dashes).')
    setSaving(true)
    try {
      await updateCategory(category.id, {
        name,
        slug,
        description: next.description.trim() || null,
        is_active: next.isActive,
      })
      onSaved()
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <li className={`rounded-2xl border border-line bg-panel p-4 ${draft.isActive ? '' : 'opacity-60'}`}>
      <div className="flex gap-3">
        <div className="flex flex-col gap-1">
          <button
            type="button"
            onClick={onMoveUp}
            disabled={!canMoveUp}
            aria-label={`Move ${category.name} up`}
            className="grid h-9 w-9 place-items-center rounded-lg border border-line disabled:opacity-30"
          >
            ↑
          </button>
          <button
            type="button"
            onClick={onMoveDown}
            disabled={!canMoveDown}
            aria-label={`Move ${category.name} down`}
            className="grid h-9 w-9 place-items-center rounded-lg border border-line disabled:opacity-30"
          >
            ↓
          </button>
        </div>

        <div className="grid flex-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-silver">Name</span>
            <input className={inputClass} value={draft.name} onChange={e => update('name', e.target.value)} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-silver">Slug</span>
            <input className={inputClass} value={draft.slug} onChange={e => update('slug', e.target.value)} />
            {slugify(draft.slug) !== category.slug && (
              <span className="mt-1 block text-xs text-accent">
                Changing the slug changes the shop link and the category's colour.
              </span>
            )}
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-xs font-semibold text-silver">Description (optional)</span>
            <input
              className={inputClass}
              value={draft.description}
              onChange={e => update('description', e.target.value)}
            />
          </label>
        </div>
      </div>

      {error && <p className="mt-3 text-sm text-red-400">{error}</p>}

      <div className="mt-3 flex flex-wrap items-center gap-2">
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
            const next = { ...draft, isActive: !draft.isActive }
            setDraft(next)
            save(next)
          }}
          disabled={saving}
          className="rounded-xl border border-line px-4 py-2 text-sm font-semibold disabled:opacity-40"
        >
          {draft.isActive ? 'Hide' : 'Show'}
        </button>
        <span className="text-xs text-silver">
          {category.productCount} {category.productCount === 1 ? 'product' : 'products'}
          {!draft.isActive && ' · hidden from shoppers'}
        </span>
      </div>
    </li>
  )
}

function AddCategory({ nextSortOrder, onSaved }) {
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    const clean = name.trim()
    if (!clean || !slugify(clean)) return setError('Enter a name.')
    setSaving(true)
    try {
      await createCategory({ name: clean, slug: slugify(clean), sort_order: nextSortOrder })
      onSaved()
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 rounded-2xl border border-dashed border-line p-4">
      <label className="block">
        <span className="mb-1 block font-semibold">Add a category</span>
        <div className="flex gap-2">
          <input
            className={inputClass}
            placeholder="e.g. Bracelets"
            value={name}
            onChange={e => setName(e.target.value)}
          />
          <button
            disabled={saving}
            className="shrink-0 rounded-xl border border-accent px-4 py-2 text-sm font-bold text-accent disabled:opacity-40"
          >
            {saving ? 'Adding...' : 'Add'}
          </button>
        </div>
      </label>
      {name.trim() && (
        <p className="mt-1 text-xs text-silver">Shop link: /shop?category={slugify(name)}</p>
      )}
      {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
    </form>
  )
}
