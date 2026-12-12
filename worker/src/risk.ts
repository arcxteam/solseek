import type { Report, RiskLevel, RiskReason, Severity } from './types'

const ORDER: Severity[] = ['critical', 'high', 'medium', 'low', 'info', 'good']

/**
 * Turns CoinGecko onchain data into a 0-100 risk score plus plain-language reasons.
 * Deliberately simple and explainable: every point added has a sentence a user can read.
 */
export function scoreRisk(r: Omit<Report, 'risk'>): Report['risk'] {
  const reasons: RiskReason[] = []
  let score = 0
  const add = (points: number, severity: Severity, title: string, detail: string) => {
    score += points
    reasons.push({ severity, title, detail })
  }
  const s = r.security

  // Contract controls
  if (s.honeypot === 'yes') add(60, 'critical', 'Looks like a honeypot', 'Selling may be blocked. You might not be able to get out.')
  if (s.mintAuthority === 'yes') add(25, 'high', 'Supply can still be minted', 'The creator can print more tokens at any time and dilute holders.')
  if (s.freezeAuthority === 'yes') add(25, 'high', 'Tokens can be frozen', 'A freeze authority exists, so wallets holding this token can be locked.')
  if (s.mintAuthority === 'no' && s.freezeAuthority === 'no') {
    reasons.push({ severity: 'good', title: 'Mint and freeze revoked', detail: 'Nobody can print more supply or freeze your tokens.' })
  }
  if (s.mintAuthority == null || s.freezeAuthority == null) {
    reasons.push({ severity: 'info', title: 'Authority data unavailable', detail: 'Could not confirm mint/freeze authority for this token.' })
  }

  // Concentration
  const top10 = r.holders.top10Pct
  // Verified, high-score tokens (e.g. JUP: top 10 = 65%) usually hold supply in treasury/locker/exchange wallets.
  const established = s.gtVerified === true && (s.gtScore ?? 0) >= 80 && (r.liquidityUsd ?? 0) >= 1_000_000
  if (top10 != null && s.rwa && top10 >= 30) {
    add(3, 'info', `Top 10 wallets hold ${top10.toFixed(0)}%`, 'Tokenized asset: most supply sits with the issuer and its custodian, which is normal. The real risk is the issuer, not a rug.')
  } else if (top10 != null && established && top10 >= 30) {
    add(5, 'info', `Top 10 wallets hold ${top10.toFixed(0)}%`, 'Likely treasury, locker or exchange wallets for an established, verified token. Check the Holders tab.')
  } else if (top10 != null) {
    if (top10 >= 50) add(20, 'high', `Top 10 wallets hold ${top10.toFixed(0)}%`, 'A handful of wallets can crash the price by selling.')
    else if (top10 >= 30) add(10, 'medium', `Top 10 wallets hold ${top10.toFixed(0)}%`, 'Supply is fairly concentrated. Watch the big wallets.')
    else reasons.push({ severity: 'good', title: `Top 10 hold only ${top10.toFixed(0)}%`, detail: 'Supply is well distributed.' })
  }
  if (s.devHoldingPct != null && s.devHoldingPct >= 10) {
    add(10, 'medium', `Developer holds ${s.devHoldingPct.toFixed(1)}%`, 'The deployer wallet still owns a large share.')
  }

  // Liquidity
  const liq = r.liquidityUsd
  if (liq != null) {
    if (liq < 10_000) add(20, 'high', 'Very thin liquidity', `Only ${usd(liq)} in pools. Even small sells move the price a lot.`)
    else if (liq < 50_000) add(10, 'medium', 'Low liquidity', `${usd(liq)} in pools. Expect slippage on bigger trades.`)
    else reasons.push({ severity: 'good', title: `${usd(liq)} liquidity`, detail: 'Enough depth for normal-size trades.' })
  }

  // Pool age (oldest of the top pools)
  const ages = r.pools.map((p) => (p.createdAt ? Date.now() - Date.parse(p.createdAt) : NaN)).filter((n) => !Number.isNaN(n))
  if (ages.length) {
    const hours = Math.max(...ages) / 3_600_000
    if (hours < 24) add(15, 'high', 'Brand-new pool', `Oldest pool is ${hours.toFixed(1)} hours old. Most rugs happen in the first day.`)
    else if (hours < 24 * 7) add(5, 'low', 'Young pool', `Oldest pool is ${(hours / 24).toFixed(1)} days old.`)
  }

  // Sell pressure
  const f = r.flow
  if (f.sellVolume1hUsd > 1_000 && f.sellVolume1hUsd > 2 * f.buyVolume1hUsd) {
    add(10, 'medium', 'Heavy selling in the last hour', `${usd(f.sellVolume1hUsd)} sold vs ${usd(f.buyVolume1hUsd)} bought.`)
  }

  if (s.onBondingCurve) add(10, 'medium', 'Still on the launchpad curve', 'Not graduated to a DEX pool yet. Price is set by the bonding curve.')
  if (s.gtScore != null && s.gtScore < 30) add(10, 'medium', `Low GeckoTerminal score (${s.gtScore.toFixed(0)})`, 'Weak signals across pool, transactions, holders and info.')
  if (s.rwa) reasons.push({ severity: 'good', title: 'Tokenized real-world asset', detail: 'Listed by CoinGecko as a tokenized stock, ETF or commodity, backed 1:1 by the issuer.' })
  if (s.gtVerified) reasons.push({ severity: 'good', title: 'GeckoTerminal verified', detail: 'Token info has been verified on GeckoTerminal.' })

  score = Math.min(100, score)
  const level: RiskLevel = score >= 60 ? 'avoid' : score >= 35 ? 'high' : score >= 15 ? 'caution' : 'low'
  reasons.sort((a, b) => ORDER.indexOf(a.severity) - ORDER.indexOf(b.severity))
  return { score, level, reasons }
}

function usd(n: number) {
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`
  return `$${n.toFixed(0)}`
}
