import { type Env, HttpError, num } from './env'
import { scoreRisk } from './risk'
import { primarySkrNames } from './skr'
import type { HolderRow, PoolSummary, Quote, Report } from './types'

const CG = 'https://pro-api.coingecko.com/api/v3'
const NET = 'solana'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any

/** Single choke point for every CoinGecko call. The key only ever lives here, server-side. */
export async function cg(env: Env, path: string, params?: Record<string, string | number | boolean>): Promise<Json | null> {
  const url = new URL(CG + path)
  for (const [k, v] of Object.entries(params ?? {})) url.searchParams.set(k, String(v))
  const res = await fetch(url, {
    headers: { accept: 'application/json', 'x-cg-pro-api-key': env.COINGECKO_API_KEY },
    cf: { cacheTtl: 15, cacheEverything: true },
  })
  if (res.status === 404) return null
  if (res.status === 429) throw new HttpError(429, 'coingecko_rate_limited')
  if (!res.ok) throw new HttpError(502, `coingecko_${res.status}_${path.split('/').pop()}`)
  return res.json()
}

const settled = <T>(r: PromiseSettledResult<T>): T | null => (r.status === 'fulfilled' ? r.value : null)

export async function getReport(env: Env, address: string, deep: boolean): Promise<Report> {
  const base = `/onchain/networks/${NET}/tokens/${address}`
  const [token, info, holders, pools, trades, ohlcv] = await Promise.allSettled([
    cg(env, base),
    cg(env, `${base}/info`),
    // Seeker mode pulls the full top-40 holder list with PnL; free mode the default 10.
    // Param names per docs "Top Token Holders by Token Address" - verify with the Docs MCP.
    cg(env, `${base}/top_holders`, deep ? { holders: 40, include_pnl_details: true } : {}),
    cg(env, `${base}/pools`, { include: 'dex', page: 1 }),
    cg(env, `${base}/trades`),
    // 24h chart at 15-minute candles (smoother to scrub). Empty intervals are skipped by the API, so we fetch extra and cut to 24h below.
    cg(env, `${base}/ohlcv/minute`, { aggregate: 15, limit: 200 }),
  ])
  if (token.status === 'rejected') throw token.reason
  const t = token.value?.data?.attributes
  if (!t) throw new HttpError(404, 'token_not_found')

  const i = settled(info)?.data?.attributes ?? {}

  // Pools
  const poolJson = settled(pools)
  const dexNames = new Map<string, string>()
  for (const inc of poolJson?.included ?? []) if (inc.type === 'dex') dexNames.set(inc.id, inc.attributes?.name)
  const poolRows: PoolSummary[] = (poolJson?.data ?? []).slice(0, 5).map((p: Json) => {
    const a = p.attributes ?? {}
    const dexId = p.relationships?.dex?.data?.id ?? ''
    return {
      address: a.address,
      name: a.name,
      dex: dexNames.get(dexId) ?? dexId,
      liquidityUsd: num(a.reserve_in_usd),
      volume24hUsd: num(a.volume_usd?.h24),
      createdAt: a.pool_created_at ?? null,
      change24hPct: num(a.price_change_percentage?.h24),
    }
  })
  const topPoolTx = (poolJson?.data?.[0]?.attributes?.transactions?.h1 ?? {}) as Json

  // Trades -> buy/sell pressure
  const hourAgo = Date.now() - 3_600_000
  const flow = { buyVolume1hUsd: 0, sellVolume1hUsd: 0, buyVolume24hUsd: 0, sellVolume24hUsd: 0, largestSell24hUsd: 0 }
  for (const tr of settled(trades)?.data ?? []) {
    const a = tr.attributes ?? {}
    const v = num(a.volume_in_usd) ?? 0
    const recent = Date.parse(a.block_timestamp) >= hourAgo
    if (a.kind === 'buy') {
      flow.buyVolume24hUsd += v
      if (recent) flow.buyVolume1hUsd += v
    } else if (a.kind === 'sell') {
      flow.sellVolume24hUsd += v
      if (recent) flow.sellVolume1hUsd += v
      flow.largestSell24hUsd = Math.max(flow.largestSell24hUsd, v)
    }
  }

  // Holders
  const holderList: HolderRow[] = (settled(holders)?.data?.attributes?.holders ?? []).map((h: Json) => ({
    rank: h.rank,
    address: h.address,
    label: h.label ?? null,
    pct: num(h.percentage),
    valueUsd: num(h.value),
    unrealizedPnlUsd: num(h.unrealized_pnl_usd),
    skr: null,
  }))
  // Seeker deep scan: show the primary .skr name beside the top-10 holder addresses.
  if (deep && holderList.length) {
    const names = await primarySkrNames(env, holderList.slice(0, 10).map((h) => h.address)).catch(() => ({}) as Record<string, string>)
    for (const h of holderList) h.skr = names[h.address] ?? null
  }

  // Chart (ascending), last 24 hours. Thin tokens with few trades keep their last points so the line still draws.
  const candles: [number, number][] = (settled(ohlcv)?.data?.attributes?.ohlcv_list ?? [])
    .map((c: number[]) => [c[0], c[4]] as [number, number])
    .sort((a: [number, number], b: [number, number]) => a[0] - b[0])
  const since = Math.floor(Date.now() / 1000) - 24 * 3600
  const day = candles.filter((c) => c[0] >= since)
  const chart: [number, number][] = day.length >= 2 ? day : candles.slice(-2)

  const launch = i.launchpad_details
  const partial: Omit<Report, 'risk'> = {
    address,
    name: t.name ?? i.name ?? 'Unknown',
    symbol: t.symbol ?? i.symbol ?? '?',
    imageUrl: i.image?.small ?? i.image_url ?? t.image_url ?? null,
    decimals: num(t.decimals ?? i.decimals),
    priceUsd: num(t.price_usd),
    change24hPct: poolRows[0]?.change24hPct ?? null,
    liquidityUsd: num(t.total_reserve_in_usd),
    volume24hUsd: num(t.volume_usd?.h24),
    fdvUsd: num(t.fdv_usd),
    marketCapUsd: num(t.market_cap_usd),
    security: {
      mintAuthority: i.mint_authority ?? null,
      freezeAuthority: i.freeze_authority ?? null,
      honeypot: i.is_honeypot ?? null,
      devHoldingPct: num(i.developer_holding_percentage),
      gtScore: num(i.gt_score),
      gtVerified: typeof i.gt_verified === 'boolean' ? i.gt_verified : null,
      // GeckoTerminal sometimes attaches empty launchpad_details (0%, not completed) to tokens that never used a
      // launchpad, e.g. xStocks. Only count it as "on the curve" when the curve has real progress.
      onBondingCurve: launch ? launch.completed === false && (num(launch.graduation_percentage) ?? 0) > 0 : null,
      // Tokenized stocks / ETFs / gold: supply sits with the issuer's custodian, so concentration is expected.
      rwa: Array.isArray(i.categories) && i.categories.some((c: unknown) => /tokeni[sz]ed/i.test(String(c))),
    },
    holders: {
      count: num(i.holders?.count),
      top10Pct: num(i.holders?.distribution_percentage?.top_10),
      list: holderList,
    },
    pools: poolRows,
    flow: { buys1h: num(topPoolTx.buys), sells1h: num(topPoolTx.sells), ...flow },
    chart,
    deep,
    updatedAt: new Date().toISOString(),
    attribution: 'On-chain data provided by GeckoTerminal',
  }
  return { ...partial, risk: scoreRisk(partial) }
}

/** Accepts a token mint OR a pool address (from DexScreener/GeckoTerminal links) and returns the token mint. */
export async function resolveAddress(env: Env, q: string): Promise<{ address: string; via: 'token' | 'pool' } | null> {
  const tok = await cg(env, `/onchain/networks/${NET}/tokens/${q}`)
  if (tok?.data) return { address: q, via: 'token' }
  const pool = await cg(env, `/onchain/networks/${NET}/pools/${q}`)
  const baseId: string | undefined = pool?.data?.relationships?.base_token?.data?.id
  if (baseId) return { address: baseId.replace(/^solana_/, ''), via: 'pool' }
  return null
}

/** Batched price + liquidity for watchlist alerts and the home screen. */
export async function getQuotes(env: Env, addresses: string[]): Promise<Record<string, Quote>> {
  const out: Record<string, Quote> = {}
  if (!addresses.length) return out
  const res = await cg(env, `/onchain/networks/${NET}/tokens/multi/${addresses.join(',')}`)
  for (const d of res?.data ?? []) {
    const a = d.attributes ?? {}
    out[a.address] = { symbol: a.symbol, priceUsd: num(a.price_usd), liquidityUsd: num(a.total_reserve_in_usd) }
  }
  return out
}
