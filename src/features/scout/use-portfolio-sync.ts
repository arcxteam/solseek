import { useQuery } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useEffect } from 'react'
import { fetchPortfolio } from './api'
import { lastWalletStore, portfolioSnapStore } from './prefs'
import { updateWidget } from './widget/update-widget'

/**
 * Keeps the home-screen widget's portfolio line fresh for the connected wallet, wherever you are in the app.
 * (This used to live in the Home "My portfolio" card; the Portfolio tab now owns the UI.)
 * Shares the ['portfolio', owner] cache with the Portfolio tab, so there is no double fetch.
 */
export function usePortfolioSync() {
  const { account } = useMobileWallet()
  const owner = account?.address?.toString()
  useEffect(() => {
    if (owner) lastWalletStore.set(owner)
  }, [owner])
  const q = useQuery({ enabled: !!owner, queryKey: ['portfolio', owner], queryFn: () => fetchPortfolio(owner!), staleTime: 30_000, refetchInterval: 120_000 })
  const p = q.data
  useEffect(() => {
    if (!p) return
    portfolioSnapStore.set({ totalUsd: p.totalUsd, change24hPct: p.change24hPct, at: Date.now() })
    updateWidget()
  }, [p])
}
