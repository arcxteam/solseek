import { getReport } from './coingecko'
import type { Env } from './env'

const PKG = 'fun.solseek.app'
const RELEASES = 'https://github.com/arcxteam/solseek/releases/latest'
const LEVEL: Record<string, { label: string; color: string; emoji: string }> = {
  low: { label: 'Low risk', color: '#9BFF3A', emoji: '🟢' },
  caution: { label: 'Caution', color: '#FF9F1C', emoji: '🟡' },
  high: { label: 'High risk', color: '#FF6A1F', emoji: '🟠' },
  avoid: { label: 'Avoid', color: '#FF3D3D', emoji: '🔴' },
}

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string)

function usd(n: number | null | undefined) {
  if (n == null || !Number.isFinite(n)) return '—'
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`
  if (n >= 1) return `$${n.toFixed(2)}`
  return `$${n.toPrecision(4)}`
}

/**
 * Landing page behind every shared verdict link: https://<proxy>/t/<mint>
 * Shows the live verdict, then "Open in SolSeek" (Android intent link; falls back to the APK download
 * when the app is not installed) and "Get SolSeek". Open Graph tags give Telegram / X a rich preview.
 */
export async function sharePage(env: Env, mint: string): Promise<Response> {
  const r = await getReport(env, mint, false)
  const lvl = LEVEL[r.risk.level] ?? LEVEL.caution
  const flags = r.risk.reasons.filter((x) => x.severity !== 'info' && x.severity !== 'good').slice(0, 3)
  const title = `${r.symbol}: ${r.risk.score}/100 ${lvl.label} · SolSeek`
  const desc = `${flags.map((f) => f.title).join(' · ') || 'No major red flags found.'} Check any Solana token before you ape.`
  const intent = `intent://token/${mint}#Intent;scheme=solseek;package=${PKG};S.browser_fallback_url=${encodeURIComponent(RELEASES)};end`

  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
${r.imageUrl ? `<meta property="og:image" content="${esc(r.imageUrl)}">` : ''}<meta name="twitter:card" content="summary">
<style>
body{margin:0;background:#0A0614;color:#F4F0FF;font-family:system-ui,-apple-system,Roboto,sans-serif;display:flex;justify-content:center;padding:24px 14px}
.c{max-width:420px;width:100%;background:#140C24;border:1px solid #33204F;border-radius:24px;padding:20px;display:flex;flex-direction:column;gap:12px}
.h{display:flex;align-items:center;gap:12px}.h img{width:48px;height:48px;border-radius:50%}.sym{font-size:22px;font-weight:900}.sub{color:#9A8DB5;font-size:13px}
.score{font-size:54px;font-weight:900;text-align:center;line-height:1}.lvl{text-align:center;font-weight:900;letter-spacing:1px;color:${lvl.color}}
.f{background:#00000040;border-radius:12px;padding:10px;font-weight:700;font-size:14px}
a.b{display:block;text-align:center;text-decoration:none;font-weight:900;border-radius:16px;padding:14px}
.lime{background:linear-gradient(135deg,#D4FF5C,#9BFF3A);color:#0A0F02}.ghost{border:1.5px solid #33204F;color:#F4F0FF}
.brand{color:#B8FF2C;font-weight:900}.attr{color:#9A8DB5;font-size:11px;text-align:center}.attr a{color:#A78BFA}
</style></head><body><div class="c">
<div class="h">${r.imageUrl ? `<img src="${esc(r.imageUrl)}" alt="">` : ''}<div><div class="sym">${esc(r.symbol)}</div><div class="sub">${esc(r.name)} · ${esc(mint.slice(0, 4))}…${esc(mint.slice(-4))}</div></div>
<div style="margin-left:auto;text-align:right"><div style="font-weight:900">${usd(r.priceUsd)}</div><div class="sub">liq ${usd(r.liquidityUsd)}</div></div></div>
<div class="score">${r.risk.score}<span style="font-size:20px;color:#9A8DB5">/100</span></div><div class="lvl">${lvl.emoji} ${esc(lvl.label.toUpperCase())}</div>
${flags.map((f) => `<div class="f">⚠ ${esc(f.title)}<div class="sub" style="font-weight:400">${esc(f.detail)}</div></div>`).join('') || '<div class="f">✅ No major red flags found.</div>'}
<a class="b lime" href="${esc(intent)}">Open in SolSeek</a>
<a class="b ghost" href="${RELEASES}">Get SolSeek for Android (APK)</a>
<div class="sub" style="text-align:center"><span class="brand">SolSeek</span> · check any Solana token before you ape. Live verdict, updated ${esc(new Date(r.updatedAt).toUTCString())}.</div>
<div class="attr">On-chain data provided by <a href="https://www.geckoterminal.com/?utm_source=solseek&utm_medium=referral">GeckoTerminal</a> · Powered by <a href="https://www.coingecko.com/en/api?utm_source=solseek&utm_medium=referral">CoinGecko API</a></div>
</div></body></html>`
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } })
}
