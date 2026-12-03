import { useEffect, useState } from 'react'
import Icon from './Icon'

// Round amber button that appears after scrolling down.
export default function ScrollToTopButton() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 400)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  if (!visible) return null

  return (
    <button
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label="Scroll to top"
      className="fixed right-4 z-20 grid h-14 w-14 place-items-center rounded-full bg-accent text-on-accent shadow-lg animate-fade-up"
      style={{ bottom: 'calc(6.5rem + env(safe-area-inset-bottom))' }}
    >
      <Icon name="arrowUp" className="h-6 w-6" />
    </button>
  )
}
