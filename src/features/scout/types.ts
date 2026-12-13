// Mirror of worker/src/types.ts - keep in sync.
export type RiskLevel = 'low' | 'caution' | 'high' | 'avoid'
export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'info' | 'good'

export interface RiskReason {
  severity: Severity
  title: string
  detail: string
}

export interface PoolSummary {
  address: string
  name: string
  dex: string
  liquidityUsd: number | null
  volume24hUsd: number | null
  createdAt: string | null
  change24hPct: number | null
}

export interface HolderRow {
  rank: number
  address: string
  label: string | null
  pct: number | null
  valueUsd: number | null
  unrealizedPnlUsd: number | null
  skr: string | null // primary .skr name (Seeker deep scan only)
}

export interface Report {
  address: string
  name: string
  symbol: string
  imageUrl: string | null
  decimals: number | null
  priceUsd: number | null
  change24hPct: number | null
  liquidityUsd: number | null
  volume24hUsd: number | null
  fdvUsd: number | null
  marketCapUsd: number | null
  security: {
    mintAuthority: string | null
    freezeAuthority: string | null
    honeypot: string | null
    devHoldingPct: number | null
    gtScore: number | null
    gtVerified: boolean | null
    onBondingCurve: boolean | null
    rwa?: boolean // tokenized stock / ETF / gold (from CoinGecko categories)
  }
  holders: { count: number | null; top10Pct: number | null; list: HolderRow[] }
  pools: PoolSummary[]
  flow: {
    buys1h: number | null
    sells1h: number | null
    buyVolume1hUsd: number
    sellVolume1hUsd: number
    buyVolume24hUsd: number
    sellVolume24hUsd: number
    largestSell24hUsd: number
  }
  chart: [number, number][]
  risk: { score: number; level: RiskLevel; reasons: RiskReason[] }
  deep: boolean
  updatedAt: string
  attribution: string
}

export interface Quote {
  symbol: string
  priceUsd: number | null
  liquidityUsd: number | null
}

export interface JupOrder {
  transaction: string | null
  requestId: string
  outAmount: string
  inAmount: string
  router: string
  errorCode?: number
  errorMessage?: string
  priceImpact?: number // percentage points, e.g. -0.1 = -0.1%
  feeBps?: number
  routePlan?: { swapInfo: { label: string }; bps?: number; percent?: number }[]
}

export interface JupExecute {
  status: 'Success' | 'Failed'
  signature?: string
  code: number
  totalInputAmount?: string
  totalOutputAmount?: string
}

export interface LiveCoin {
  id: string
  symbol: string
  name: string
  image: string
  priceUsd: number | null
  change24hPct: number | null
}

export interface StockToken {
  address: string
  symbol: string
  issuer: string
  priceUsd: number | null
  liquidityUsd: number | null
  volume24hUsd: number | null
  premiumPct: number | null
  image: string | null
}

export interface StockAsset {
  id: string
  symbol: string
  name: string
  type: string
  image: string | null
  referencePriceUsd: number | null
  change24hPct: number | null
  tokens: StockToken[]
  best: string | null
}

export interface LiveTick {
  p: number | null
  pp: number | null
  tr: number | null
  t: number
}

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

export interface Holding {
  address: string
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
  unrealizedPnlUsd: number | null
  realizedPnlUsd: number | null
  tokensTraded: number
  holdings: Holding[]
  hidden: number
  updatedAt: string
}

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
