import { Ionicons } from '@expo/vector-icons'
import { useQuery } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { LinearGradient } from 'expo-linear-gradient'
import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchPortfolio } from '@/features/scout/api'
import { Attribution } from '@/features/scout/components/attribution'
import { GradientButton } from '@/features/scout/components/buttons'
import { ReportSkeleton } from '@/features/scout/components/skeleton'
import { Badge, Card, Segmented, ToggleRow } from '@/features/scout/components/ui'
import { fmtPct, fmtUsd, shortAddr } from '@/features/scout/format'
import { tap } from '@/features/scout/haptics'
import { C } from '@/features/scout/theme'
import type { Holding } from '@/features/scout/types'
import { useLivePrices } from '@/features/scout/use-live-prices'
import { useRefreshOnFocus, useScreenFocused } from '@/features/scout/use-refresh-on-focus'

type Tab = 'holdings' | 'pnl'

/**
 * Portfolio tab (was Tools). Portfolio of the connected wallet (CoinGecko Onchain Wallets: balances + PnL).
 * Every row opens the SolSeek risk verdict, so you can check the bags you already hold.
 */
export default function PortfolioTab() {
  const insets = useSafeAreaInsets()
  const focused = useScreenFocused()
  const { account, connect } = useMobileWallet()
  const owner = account?.address?.toString()
  const [tab, setTab] = useState<Tab>('holdings')
  const [small, setSmall] = useState(false)
  const q = useQuery({ enabled: !!owner, queryKey: ['portfolio', owner], queryFn: () => fetchPortfolio(owner!), staleTime: 30_000, refetchInterval: 60_000 })
  useRefreshOnFocus(q.refetch)
  const p = q.data

  const rows = useMemo(() => {
    const list = (p?.holdings ?? []).filter((h) => small || h.valueUsd >= 10)
    if (tab === 'pnl') return [...list].sort((a, b) => (b.unrealizedPnlUsd ?? -Infinity) - (a.unrealizedPnlUsd ?? -Infinity))
    return list
  }, [p, tab, small])
  const { ticks, live } = useLivePrices(rows.slice(0, 20).map((h) => h.address), { flushMs: 3000, enabled: focused })

  if (!owner) {
    return (
      <View style={[s.fill, s.center, { paddingTop: insets.top }]}>
        <Ionicons name="wallet-outline" size={44} color={C.lime} />
        <Text style={s.h1}>Your portfolio</Text>
        <Text style={s.subC}>Connect a wallet to see your Solana tokens, their value and your PnL.</Text>
        <GradientButton label="Connect wallet" icon="wallet" onPress={() => connect().catch(() => {})} />
      </View>
    )
  }

  // Live-adjusted total: swap in ~1s prices for the rows that stream.
  const liveTotal = (p?.holdings ?? []).reduce((sum, h) => {
    const lp = ticks[h.address]?.p
    return sum + (lp != null && h.balance ? lp * h.balance : h.valueUsd)
  }, 0)
  const up = (p?.change24hPct ?? 0) >= 0
  // RN 0.88 types want onRefresh to return void (q.refetch returns a Promise).
  const refresh = () => {
    void q.refetch()
  }

  return (
    <View style={s.fill}>
      <ScrollView contentContainerStyle={[s.wrap, { paddingTop: insets.top + 12 }]} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={refresh} />}>
        <View style={s.titleRow}>
          <Ionicons name="pie-chart" size={28} color={C.lime} />
          <Text style={s.h1t}>
            My <Text style={{ color: C.lime }}>portfolio</Text>
          </Text>
        </View>
        <LinearGradient colors={['#2A0B52', '#140C24']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.hero}>
          <View style={s.rowBetween}>
            <Text style={s.addr}>{shortAddr(owner)}</Text>
            <Badge label={live ? 'LIVE' : 'DELAYED'} color={live ? C.lime : C.sub} />
          </View>
          <Text style={s.total}>{q.isPending ? '…' : fmtUsd(liveTotal)}</Text>
          {p && (
            <Text style={[s.change, { color: up ? C.lime : C.danger }]}>
              {up ? '▲' : '▼'} {fmtUsd(Math.abs(p.change24hUsd))} ({fmtPct(p.change24hPct)}) today
            </Text>
          )}
          {p && (
            <View style={s.kpis}>
              <Kpi label="Unrealized PnL" value={p.unrealizedPnlUsd} />
              <Kpi label="Realized PnL (lifetime)" value={p.realizedPnlUsd} />
              <View style={s.kpi}>
                <Text style={s.kpiLabel}>Tokens</Text>
                <Text style={s.kpiValue}>{p.holdings.length}</Text>
              </View>
            </View>
          )}
        </LinearGradient>

        <Segmented
          items={[
            { key: 'holdings', label: 'Holdings', icon: 'layers' },
            { key: 'pnl', label: 'PnL', icon: 'stats-chart' },
          ]}
          value={tab}
          onChange={setTab}
        />

        {q.isPending && <ReportSkeleton />}
        {q.isError && <Text style={s.err}>Could not load portfolio: {(q.error as Error).message}</Text>}

        {p && (
          <Card accent={[C.lime, C.purple]} style={{ gap: 0, paddingVertical: 6 }}>
            {rows.map((h) => (
              <Row key={h.address} h={h} live={ticks[h.address]?.p ?? null} mode={tab} />
            ))}
            {rows.length === 0 && <Text style={s.subC}>No tokens above $10. Turn on "Show small balances".</Text>}
          </Card>
        )}

        {p && (
          <Card accent={[C.purple, C.lime]}>
            <ToggleRow icon="eye" color={C.lime} label="Show small balances" hint="Holdings under $10" value={small} onChange={setSmall} />
            <Text style={s.fine}>
              {p.hidden} spam or dust token{p.hidden === 1 ? '' : 's'} hidden (under $1, or unlisted with under $1K liquidity). Tap any token to run a
              risk check on it.
            </Text>
          </Card>
        )}
        <Attribution kind="onchain" />
      </ScrollView>
    </View>
  )
}

function Kpi({ label, value }: { label: string; value: number | null }) {
  const c = value == null ? C.sub : value >= 0 ? C.lime : C.danger
  return (
    <View style={s.kpi}>
      <Text style={s.kpiLabel}>{label}</Text>
      <Text style={[s.kpiValue, { color: c }]}>{value == null ? '—' : `${value >= 0 ? '+' : '−'}${fmtUsd(Math.abs(value))}`}</Text>
    </View>
  )
}

function Row({ h, live, mode }: { h: Holding; live: number | null; mode: Tab }) {
  const price = live ?? h.priceUsd
  const value = live != null && h.balance ? live * h.balance : h.valueUsd
  const up = (h.change24hPct ?? 0) >= 0
  const pnl = h.unrealizedPnlUsd
  return (
    <Pressable
      style={s.row}
      onPress={() => {
        tap()
        router.push({ pathname: '/token/[address]', params: { address: h.address } })
      }}
    >
      {h.image ? <Image source={{ uri: h.image }} style={s.img} /> : <View style={[s.img, s.imgPh]}><Text style={s.imgTxt}>{h.symbol.slice(0, 2)}</Text></View>}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.sym} numberOfLines={1}>
          {h.symbol}
        </Text>
        <Text style={s.small} numberOfLines={1}>
          {h.balance.toLocaleString('en-US', { maximumFractionDigits: 4 })} · {fmtUsd(price)}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={s.value}>{fmtUsd(value)}</Text>
        {mode === 'holdings' ? (
          <Text style={{ color: up ? C.lime : C.danger, fontWeight: '800', fontSize: 12 }}>{fmtPct(h.change24hPct)}</Text>
        ) : (
          <Text style={{ color: pnl == null ? C.sub : pnl >= 0 ? C.lime : C.danger, fontWeight: '800', fontSize: 12 }}>
            {pnl == null ? 'no trades' : `${pnl >= 0 ? '+' : '−'}${fmtUsd(Math.abs(pnl))}`}
          </Text>
        )}
      </View>
      <Ionicons name="shield-checkmark-outline" size={18} color={C.sub} />
    </Pressable>
  )
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: C.bg },
  center: { justifyContent: 'center', alignItems: 'center', gap: 12, padding: 28 },
  wrap: { padding: 16, gap: 12, paddingBottom: 40 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  h1t: { color: C.text, fontSize: 30, fontWeight: '900', letterSpacing: -0.6 },
  hero: { borderRadius: 24, padding: 18, gap: 6, borderWidth: 1, borderColor: '#7C3AED66' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  addr: { color: C.sub, fontWeight: '800' },
  total: { color: C.text, fontSize: 38, fontWeight: '900', letterSpacing: -1 },
  change: { fontWeight: '900', fontSize: 14 },
  kpis: { flexDirection: 'row', gap: 8, marginTop: 8 },
  kpi: { flex: 1, backgroundColor: '#00000040', borderRadius: 14, padding: 10, gap: 2 },
  kpiLabel: { color: C.sub, fontSize: 10.5 },
  kpiValue: { color: C.text, fontWeight: '900', fontSize: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.border },
  img: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.cardAlt },
  imgPh: { alignItems: 'center', justifyContent: 'center' },
  imgTxt: { color: C.sub, fontWeight: '900', fontSize: 11 },
  sym: { color: C.text, fontWeight: '900', fontSize: 15 },
  small: { color: C.sub, fontSize: 12 },
  value: { color: C.text, fontWeight: '900' },
  h1: { color: C.text, fontSize: 24, fontWeight: '900' },
  subC: { color: C.sub, textAlign: 'center', padding: 10 },
  fine: { color: C.sub, fontSize: 12, lineHeight: 17 },
  err: { color: C.danger },
})
