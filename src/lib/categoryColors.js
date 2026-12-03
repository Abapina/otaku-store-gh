// One accent color per category, keyed by category slug.
export const CATEGORY_COLORS = {
  clothes: '#ff4d6d',
  bracelets: '#ffb703',
  necklaces: '#4cc9f0',
  bands: '#80ed99',
  'phone-cases': '#b388ff',
  accessories: '#ff8c42',
}

export const DEFAULT_CATEGORY_COLOR = '#c0c4cc'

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
