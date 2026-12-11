export function fmtUsd(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return '—'
  const a = Math.abs(n)
  if (a >= 1e9) return `$${(n / 1e9).toFixed(2)}B`
  if (a >= 1e6) return `$${(n / 1e6).toFixed(2)}M`
  if (a >= 1e3) return `$${(n / 1e3).toFixed(1)}K`
  if (a >= 1) return `$${n.toFixed(2)}`
  if (a === 0) return '$0'
  // Tiny meme prices: keep 4 significant digits, e.g. $0.00001234
  const digits = Math.max(2, -Math.floor(Math.log10(a)) + 3)
  return `$${n.toFixed(Math.min(digits, 12))}`
}

export function fmtPct(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return '—'
  return `${n >= 0 ? '+' : ''}${n.toFixed(2)}%`
}

export function shortAddr(a: string) {
  return a.length > 10 ? `${a.slice(0, 4)}…${a.slice(-4)}` : a
}

export function ageLabel(iso: string | null) {
  if (!iso) return '—'
  const h = (Date.now() - Date.parse(iso)) / 3_600_000
  if (h < 1) return `${Math.round(h * 60)}m`
  if (h < 48) return `${h.toFixed(0)}h`
  return `${(h / 24).toFixed(0)}d`
}

/** bigint * pct / 100 without floating point. */
export function pctOf(raw: bigint, pct: number) {
  return (raw * BigInt(Math.round(pct * 100))) / 10_000n
}

export function toRaw(ui: string, decimals: number): bigint {
  const [whole, frac = ''] = ui.replace(',', '.').split('.')
  const f = (frac + '0'.repeat(decimals)).slice(0, decimals)
  return BigInt(whole || '0') * 10n ** BigInt(decimals) + BigInt(f || '0')
}

export function fromRaw(raw: string | bigint, decimals: number, max = 4) {
  const n = Number(BigInt(raw)) / 10 ** decimals
  return n.toLocaleString('en-US', { maximumFractionDigits: max })
}
