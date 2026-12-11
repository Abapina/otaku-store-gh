// One accent color per category, keyed by category slug.
export const CATEGORY_COLORS = {
// Kept to reds and greys to match the red and black theme.
  clothes: '#e1192e',
  bracelets: '#ff6b6b',
  necklaces: '#a1a1aa',
  bands: '#ff8f8f',
  'phone-cases': '#d4d4d8',
  accessories: '#ff6b6b',
}

export const DEFAULT_CATEGORY_COLOR = '#a1a1aa'

export function categoryColor(slug) {
  return CATEGORY_COLORS[slug] ?? DEFAULT_CATEGORY_COLOR
}

// Placeholder emoji per category, shown until a product has photos.
export const CATEGORY_EMOJI = {
  clothes: '👕',
  bracelets: '📿',
  necklaces: '🌙',
  bands: '🥷',
  'phone-cases': '📱',
  accessories: '🗡️',
}

export const DEFAULT_CATEGORY_EMOJI = '🎌'

export function categoryEmoji(slug) {
  return CATEGORY_EMOJI[slug] ?? DEFAULT_CATEGORY_EMOJI
}
