import { useSyncExternalStore } from 'react'
import { createStore } from './storage'

export interface WatchItem {
  address: string
  symbol: string
  name: string
  imageUrl: string | null
  addedPriceUsd: number | null
  baselineLiquidityUsd: number | null
  priceAboveUsd?: number
  priceBelowUsd?: number
  liquidityDropPct: number // alert when liquidity falls this % below baseline
  lastAlertAt?: number
  lastPriceUsd?: number | null
  lastLiquidityUsd?: number | null
}

export interface RecentScan {
  address: string
  symbol: string
  name: string
  imageUrl: string | null
  riskLevel: string
  at: number
}

export const MAX_FREE_WATCH = 5
export const MAX_SEEKER_WATCH = 30

export const watchStore = createStore<WatchItem[]>('watchlist.v1', [])
export const recentStore = createStore<RecentScan[]>('recent.v1', [])

export function useWatchlist() {
  return useSyncExternalStore(watchStore.subscribe, watchStore.get)
}

export function useRecentScans() {
  return useSyncExternalStore(recentStore.subscribe, recentStore.get)
}

export function upsertWatch(item: WatchItem) {
  const rest = watchStore.get().filter((w) => w.address !== item.address)
  watchStore.set([item, ...rest])
}

export function removeWatch(address: string) {
  watchStore.set(watchStore.get().filter((w) => w.address !== address))
}

export function patchWatch(address: string, patch: Partial<WatchItem>) {
  watchStore.set(watchStore.get().map((w) => (w.address === address ? { ...w, ...patch } : w)))
}

export function addRecent(scan: RecentScan) {
  const rest = recentStore.get().filter((r) => r.address !== scan.address)
  recentStore.set([scan, ...rest].slice(0, 12))
}
