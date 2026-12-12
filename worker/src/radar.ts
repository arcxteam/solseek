import { cg } from './coingecko'
import { type Env, num } from './env'
import { scoreRisk } from './risk'
import type { RiskLevel } from './types'

export interface RadarItem {
  address: string
  symbol: string
  name: string
  image: string | null
  poolCreatedAt: string | null
  liquidityUsd: number | null
  score: number
  level: RiskLevel
  topReason: string | null
}

export interface Radar {
  scanned: number
  counts: Record<RiskLevel, number>
  items: RadarItem[]
  updatedAt: string
}

const STABLES = new Set(['EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', 'So11111111111111111111111111111111111111112'])

/**
 * Rug Radar: the newest Solana pools, each with a quick SolSeek verdict.
 *   /onchain/networks/solana/new_pools?include=base_token  → newest pools (liquidity, age, base token)
 *   /onchain/networks/solana/tokens/{mint}/info            → mint/freeze authority, honeypot, holders, GT score
 * Scored with the same rules as the full report (no trade history here, so sell pressure is not counted).
 * Tapping an item opens the full verdict. Cached 120s by the caller (~11 CoinGecko calls per refresh).
 */
export async function rugRadar(env: Env, limit = 10): Promise<Radar> {
  const res = await cg(env, '/onchain/networks/solana/new_pools', { include: 'base_token', page: 1 })
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tokens = new Map<string, any>()
  for (const inc of res?.included ?? []) if (inc.type === 'token') tokens.set(inc.id, inc.attributes)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const picks: { address: string; pool: any; tok: any }[] = []
  const seen = new Set<string>()
  for (const p of res?.data ?? []) {
    const baseId: string = p.relationships?.base_token?.data?.id ?? ''
    const address = baseId.replace(/^solana_/, '')
    if (!address || seen.has(address) || STABLES.has(address)) continue
    seen.add(address)
    picks.push({ address, pool: p.attributes ?? {}, tok: tokens.get(baseId) ?? {} })
    if (picks.length >= limit) break
  }

  const infos = await Promise.all(picks.map((x) => cg(env, `/onchain/networks/solana/tokens/${x.address}/info`).catch(() => null)))

  const items: RadarItem[] = picks.map((x, k) => {
    const i = infos[k]?.data?.attributes ?? {}
    const launch = i.launchpad_details
    const liq = num(x.pool.reserve_in_usd)
    const risk = scoreRisk({
      address: x.address,
      name: x.tok.name ?? i.name ?? 'Unknown',
      symbol: x.tok.symbol ?? i.symbol ?? '?',
      imageUrl: null,
      decimals: null,
      priceUsd: num(x.pool.base_token_price_usd),
      change24hPct: null,
      liquidityUsd: liq,
      volume24hUsd: num(x.pool.volume_usd?.h24),
      fdvUsd: num(x.pool.fdv_usd),
      marketCapUsd: num(x.pool.market_cap_usd),
      security: {
        mintAuthority: i.mint_authority ?? null,
        freezeAuthority: i.freeze_authority ?? null,
        honeypot: i.is_honeypot ?? null,
        devHoldingPct: num(i.developer_holding_percentage),
        gtScore: num(i.gt_score),
        gtVerified: typeof i.gt_verified === 'boolean' ? i.gt_verified : null,
        onBondingCurve: launch ? launch.completed === false && (num(launch.graduation_percentage) ?? 0) > 0 : null,
        rwa: Array.isArray(i.categories) && i.categories.some((c: unknown) => /tokeni[sz]ed/i.test(String(c))),
      },
      holders: { count: num(i.holders?.count), top10Pct: num(i.holders?.distribution_percentage?.top_10), list: [] },
      pools: [{ address: '', name: '', dex: '', liquidityUsd: liq, volume24hUsd: null, createdAt: x.pool.pool_created_at ?? null, change24hPct: null }],
      flow: { buys1h: null, sells1h: null, buyVolume1hUsd: 0, sellVolume1hUsd: 0, buyVolume24hUsd: 0, sellVolume24hUsd: 0, largestSell24hUsd: 0 },
      chart: [],
      deep: false,
      updatedAt: new Date().toISOString(),
      attribution: 'On-chain data provided by GeckoTerminal',
    })
    const flag = risk.reasons.find((r) => r.severity !== 'good' && r.severity !== 'info')
    const img = i.image_url ?? x.tok.image_url ?? null
    return {
      address: x.address,
      symbol: String(x.tok.symbol ?? i.symbol ?? '?'),
      name: x.tok.name ?? i.name ?? '',
      image: img && !String(img).includes('missing') ? img : null,
      poolCreatedAt: x.pool.pool_created_at ?? null,
      liquidityUsd: liq,
      score: risk.score,
      level: risk.level,
      topReason: flag?.title ?? null,
    }
  })

  const counts: Record<RiskLevel, number> = { avoid: 0, high: 0, caution: 0, low: 0 }
  for (const it of items) counts[it.level]++
  return { scanned: items.length, counts, items, updatedAt: new Date().toISOString() }
}
