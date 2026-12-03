// Light/dark theme helper. The theme is stored on <html data-theme="...">
// and remembered in the browser. Default is dark.
const KEY = 'otaku-theme'

export function getTheme() {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
}

export function initTheme() {
  let saved = null
  try {
    saved = localStorage.getItem(KEY)
  } catch {
    /* storage can be unavailable; ignore */
  }
  document.documentElement.dataset.theme = saved === 'light' ? 'light' : 'dark'
}

export function toggleTheme() {
  const next = getTheme() === 'dark' ? 'light' : 'dark'
  document.documentElement.dataset.theme = next
  try {
    localStorage.setItem(KEY, next)
  } catch {
    /* ignore */
  }
  return next
}
