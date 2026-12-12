import { useSyncExternalStore } from 'react'
import { createStore } from './storage'

// SKR, the Solana Mobile ecosystem token. Mint taken from public listings (decimals 6).
// VERIFY before submission with the CoinGecko MCP: /onchain/networks/solana/tokens/<mint> must return SKR.
export const SKR_MINT = 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3'
// Official SKR logo on CoinGecko's CDN (image_url of the mint above, checked 12 Dec 2026).
export const SKR_IMAGE = 'https://coin-images.coingecko.com/coins/images/70974/large/seeker-logo.jpg?1764922774'

export const onboardedStore = createStore<boolean>('onboarded.v1', false)
export const useOnboarded = () => useSyncExternalStore(onboardedStore.subscribe, onboardedStore.get)

export interface Prefs {
  haptics: boolean
  clipboard: boolean // offer addresses found on the clipboard
  alerts: boolean // foreground + background watchlist checks
  deepScan: boolean // use Seeker deep scan when available
}

export const prefsStore = createStore<Prefs>('prefs.v1', { haptics: true, clipboard: true, alerts: true, deepScan: true })
export const usePrefs = () => useSyncExternalStore(prefsStore.subscribe, prefsStore.get)
export const setPref = <K extends keyof Prefs>(k: K, v: Prefs[K]) => prefsStore.set({ ...prefsStore.get(), [k]: v })

/** Markets tab mode, chosen from the pop-up on the Markets tab (and the switch inside the screen). */
export type MarketMode = 'crypto' | 'stock' | 'etf' | 'commodity'
export const marketModeStore = createStore<MarketMode>('market-mode.v1', 'crypto')
export const useMarketMode = () => useSyncExternalStore(marketModeStore.subscribe, marketModeStore.get)

/** Open/close state of the Markets pop-up (not persisted). */
let pickerOpen = false
const pickerListeners = new Set<() => void>()
export const marketPicker = {
  get: () => pickerOpen,
  set(v: boolean) {
    pickerOpen = v
    pickerListeners.forEach((l) => l())
  },
  subscribe(l: () => void) {
    pickerListeners.add(l)
    return () => pickerListeners.delete(l)
  },
}
export const useMarketPickerOpen = () => useSyncExternalStore(marketPicker.subscribe, marketPicker.get)

/** Last connected wallet, so the home-screen widget can show the portfolio headlessly. Public address only. */
export const lastWalletStore = createStore<string | null>('last-wallet.v1', null)

/** Last known portfolio total, shown on the home-screen widget (also refreshed headlessly). */
export interface PortfolioSnap {
  totalUsd: number
  change24hPct: number | null
  at: number
}
export const portfolioSnapStore = createStore<PortfolioSnap | null>('portfolio-snap.v1', null)
