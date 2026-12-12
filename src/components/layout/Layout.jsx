import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import Icon from '../Icon'
import ScrollToTopButton from '../ScrollToTopButton'
import { useAuth } from '../../context/AuthContext'
import { useCart } from '../../context/CartContext'
import { useWishlist } from '../../context/WishlistContext'
import { getTheme, toggleTheme } from '../../lib/theme'

const TABS = [
  { to: '/', label: 'Home', icon: 'home', end: true },
  { to: '/shop', label: 'Shop', icon: 'store' },
  { to: '/wishlist', label: 'Wishlist', icon: 'heart' },
  { to: '/cart', label: 'Cart', icon: 'cart' },
  { to: '/account', label: 'Account', icon: 'user' },
]

export default function Layout() {
  const [theme, setTheme] = useState(getTheme)
  const { pathname } = useLocation()
  const { count } = useCart()
  // Only shows the link; the admin pages and the database still check the role
  const { isAdmin } = useAuth()
  const { error: wishlistError } = useWishlist()

  return (
    <div className="min-h-screen pb-32 md:pb-16">
      <header className="sticky top-0 z-10 border-b border-line bg-ink/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/" className="flex items-center gap-3" aria-label="Otaku Store home">
            <span
              className="grid h-10 w-10 place-items-center rounded-xl bg-accent font-jp text-xl text-on-accent shadow-[0_0_24px_-4px_var(--color-accent)]"
              aria-hidden="true"
            >
              オ
            </span>
            <span className="leading-none">
              <span className="block font-display text-base font-bold tracking-tight">OTAKU STORE</span>
              <span className="mt-1 block text-[10px] font-bold uppercase tracking-[0.35em] text-silver">
                Ghana
              </span>
            </span>
          </Link>

          {/* Desktop navigation; phones use the bottom bar instead */}
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {TABS.map(tab => (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                className={({ isActive }) =>
                  `relative flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                    isActive ? 'bg-raised text-fg' : 'text-silver hover:text-fg'
                  }`
                }
              >
                {tab.label}
                {tab.to === '/cart' && count > 0 && (
                  <span
                    key={count}
                    className="grid h-5 min-w-5 animate-pop place-items-center rounded-full bg-accent px-1 text-[11px] font-bold leading-none text-on-accent"
                  >
                    {count > 99 ? '99+' : count}
                    <span className="sr-only"> items</span>
                  </span>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-1">
            {isAdmin && (
              <Link
                to="/admin"
                className="flex min-h-11 items-center gap-1.5 rounded-full border border-line px-3 text-sm font-semibold text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <Icon name="shield" className="h-4 w-4" />
                Admin
              </Link>
            )}
            <Link
              to="/shop"
              aria-label="Search the shop"
              className="grid h-11 w-11 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <Icon name="search" />
            </Link>
            <button
              onClick={() => setTheme(toggleTheme())}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="grid h-11 w-11 place-items-center rounded-full text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        {wishlistError && (
          <p className="mb-3 rounded-xl border border-crimson bg-panel p-3 text-sm" role="alert">
            {wishlistError}
          </p>
        )}
        <div key={pathname} className="animate-fade-up">
          <Outlet />
        </div>
      </main>

      <footer className="mx-auto mt-6 flex max-w-6xl flex-wrap items-center justify-between gap-2 border-t border-line px-4 pt-5 text-xs text-silver">
        <span>© {new Date().getFullYear()} Otaku Store GH</span>
        <Link to="/privacy" className="underline hover:text-fg">
          Privacy policy
        </Link>
      </footer>

      <ScrollToTopButton />

      <nav
        aria-label="Main"
        className="fixed inset-x-3 z-10 mx-auto flex max-w-xl items-center justify-between rounded-full border border-line bg-panel/90 p-2 shadow-[0_10px_40px_-10px_rgb(0_0_0/0.6)] backdrop-blur-md md:hidden"
        style={{ bottom: 'calc(0.75rem + env(safe-area-inset-bottom))' }}
      >
        {TABS.map(tab => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            aria-label={tab.to === '/cart' && count > 0 ? `Cart, ${count} items` : tab.label}
            className={({ isActive }) =>
              isActive
                ? 'flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-on-accent transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'
                : 'grid h-11 w-11 place-items-center rounded-full text-silver transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'
            }
          >
            {({ isActive }) => (
              <>
                <span className="relative">
                  <Icon name={tab.icon} />
                  {tab.to === '/cart' && count > 0 && (
                    <span
                      key={count}
                      className="absolute -right-2.5 -top-2 grid h-5 min-w-5 animate-pop place-items-center rounded-full bg-glow px-1 text-[11px] font-bold leading-none text-ink"
                      aria-hidden="true"
                    >
                      {count > 99 ? '99+' : count}
                    </span>
                  )}
                </span>
                {isActive && tab.label}
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
