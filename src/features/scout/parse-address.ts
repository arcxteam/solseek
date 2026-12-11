const BASE58 = /[1-9A-HJ-NP-Za-km-z]{32,44}/g

/**
 * Pulls the most likely Solana address out of whatever the user scanned, pasted or shared:
 *  - solana:<recipient>?spl-token=<mint>   (Solana Pay; prefer the token mint)
 *  - https://pump.fun/coin/<mint>, solscan.io/token/<mint>, birdeye.so/token/<mint>
 *  - https://jup.ag/swap/SOL-<mint>, dexscreener.com/solana/<pair>, geckoterminal.com/solana/pools/<pool>
 *  - a raw address anywhere in a Telegram/X message
 * Pool addresses are fine: the proxy resolves a pool to its base token.
 */
export function extractAddress(input: string): string | null {
  const text = input.trim()
  if (!text) return null

  if (text.toLowerCase().startsWith('solana:')) {
    const q = text.split('?')[1] ?? ''
    const mint = new URLSearchParams(q).get('spl-token')
    if (mint && isAddress(mint)) return mint
  }

  try {
    const url = new URL(text)
    const parts = url.pathname.split(/[/-]/).filter(Boolean).reverse()
    for (const p of parts) if (isAddress(p)) return p
    for (const v of url.searchParams.values()) if (isAddress(v)) return v
  } catch {
    // not a URL
  }

  const matches = text.match(BASE58) ?? []
  return matches.find(isAddress) ?? null
}

export function isAddress(s: string) {
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s)
}
