import { cg } from './coingecko'
import { type Env, num } from './env'

/* ------------------------------------------------------------------ */
/* Live coins for the animated onboarding / home ticker                 */
/* ------------------------------------------------------------------ */
export interface LiveCoin {
  id: string
  symbol: string
  name: string
  image: string
  priceUsd: number | null
  change24hPct: number | null
}

/** SOL plus the biggest Solana meme coins, with CoinGecko images. Cached 60s at the edge by the caller. */
export async function liveCoins(env: Env): Promise<LiveCoin[]> {
  const [sol, memes] = await Promise.all([
    cg(env, '/coins/markets', { vs_currency: 'usd', ids: 'solana,jupiter-exchange-solana,seeker', per_page: 3 }),
    cg(env, '/coins/markets', { vs_currency: 'usd', category: 'solana-meme-coins', per_page: 12 }),
  ])
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return [...(sol ?? []), ...(memes ?? [])].map((c: any) => ({
    id: c.id,
    symbol: String(c.symbol ?? '').toUpperCase(),
    name: c.name,
    image: c.image,
    priceUsd: num(c.current_price),
    change24hPct: num(c.price_change_percentage_24h),
  }))
}

/* ------------------------------------------------------------------ */
/* Tokenized stocks (RWA) on Solana                                     */
/* ------------------------------------------------------------------ */
export interface StockToken {
  address: string
  symbol: string
  issuer: string
  priceUsd: number | null
  liquidityUsd: number | null
  volume24hUsd: number | null
  premiumPct: number | null // onchain price vs reference price
  image: string | null
}

export interface StockAsset {
  id: string
  symbol: string
  name: string
  type: string // stock | etf | commodity
  image: string | null
  referencePriceUsd: number | null
  change24hPct: number | null
  tokens: StockToken[]
  best: string | null // address of the deepest-liquidity Solana token
}

const ASSET_TYPES = new Set(['stock', 'etf', 'commodity'])

/**
 * 1. /rwas/markets            → reference price of each real-world asset
 * 2. /rwas/{id}?tokens=true   → every issuer's token, keep the Solana mints (xStocks, Ondo, Backpack…)
 * 3. /onchain/.../tokens/multi → live onchain price + liquidity of those Solana mints
 * Then premium = onchain / reference − 1. Cached 120s by the caller; token lists change rarely.
 */
export async function solanaStocks(env: Env, limit = 16): Promise<StockAsset[]> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const markets: any[] = (await cg(env, '/rwas/markets', { per_page: 50 })) ?? []
  const assets = markets.filter((m) => ASSET_TYPES.has(m.asset_type)).slice(0, limit)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const details = await Promise.all(assets.map((a) => cg(env, `/rwas/${a.id}`, { tokens: true }).catch(() => null as any)))

  const byAsset = assets.map((a, i) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const toks = ((details[i]?.tokens ?? []) as any[])
      .filter((t) => typeof t.platforms?.solana === 'string')
      .map((t) => ({ address: t.platforms.solana as string, symbol: String(t.symbol ?? '').toUpperCase(), issuer: t.issuer_details?.name ?? t.name }))
    return { a, toks }
  })

  // Batch every Solana mint into ≤30-address multi calls.
  const mints = [...new Set(byAsset.flatMap((x) => x.toks.map((t) => t.address)))]
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const onchain = new Map<string, any>()
  for (let i = 0; i < mints.length; i += 30) {
    const res = await cg(env, `/onchain/networks/solana/tokens/multi/${mints.slice(i, i + 30).join(',')}`).catch(() => null)
    for (const d of res?.data ?? []) onchain.set(d.attributes?.address, d.attributes)
  }

  return byAsset
    .map(({ a, toks }) => {
      const ref = num(a.tokenized_market_data?.current_price)
      const tokens: StockToken[] = toks
        .map((t) => {
          const o = onchain.get(t.address) ?? {}
          const price = num(o.price_usd)
          return {
            address: t.address,
            symbol: o.symbol ?? t.symbol,
            issuer: t.issuer,
            priceUsd: price,
            liquidityUsd: num(o.total_reserve_in_usd),
            volume24hUsd: num(o.volume_usd?.h24),
            premiumPct: price != null && ref ? (price / ref - 1) * 100 : null,
            image: o.image_url ?? null,
          }
        })
        .filter((t) => t.priceUsd != null) // only tokens that actually trade onchain
        .sort((x, y) => (y.liquidityUsd ?? 0) - (x.liquidityUsd ?? 0))
      return {
        id: a.id,
        symbol: String(a.symbol ?? '').toUpperCase(),
        name: a.name,
        type: a.asset_type,
        image: a.image ?? null,
        referencePriceUsd: ref,
        change24hPct: num(a.tokenized_market_data?.price_change_percentage_24h),
        tokens,
        best: tokens[0]?.address ?? null,
      }
    })
    .filter((x) => x.tokens.length > 0)
}

/* ------------------------------------------------------------------ */
/* Crypto markets on Solana (Markets tab → Crypto)                      */
/* ------------------------------------------------------------------ */
export interface CryptoRow {
  address: string
  symbol: string
  name: string
  image: string | null
  priceUsd: number | null
  change24hPct: number | null
  volume24hUsd: number | null
  liquidityUsd: number | null
  fdvUsd: number | null
  poolCreatedAt: string | null
  dex: string | null
  buys24h: number | null
  sells24h: number | null
}

export type CryptoList = 'majors' | 'trending' | 'new'

// Verified with the CoinGecko API on 11-12 Dec 2026 (tokens/multi returned all of them).
const MAJORS = [
  'So11111111111111111111111111111111111111112', // SOL
  'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', // JUP
  'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3', // SKR (Seeker)
  'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', // BONK
  'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm', // WIF
  '6p6xgHyF7AeE6TZkSmFsko444wqoP15icUSqi2jfGiPN', // TRUMP
  '2zMMhcVQEXDtdE6vsFS7S7D5oUodfJHE8vd1gnBouauv', // PENGU
  'pumpCmXqMfrsAkQ5r49WcJnRayYRqmXz6ae8H7H9Dfn', // PUMP (pump.fun) — verified 12 Dec 2026
  'METvsvVRapdj9cFLzq4Tr43xK4tAjQfwX76z3n6mWQL', // MET (Meteora) — verified 12 Dec 2026
  '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R', // RAY
]
const STABLES = new Set(['EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', 'CASHx9KJUStyftLFWGvEVf59SGeG9sh5FfcnZMVPCASH'])

export async function cryptoMarkets(env: Env, list: CryptoList): Promise<CryptoRow[]> {
  if (list === 'majors') {
    const res = await cg(env, `/onchain/networks/solana/tokens/multi/${MAJORS.join(',')}`, { include: 'top_pools' })
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const pools = new Map<string, any>()
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    for (const inc of res?.included ?? []) if (inc.type === 'pool') pools.set(inc.id, inc)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rows: CryptoRow[] = (res?.data ?? []).map((d: any) => {
      const a = d.attributes ?? {}
      const pool = pools.get(d.relationships?.top_pools?.data?.[0]?.id)
      // Only trust the pool's % change when this token is the pool's BASE token (else it's the inverse pair).
      const top = pool && pool.relationships?.base_token?.data?.id === d.id ? (pool.attributes ?? {}) : {}
      return {
        address: a.address,
        symbol: String(a.symbol ?? '').replace(/^\$/, ''),
        name: a.name === 'Wrapped SOL' ? 'Solana' : a.name,
        image: a.image_url ?? null,
        priceUsd: num(a.price_usd),
        change24hPct: num(top.price_change_percentage?.h24),
        volume24hUsd: num(a.volume_usd?.h24),
        liquidityUsd: num(a.total_reserve_in_usd),
        fdvUsd: num(a.market_cap_usd ?? a.fdv_usd),
        poolCreatedAt: top.pool_created_at ?? null,
        dex: null,
        buys24h: num(top.transactions?.h24?.buys),
        sells24h: num(top.transactions?.h24?.sells),
      }
    })
    return MAJORS.map((m) => rows.find((r) => r.address === m)).filter((r): r is CryptoRow => !!r)
  }

  const path = list === 'trending' ? '/onchain/networks/solana/trending_pools' : '/onchain/networks/solana/new_pools'
  const res = await cg(env, path, { include: 'base_token,dex', page: 1 })
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tokens = new Map<string, any>()
  const dexes = new Map<string, string>()
  for (const inc of res?.included ?? []) {
    if (inc.type === 'token') tokens.set(inc.id, inc.attributes)
    if (inc.type === 'dex') dexes.set(inc.id, inc.attributes?.name)
  }
  const seen = new Set<string>()
  const out: CryptoRow[] = []
  for (const p of res?.data ?? []) {
    const a = p.attributes ?? {}
    const baseId: string = p.relationships?.base_token?.data?.id ?? ''
    const address = baseId.replace(/^solana_/, '')
    if (!address || seen.has(address) || STABLES.has(address)) continue
    seen.add(address)
    const t = tokens.get(baseId) ?? {}
    const dexId = p.relationships?.dex?.data?.id ?? ''
    out.push({
      address,
      symbol: String(t.symbol ?? a.name?.split(' / ')[0] ?? '?'),
      name: t.name ?? a.name,
      image: t.image_url && !String(t.image_url).includes('missing') ? t.image_url : null,
      priceUsd: num(a.base_token_price_usd),
      change24hPct: num(a.price_change_percentage?.h24),
      volume24hUsd: num(a.volume_usd?.h24),
      liquidityUsd: num(a.reserve_in_usd),
      fdvUsd: num(a.market_cap_usd ?? a.fdv_usd),
      poolCreatedAt: a.pool_created_at ?? null,
      dex: dexes.get(dexId) ?? dexId ?? null,
      buys24h: num(a.transactions?.h24?.buys),
      sells24h: num(a.transactions?.h24?.sells),
    })
  }
  return out
}
