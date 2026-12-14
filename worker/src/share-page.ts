import { CG_LOGO, CG_LOGO_RATIO, GT_LOGO, GT_LOGO_RATIO } from './brand-logos'
import { getReport } from './coingecko'
import type { Env } from './env'
import type { Report, RiskLevel, Severity } from './types'

const PKG = 'fun.solseek.app'
const RELEASES = 'https://github.com/arcxteam/solseek/releases/latest'
const CG_URL = 'https://www.coingecko.com/?utm_source=solseek&utm_medium=referral'
const GT_URL = 'https://www.geckoterminal.com/?utm_source=solseek&utm_medium=referral'

// Same palette, labels and advice as the app (src/features/scout/theme.ts LEVEL / SEV).
const LEVEL: Record<RiskLevel, { label: string; color: string; emoji: string; advice: string }> = {
  low: { label: 'Low risk', color: '#9BFF3A', emoji: '🟢', advice: 'No major red flags found. Still size your trade sensibly.' },
  caution: { label: 'Caution', color: '#FF9F1C', emoji: '🟡', advice: 'Some warning signs. Trade small and set an alert.' },
  high: { label: 'High risk', color: '#FF6A1F', emoji: '🟠', advice: 'Several red flags. Only money you can lose.' },
  avoid: { label: 'Avoid', color: '#FF3D3D', emoji: '🔴', advice: 'Serious red flags. Most people should not buy this.' },
}
const SEV: Record<Severity, { color: string; glyph: string }> = {
  critical: { color: '#FF3D3D', glyph: '✕' },
  high: { color: '#FF6A1F', glyph: '!' },
  medium: { color: '#FF9F1C', glyph: '!' },
  low: { color: '#9A8DB5', glyph: '•' },
  info: { color: '#A78BFA', glyph: 'i' },
  good: { color: '#9BFF3A', glyph: '✓' },
}

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string)

/** Same formatting as the app's fmtUsd (tiny meme prices keep 4 significant digits). */
function usd(n: number | null | undefined) {
  if (n == null || !Number.isFinite(n)) return '—'
  const a = Math.abs(n)
  if (a >= 1e9) return `$${(n / 1e9).toFixed(2)}B`
  if (a >= 1e6) return `$${(n / 1e6).toFixed(2)}M`
  if (a >= 1e3) return `$${(n / 1e3).toFixed(1)}K`
  if (a >= 1) return `$${n.toFixed(2)}`
  if (a === 0) return '\$0'
  const digits = Math.max(2, -Math.floor(Math.log10(a)) + 3)
  return `$${n.toFixed(Math.min(digits, 12))}`
}
const pct = (n: number | null | undefined) => (n == null || !Number.isFinite(n) ? '—' : `${n >= 0 ? '+' : ''}${n.toFixed(2)}%`)
const short = (a: string) => (a.length > 10 ? `${a.slice(0, 4)}…${a.slice(-4)}` : a)

/** Half-ring gauge, same geometry and colors as the app's RiskGauge (230px, 18px stroke, green → amber → red). */
function gauge(score: number) {
  const size = 230
  const stroke = 18
  const r = (size - stroke) / 2
  const cy = size / 2
  const arc = `M ${stroke / 2} ${cy} A ${r} ${r} 0 0 1 ${size - stroke / 2} ${cy}`
  const len = Math.PI * r
  const off = len * (1 - Math.max(0, Math.min(100, score)) / 100)
  return `<svg width="${size}" height="${cy + stroke}" viewBox="0 0 ${size} ${cy + stroke}" aria-hidden="true">
<defs><linearGradient id="risk" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9BFF3A"/><stop offset="0.5" stop-color="#FF9F1C"/><stop offset="1" stop-color="#FF3D3D"/></linearGradient></defs>
<path d="${arc}" stroke="#33204F" stroke-width="${stroke}" fill="none" stroke-linecap="round"/>
<path d="${arc}" stroke="url(#risk)" stroke-width="${stroke}" fill="none" stroke-linecap="round" stroke-dasharray="${len.toFixed(1)} ${len.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/>
</svg>`
}

/** The verdict page HTML: the same card the app shares as an image, plus Open / Get buttons. Pure, so it is easy to test. */
export function renderVerdictPage(r: Report, mint: string) {
  const lvl = LEVEL[r.risk.level] ?? LEVEL.caution
  const top = r.risk.reasons.filter((x) => x.severity !== 'info').slice(0, 3) // same 3 lines as the app card
  const flags = r.risk.reasons.filter((x) => x.severity !== 'info' && x.severity !== 'good').slice(0, 3)
  const up = (r.change24hPct ?? 0) >= 0
  const title = `${r.symbol}: ${r.risk.score}/100 ${lvl.label} · SolSeek`
  const desc = `${flags.map((f) => f.title).join(' · ') || 'No major red flags found.'} Check any Solana token before you ape.`
  const intent = `intent://token/${mint}#Intent;scheme=solseek;package=${PKG};S.browser_fallback_url=${encodeURIComponent(RELEASES)};end`
  const logo = (src: string, ratio: number, h: number, alt: string, href: string) =>
    `<a href="${href}" rel="noopener"><img src="${src}" alt="${alt}" height="${h}" width="${Math.round(ratio * h)}"></a>`

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
${r.imageUrl ? `<meta property="og:image" content="${esc(r.imageUrl)}">` : ''}<meta name="twitter:card" content="summary">
<meta name="theme-color" content="#0A0614">
<style>
*{box-sizing:border-box}body{margin:0;background:#0A0614;color:#F4F0FF;font-family:Roboto,system-ui,-apple-system,"Segoe UI",sans-serif;display:flex;justify-content:center;padding:20px 14px 32px}
.wrap{max-width:420px;width:100%;display:flex;flex-direction:column;gap:12px}
.card{position:relative;border-radius:24px;padding:18px;overflow:hidden;background:linear-gradient(180deg,${lvl.color}33 0%,#0C1117 100%),#140C24;border:1px solid #33204F;display:flex;flex-direction:column;gap:10px}
.head{display:flex;align-items:center;gap:12px}.head img.t{width:48px;height:48px;border-radius:50%;background:#1E1236;flex:none}
.sym{font-size:22px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.nm{color:#9A8DB5;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.px{margin-left:auto;text-align:right;flex:none}.px b{display:block;font-size:18px;font-weight:900}.px span{font-size:12px;font-weight:800}
.g{position:relative;width:230px;height:149px;margin:6px auto 0}.g svg{position:absolute;top:0;left:0}
.gc{position:absolute;left:0;right:0;bottom:0;text-align:center}.sc{font-size:44px;font-weight:900;letter-spacing:-1px;line-height:1}.sc small{font-size:16px;color:#9A8DB5;font-weight:700;letter-spacing:0}
.lv{font-size:16px;font-weight:900;letter-spacing:1.5px;text-transform:uppercase;margin-top:2px}
.adv{text-align:center;font-size:14px;padding:0 12px;margin-top:2px}
.rs{display:flex;flex-direction:column;gap:8px}.r{display:flex;align-items:center;gap:10px;background:#00000040;border-radius:12px;padding:10px;font-weight:700;font-size:14px}
.ic{width:18px;height:18px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:900;color:#0A0614}
.foot{display:flex;justify-content:space-between;align-items:center;margin-top:4px;gap:8px}.brand{color:#B8FF2C;font-weight:900;font-size:14px}
.attr{display:flex;flex-direction:column;align-items:flex-end;gap:4px}.attr div{display:flex;align-items:center;gap:5px;color:#9A8DB5;font-size:9.5px}.attr img{display:block}
a.b{display:block;text-align:center;text-decoration:none;font-weight:900;border-radius:16px;padding:14px;font-size:16px}
.lime{background:linear-gradient(135deg,#D4FF5C,#9BFF3A);color:#0A0F02}.ghost{border:1.5px solid #33204F;color:#F4F0FF;background:#140C24}
.fine{color:#9A8DB5;font-size:12px;text-align:center;line-height:1.45}.fine a{color:#A78BFA}
</style></head><body><div class="wrap">
<div class="card">
<div class="head">${r.imageUrl ? `<img class="t" src="${esc(r.imageUrl)}" alt="">` : '<div class="t" style="width:48px;height:48px;border-radius:50%;background:#1E1236"></div>'}
<div style="min-width:0"><div class="sym">${esc(r.symbol)}</div><div class="nm">${esc(r.name)} · ${esc(short(mint))}</div></div>
<div class="px"><b>${usd(r.priceUsd)}</b><span style="color:${up ? '#9BFF3A' : '#FF3D3D'}">${pct(r.change24hPct)} 24h</span></div></div>
<div class="g">${gauge(r.risk.score)}<div class="gc"><div class="sc">${r.risk.score}<small>/100</small></div><div class="lv" style="color:${lvl.color}">${esc(lvl.label)}</div></div></div>
<div class="adv">${esc(lvl.advice)}</div>
<div class="rs">${top.map((x) => `<div class="r"><span class="ic" style="background:${SEV[x.severity].color}">${SEV[x.severity].glyph}</span>${esc(x.title)}</div>`).join('') || '<div class="r"><span class="ic" style="background:#9BFF3A">✓</span>No major red flags found</div>'}</div>
<div class="foot"><span class="brand">SolSeek</span><div class="attr">
<div>On-chain data powered by ${logo(GT_LOGO, GT_LOGO_RATIO, 14, 'GeckoTerminal', GT_URL)}</div>
<div>Data powered by ${logo(CG_LOGO, CG_LOGO_RATIO, 15, 'CoinGecko', CG_URL)}</div></div></div>
</div>
<a class="b lime" href="${esc(intent)}">Open in SolSeek</a>
<a class="b ghost" href="${RELEASES}">Get SolSeek for Android (APK)</a>
<div class="fine"><b style="color:#B8FF2C">SolSeek</b> · the verdict before you ape. Live verdict for <code>${esc(short(mint))}</code>, updated ${esc(new Date(r.updatedAt).toUTCString())}. The score changes with on-chain data, so it can differ from a card shared earlier.</div>
</div></body></html>`
}

/**
 * Landing page behind every shared verdict link: https://<proxy>/t/<mint>
 * Renders the same verdict card as the app (gauge, 3 reasons, official CoinGecko + GeckoTerminal logos),
 * then "Open in SolSeek" (Android intent link, falls back to the APK) and "Get SolSeek".
 * Open Graph tags give Telegram / X a rich preview.
 */
export async function sharePage(env: Env, mint: string): Promise<Response> {
  const r = await getReport(env, mint, false)
  return new Response(renderVerdictPage(r, mint), { headers: { 'content-type': 'text/html; charset=utf-8' } })
}