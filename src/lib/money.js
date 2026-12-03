// DISPLAY ONLY. Turns integer pesewas into text like "GH₵55.00".
// Never use this to calculate totals that are sent to the server.
const SYMBOLS = { GHS: 'GH₵' }

export function formatPrice(pesewas, currency = 'GHS') {
  const symbol = SYMBOLS[currency] ?? `${currency} `
  return `${symbol}${(pesewas / 100).toFixed(2)}`
}
