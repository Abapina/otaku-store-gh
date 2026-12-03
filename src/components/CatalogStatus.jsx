// Shared loading and error states for pages that show products.

export function ProductGridSkeleton({ count = 4 }) {
  return (
    <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="animate-pulse overflow-hidden rounded-3xl border border-line bg-panel">
          <div className="aspect-square bg-fg/5" />
          <div className="space-y-2 p-3">
            <div className="h-3 w-1/3 rounded bg-fg/10" />
            <div className="h-4 w-3/4 rounded bg-fg/10" />
            <div className="h-4 w-1/4 rounded bg-fg/10" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function CatalogError({ error, onRetry }) {
  return (
    <div className="mt-6 rounded-3xl border border-crimson bg-panel p-5" role="alert">
      <p className="font-semibold">Could not load products.</p>
      <p className="mt-1 text-sm text-silver">{error?.message ?? 'Please check your connection.'}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 min-h-11 rounded-full bg-accent px-5 py-2 text-sm font-semibold text-on-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        Try again
      </button>
    </div>
  )
}
