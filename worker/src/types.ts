// Shared response shapes. Keep in sync with app/src/features/scout/types.ts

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
    rwa: boolean
  }
  holders: {
    count: number | null
    top10Pct: number | null
    list: HolderRow[]
  }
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
