import { Ionicons } from '@expo/vector-icons'
import { useQuery } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { router } from 'expo-router'
import { useEffect } from 'react'
import { Image, Pressable, StyleSheet, Text, View } from 'react-native'
import { fetchPortfolio } from '../api'
import { fmtPct, fmtUsd } from '../format'
import { tap } from '../haptics'
import { lastWalletStore, portfolioSnapStore } from '../prefs'
import { updateWidget } from '../widget/update-widget'
import { C } from '../theme'
import { Attribution } from './attribution'
import { Card, CardTitle } from './ui'

/** Home card: total value, 24h change and the 3 biggest holdings of the connected wallet. */
export function PortfolioCard() {
  const { account, connect } = useMobileWallet()
  const owner = account?.address?.toString()
  useEffect(() => {
    if (owner) lastWalletStore.set(owner) // lets the home-screen widget show the portfolio
  }, [owner])

  const q = useQuery({ enabled: !!owner, queryKey: ['portfolio', owner], queryFn: () => fetchPortfolio(owner!), staleTime: 30_000, refetchInterval: 60_000 })
  const p = q.data
  useEffect(() => {
    if (!p) return
    portfolioSnapStore.set({ totalUsd: p.totalUsd, change24hPct: p.change24hPct, at: Date.now() })
    updateWidget()
  }, [p])
  const up = (p?.change24hPct ?? 0) >= 0

  if (!owner) {
    return (
      <Pressable
        onPress={() => {
          tap()
          connect().catch(() => {})
        }}
      >
        <Card accent={[C.lime, C.purple]}>
          <CardTitle icon="pie-chart" title="My portfolio" />
          <Text style={s.sub}>Connect your wallet to see what your tokens are worth, what moved them, and your PnL.</Text>
        </Card>
      </Pressable>
    )
  }

  return (
    <Pressable
      onPress={() => {
        tap()
        router.push('/portfolio')
      }}
    >
      <Card accent={[C.lime, C.purple]}>
        <CardTitle icon="pie-chart" title="My portfolio" right={<Ionicons name="chevron-forward" size={18} color={C.sub} />} />
        {q.isPending ? (
          <Text style={s.sub}>Loading holdings…</Text>
        ) : q.isError ? (
          <Text style={s.err}>Could not load portfolio</Text>
        ) : (
          <>
            <View style={s.totalRow}>
              <Text style={s.total}>{fmtUsd(p?.totalUsd ?? 0)}</Text>
              <Text style={[s.change, { color: up ? C.lime : C.danger }]}>
                {up ? '▲' : '▼'} {fmtUsd(Math.abs(p?.change24hUsd ?? 0))} ({fmtPct(p?.change24hPct)}) 24h
              </Text>
            </View>
            <View style={s.top}>
              {(p?.holdings ?? []).slice(0, 3).map((h) => (
                <View key={h.address} style={s.pill}>
                  {h.image ? <Image source={{ uri: h.image }} style={s.img} /> : <View style={s.img} />}
                  <Text style={s.pillSym}>{h.symbol}</Text>
                  <Text style={s.pillVal}>{fmtUsd(h.valueUsd)}</Text>
                </View>
              ))}
              {(p?.holdings.length ?? 0) === 0 && <Text style={s.sub}>No tokens with value yet.</Text>}
            </View>
          </>
        )}
        <Attribution kind="onchain" align="left" />
      </Card>
    </Pressable>
  )
}

const s = StyleSheet.create({
  sub: { color: C.sub, fontSize: 13, lineHeight: 18 },
  err: { color: C.danger },
  totalRow: { gap: 2 },
  total: { color: C.text, fontSize: 28, fontWeight: '900', letterSpacing: -0.5 },
  change: { fontWeight: '800', fontSize: 13 },
  top: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: C.cardAlt, borderRadius: 999, paddingVertical: 5, paddingHorizontal: 8 },
  img: { width: 18, height: 18, borderRadius: 9, backgroundColor: C.border },
  pillSym: { color: C.text, fontWeight: '800', fontSize: 12 },
  pillVal: { color: C.sub, fontSize: 12 },
})
