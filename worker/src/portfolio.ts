import { cg } from './coingecko'
import { type Env, num } from './env'

const NATIVE_SOL = '11111111111111111111111111111111'
const WSOL = 'So11111111111111111111111111111111111111112'

export interface Holding {
  address: string // mint (wSOL mint for native SOL, so it opens the SOL verdict)
  symbol: string
  name: string
  image: string | null
  balance: number
  priceUsd: number | null
  valueUsd: number
  change24hPct: number | null
  liquidityUsd: number | null
  unrealizedPnlUsd: number | null
  realizedPnlUsd: number | null
  avgBuyUsd: number | null
}

export interface Portfolio {
  address: string
  totalUsd: number
  change24hUsd: number
  change24hPct: number | null
  unrealizedPnlUsd: number | null // summed over the holdings shown
  realizedPnlUsd: number | null // lifetime, all tokens ever traded
  tokensTraded: number
  holdings: Holding[]
  hidden: number // dust / spam tokens filtered out
  updatedAt: string
}

/**
 * Wallet portfolio from CoinGecko Onchain Wallets:
 *   /onchain/wallets/{address}/balances?networks=solana   → holdings with price, value, 24h %, liquidity
 *   /onchain/wallets/{address}/pnl?networks=solana        → realized / unrealized PnL per token
 *   /onchain/networks/solana/tokens/multi/{mints}          → token logos for the top holdings
 * Spam airdrops are hidden: value < $1, or no CoinGecko listing and less than $1k liquidity.
 */
export async function getPortfolio(env: Env, address: string): Promise<Portfolio> {
  const [bal, pnl] = await Promise.all([
    cg(env, `/onchain/wallets/${address}/balances`, { networks: 'solana' }),
    cg(env, `/onchain/wallets/${address}/pnl`, { networks: 'solana', sort: 'unrealized_pnl_usd_desc', per_page: 300 }).catch(() => null),
  ])
  const a = bal?.data?.attributes ?? {}
  const p = pnl?.data?.attributes ?? {}

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const stats = new Map<string, any>()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  for (const t of (p.token_stats ?? []) as any[]) stats.set(t.address, t)

  let hidden = 0
  const holdings: Holding[] = []
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  for (const b of (a.balances ?? []) as any[]) {
    const value = num(b.value_usd) ?? 0
    const liq = num(b.total_reserve_in_usd)
    const listed = !!b.coingecko_coin_id
    if (value < 1 || (!listed && (liq ?? 0) < 1000) || b.symbol === '[invalid]') {
      hidden++
      continue
    }
    const mint = b.address === NATIVE_SOL ? WSOL : b.address
    const st = stats.get(b.address) ?? stats.get(mint)
    holdings.push({
      address: mint,
      symbol: String(b.symbol ?? '?').replace(/^\$/, ''),
      name: b.name ?? '',
      image: null,
      balance: num(b.balance) ?? 0,
      priceUsd: num(b.price_usd),
      valueUsd: value,
      change24hPct: num(b.h24_price_change_percentage),
      liquidityUsd: liq,
      unrealizedPnlUsd: st ? num(st.unrealized_pnl_usd) : null,
      realizedPnlUsd: st ? num(st.realized_pnl_usd) : null,
      avgBuyUsd: st ? num(st.average_buy_price_usd) : null,
    })
  }
  holdings.sort((x, y) => y.valueUsd - x.valueUsd)

  // Logos for the top 30 (balances has no image field).
  const top = holdings.slice(0, 30).map((h) => h.address)
  if (top.length) {
    const multi = await cg(env, `/onchain/networks/solana/tokens/multi/${top.join(',')}`).catch(() => null)
    const img = new Map<string, string>()
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    for (const d of (multi?.data ?? []) as any[]) if (d.attributes?.image_url) img.set(d.attributes.address, d.attributes.image_url)
    for (const h of holdings) h.image = img.get(h.address) ?? null
  }

  // 24h change of the whole bag, from each holding's own 24h %.
  const totalUsd = holdings.reduce((s, h) => s + h.valueUsd, 0)
  const change24hUsd = holdings.reduce((s, h) => (h.change24hPct == null ? s : s + h.valueUsd - h.valueUsd / (1 + h.change24hPct / 100)), 0)
  const before = totalUsd - change24hUsd
  const unreal = holdings.filter((h) => h.unrealizedPnlUsd != null)

  return {
    address,
    totalUsd,
    change24hUsd,
    change24hPct: before > 0 ? (change24hUsd / before) * 100 : null,
    unrealizedPnlUsd: unreal.length ? unreal.reduce((s, h) => s + (h.unrealizedPnlUsd ?? 0), 0) : null,
    realizedPnlUsd: num(p.total_realized_pnl_usd),
    tokensTraded: num(p.total_tokens) ?? 0,
    holdings,
    hidden,
    updatedAt: new Date().toISOString(),
  }
}
