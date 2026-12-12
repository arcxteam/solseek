import { Ionicons } from '@expo/vector-icons'
import { useQuery } from '@tanstack/react-query'
import * as Clipboard from 'expo-clipboard'
import { Stack, useLocalSearchParams } from 'expo-router'
import { type ComponentRef, useEffect, useRef, useState } from 'react'
import { Linking, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { fetchReport } from '@/features/scout/api'
import { Attribution } from '@/features/scout/components/attribution'
import { GhostButton, GradientButton } from '@/features/scout/components/buttons'
import { RiskCard } from '@/features/scout/components/risk-card'
import { Badge, Card, CardTitle, Segmented } from '@/features/scout/components/ui'
import { ReportSkeleton } from '@/features/scout/components/skeleton'
import { LiveNumber } from '@/features/scout/components/live-number'
import { PriceChart, timeLabel } from '@/features/scout/components/price-chart'
import { TradePanel } from '@/features/scout/components/trade-panel'
import { VerdictCard } from '@/features/scout/components/verdict-card'
import { WatchPanel } from '@/features/scout/components/watch-panel'
import { ageLabel, fmtPct, fmtUsd, shortAddr } from '@/features/scout/format'
import { failure, success, verdictHaptic } from '@/features/scout/haptics'
import { shareVerdictImage, useSignVerdict } from '@/features/scout/share-card'
import { C, G } from '@/features/scout/theme'
import { usePrefs } from '@/features/scout/prefs'
import { useSeekerSession } from '@/features/scout/use-seeker'
import { addRecent, useWatchlist } from '@/features/scout/watchlist'
import { useLivePrices } from '@/features/scout/use-live-prices'
import { toast } from '@/features/scout/components/toast'
import { useRefreshOnFocus } from '@/features/scout/use-refresh-on-focus'

type Panel = 'buy' | 'sell' | 'watch' | null

export default function TokenScreen() {
  const { address, action, refName, refSymbol, refPrice } = useLocalSearchParams<{ address: string; action?: string; refName?: string; refSymbol?: string; refPrice?: string }>()
  const ref = Number(refPrice) || null
  const { ticks, live } = useLivePrices(address ? [address] : [], { flushMs: 1500 })
  const insets = useSafeAreaInsets()
  const [scrubbing, setScrubbing] = useState(false)
  const [point, setPoint] = useState<{ price: number; time: number; changePct: number } | null>(null)
  const sk = useSeekerSession()
  const prefs = usePrefs()
  const seeker = prefs.deepScan ? sk : null
  const [tab, setTab] = useState<'overview' | 'holders' | 'pools'>('overview')
  const watching = useWatchlist().some((w) => w.address === address)
  const { width } = useWindowDimensions()
  const [panel, setPanel] = useState<Panel>(action === 'sell' ? 'sell' : action === 'buy' ? 'buy' : null)
  const [signed, setSigned] = useState<{ signer: string; signature: string } | null>(null)
  const [sharing, setSharing] = useState(false)
  const cardRef = useRef<ComponentRef<typeof View>>(null)
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null)
  const signVerdict = useSignVerdict()

  const q = useQuery({
    queryKey: ['report', address, !!seeker],
    queryFn: () => fetchReport(address, seeker?.token),
    refetchInterval: 30_000,
  })
  useRefreshOnFocus(q.refetch)
  const r = q.data && ticks[address]?.p != null ? { ...q.data, priceUsd: ticks[address].p } : q.data

  // Feel the verdict: warning buzz for risky tokens, success tick for clean ones (first load only).
  const felt = useRef<string | null>(null)
  useEffect(() => {
    if (!r || felt.current === r.address) return
    felt.current = r.address
    verdictHaptic(r.risk.level)
    addRecent({ address: r.address, symbol: r.symbol, name: r.name, imageUrl: r.imageUrl, riskLevel: r.risk.level, at: Date.now() })
  }, [r])

  useEffect(() => {
    if (action === 'sell' || action === 'buy') setPanel(action)
  }, [action])

  function open(p: Panel) {
    setPanel(p)
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 150)
  }

  async function share(sign: boolean) {
    if (!r) return
    setSharing(true)
    try {
      let sig = signed
      if (sign) {
        sig = await signVerdict(r)
        setSigned(sig)
        success()
        toast('Verdict signed', { body: 'Your wallet signature is on the card.', icon: 'finger-print' })
        await new Promise((res) => setTimeout(res, 250)) // let the signature line render before the screenshot
      }
      const how = await shareVerdictImage(cardRef, r, sig)
      if (how === 'image+clipboard') toast('Caption copied', { kind: 'info', body: 'Paste it under the image: verdict, link and app download.', icon: 'clipboard' })
    } catch {
      failure() // user cancelled the wallet prompt or the share sheet
    } finally {
      setSharing(false)
    }
  }

  if (q.isPending) {
    return (
      <View style={s.fill}>
        <Stack.Screen options={{ title: 'Seeking…' }} />
        <ReportSkeleton />
      </View>
    )
  }
  if (q.isError || !r) {
    return (
      <View style={[s.fill, s.center]}>
        <Ionicons name="cloud-offline" size={42} color={C.sub} />
        <Text style={s.err}>Could not load this token: {(q.error as Error)?.message}</Text>
        <GhostButton label="Retry" icon="refresh" onPress={() => q.refetch()} />
      </View>
    )
  }

  const up = (r.change24hPct ?? 0) >= 0
  const total1h = r.flow.buyVolume1hUsd + r.flow.sellVolume1hUsd
  const buyShare = total1h ? r.flow.buyVolume1hUsd / total1h : 0.5

  return (
    <View style={s.fill}>
      <Stack.Screen
        options={{
          title: r.symbol,
          headerStyle: { backgroundColor: C.bg },
          headerTintColor: C.text,
          headerRight: () => (
            <Pressable onPress={() => Clipboard.setStringAsync(r.address).then(() => { success(); toast('Address copied', { kind: 'info', icon: 'copy' }) })} hitSlop={10}>
              <Ionicons name="copy-outline" size={20} color={C.text} />
            </Pressable>
          ),
        }}
      />
      <ScrollView ref={scrollRef} scrollEnabled={!scrubbing} contentContainerStyle={s.wrap}>
        <VerdictCard ref={cardRef} report={r} signature={signed?.signature} signer={signed?.signer} />

        {ref != null && (
          <Card accent={[C.blue, C.lime]}>
            <CardTitle icon="business" color={C.blue} title={`Tokenized ${refSymbol ?? ''}`} right={<Badge label={live ? 'LIVE' : 'DELAYED'} color={live ? C.lime : C.sub} />} />
            <View style={s.rowBetween}>
              <View>
                <Text style={s.sub}>Reference ({refName})</Text>
                <Text style={s.refBig}>{fmtUsd(ref)}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={s.sub}>This token on Solana</Text>
                <Text style={s.refBig}>{fmtUsd(r.priceUsd)}</Text>
              </View>
            </View>
            {r.priceUsd != null && (
              <Text style={{ color: Math.abs((r.priceUsd / ref - 1) * 100) < 0.5 ? C.lime : C.warn, fontWeight: '900' }}>
                Premium {((r.priceUsd / ref - 1) * 100).toFixed(2)}% vs reference · liquidity {fmtUsd(r.liquidityUsd)}
              </Text>
            )}
            <Attribution kind="price" />
          </Card>
        )}

        <View style={s.shareRow}>
          <GhostButton label="Share verdict" icon="share-social" color={C.blue} onPress={() => share(false)} style={{ flex: 1 }} />
          <GhostButton label={signed ? 'Signed ✓' : 'Sign & share'} icon="finger-print" color={C.lime} onPress={() => share(true)} style={{ flex: 1 }} />
        </View>
        {sharing && <Text style={s.sub}>Opening wallet / share sheet…</Text>}

        <Segmented
          items={[
            { key: 'overview', label: 'Overview', icon: 'speedometer' },
            { key: 'holders', label: 'Holders', icon: 'people' },
            { key: 'pools', label: 'Pools', icon: 'water' },
          ]}
          value={tab}
          onChange={setTab}
        />

        {tab === 'overview' && (
          <>
            <Card accent={up ? [C.lime, C.blue] : [C.danger, C.purple]}>
              <CardTitle
                icon="analytics"
                color={up ? C.lime : C.danger}
                title="48h price"
                right={
                  point ? (
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={{ color: C.text, fontWeight: '900' }}>{fmtUsd(point.price)}</Text>
                      <Text style={{ color: point.changePct >= 0 ? C.ok : C.danger, fontSize: 11, fontWeight: '800' }}>
                        {fmtPct(point.changePct)} · {timeLabel(point.time)}
                      </Text>
                    </View>
                  ) : (
                    <LiveNumber value={r.priceUsd} style={{ color: up ? C.ok : C.danger, fontWeight: '900', fontSize: 15 }} />
                  )
                }
              />
              <PriceChart points={r.chart} width={width - 66} height={120} color={up ? C.lime : C.danger} onScrub={setScrubbing} onPoint={setPoint} />
              <Attribution />
            </Card>

            <RiskCard risk={r.risk} />

            <View style={s.grid}>
              <Stat icon="water" color={C.blue} label="Liquidity" value={fmtUsd(r.liquidityUsd)} />
              <Stat icon="bar-chart" color={C.lime} label="24h volume" value={fmtUsd(r.volume24hUsd)} />
              <Stat icon="pie-chart" color={C.purple} label="Market cap" value={fmtUsd(r.marketCapUsd ?? r.fdvUsd)} />
              <Stat icon="people" color={C.blue} label="Holders" value={r.holders.count?.toLocaleString() ?? '—'} />
              <Stat icon="podium" color={C.lime} label="Top 10 hold" value={r.holders.top10Pct != null ? `${r.holders.top10Pct.toFixed(1)}%` : '—'} />
              <Stat icon="time" color={C.purple} label="Oldest pool" value={ageLabel(r.pools.map((p) => p.createdAt).filter(Boolean).sort()[0] ?? null)} />
            </View>

            <Card accent={[C.lime, C.danger]}>
              <CardTitle icon="swap-vertical" color={C.blue} title="Last hour order flow" />
              <View style={s.bar}>
                <View style={{ flex: Math.max(buyShare, 0.02), backgroundColor: C.lime }} />
                <View style={{ flex: Math.max(1 - buyShare, 0.02), backgroundColor: C.danger }} />
              </View>
              <View style={s.rowBetween}>
                <Text style={{ color: C.lime, fontWeight: '800' }}>Bought {fmtUsd(r.flow.buyVolume1hUsd)}</Text>
                <Text style={{ color: C.danger, fontWeight: '800' }}>Sold {fmtUsd(r.flow.sellVolume1hUsd)}</Text>
              </View>
              <Text style={s.sub}>Biggest single sell in 24h: {fmtUsd(r.flow.largestSell24hUsd)}</Text>
              <Attribution />
            </Card>
          </>
        )}

        {tab === 'holders' && (
          <Card accent={[C.purple, C.blue]}>
            <CardTitle icon="people" color={C.purple} title="Top holders" right={r.deep ? <Badge label="SEEKER DEEP SCAN" color={C.lime} /> : undefined} />
            {r.holders.list.slice(0, r.deep ? 40 : 10).map((h) => (
              <Pressable key={h.address} style={s.holder} onPress={() => Linking.openURL(`https://solscan.io/account/${h.address}`)}>
                <Text style={s.rank}>#{h.rank}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={s.holderAddr} numberOfLines={1}>
                    {h.label ?? shortAddr(h.address)}
                  </Text>
                  {h.skr && <Text style={s.skr}>{h.skr.endsWith('.skr') ? h.skr : `${h.skr}.skr`}</Text>}
                </View>
                {r.deep && h.unrealizedPnlUsd != null && (
                  <Text style={{ color: h.unrealizedPnlUsd >= 0 ? C.ok : C.danger, fontSize: 12, fontWeight: '700' }}>{fmtUsd(h.unrealizedPnlUsd)} PnL</Text>
                )}
                <View style={s.pctWrap}>
                  <View style={[s.pctFill, { width: `${Math.min(100, (h.pct ?? 0) * 2)}%` }]} />
                  <Text style={s.pct}>{h.pct != null ? `${h.pct.toFixed(2)}%` : '—'}</Text>
                </View>
              </Pressable>
            ))}
            {r.holders.list.length === 0 && <Text style={s.sub}>Holder data unavailable for this token.</Text>}
            {!r.deep && <Text style={s.sub}>Sign in with a Seeker to see the top 40 with PnL and .skr names.</Text>}
            <Attribution />
          </Card>
        )}

        {tab === 'pools' && (
          <Card accent={[C.blue, C.lime]}>
            <CardTitle icon="water" color={C.blue} title="Pools" />
            {r.pools.map((p) => (
              <View key={p.address} style={s.pool}>
                <View style={{ flex: 1 }}>
                  <Text style={s.poolName}>{p.name}</Text>
                  <Text style={s.sub}>
                    {p.dex} · age {ageLabel(p.createdAt)}
                  </Text>
                </View>
                <Text style={s.poolLiq}>{fmtUsd(p.liquidityUsd)}</Text>
              </View>
            ))}
            {r.pools.length === 0 && <Text style={s.sub}>No pools found.</Text>}
            <Attribution />
          </Card>
        )}

        {panel === 'watch' && <WatchPanel report={r} onClose={() => setPanel(null)} />}
        {(panel === 'buy' || panel === 'sell') && <TradePanel report={r} mode={panel} onClose={() => setPanel(null)} />}
        <View style={{ height: 110 + insets.bottom }} />
      </ScrollView>

      {/* Sticky action bar */}
      {/* Sits above the Android nav bar (3-button or gesture) on every phone. */}
      <View style={[s.actions, { paddingBottom: insets.bottom + 12 }]}>
        <GhostButton label="SeekMe" shake icon={watching ? 'notifications' : 'notifications-outline'} color={watching ? C.accent : C.text} onPress={() => open('watch')} style={{ flex: 1, paddingHorizontal: 8 }} />
        <GradientButton label="Bull" icon="flash" colors={G.buy} onPress={() => open('buy')} style={{ flex: 1 }} />
        <GradientButton label="Bear" icon="trending-down" colors={G.sell} textColor="#fff" onPress={() => open('sell')} style={{ flex: 1 }} />
      </View>
    </View>
  )
}

function Stat({ icon, label, value, color = C.purple }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string; color?: string }) {
  return (
    <View style={s.stat}>
      <View style={[s.statIcon, { backgroundColor: `${color}1F` }]}>
        <Ionicons name={icon} size={15} color={color} />
      </View>
      <Text style={s.statLabel}>{label}</Text>
      <Text style={s.statValue}>{value}</Text>
    </View>
  )
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: C.bg },
  center: { justifyContent: 'center', alignItems: 'center', gap: 14, padding: 24 },
  wrap: { padding: 16, gap: 14 },
  shareRow: { flexDirection: 'row', gap: 10 },
  refBig: { color: C.text, fontSize: 20, fontWeight: '900' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  card: { backgroundColor: C.card, borderRadius: 20, padding: 16, gap: 10, borderWidth: 1, borderColor: C.border },
  h2: { color: C.text, fontSize: 16, fontWeight: '900' },
  // 2 × 3 grid that fills the width evenly (was 3-per-row widths that wrapped to 2 and hugged the left).
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  stat: { backgroundColor: C.card, borderRadius: 16, padding: 12, width: '48.5%', gap: 3, borderWidth: 1, borderColor: C.border },
  statIcon: { width: 26, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginBottom: 2 },
  statLabel: { color: C.sub, fontSize: 11 },
  statValue: { color: C.text, fontSize: 15, fontWeight: '900' },
  bar: { flexDirection: 'row', height: 12, borderRadius: 6, overflow: 'hidden', gap: 2 },
  seekerTag: { color: C.accent2, fontWeight: '800', fontSize: 12 },
  holder: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5 },
  rank: { color: C.sub, width: 30, fontWeight: '700' },
  holderAddr: { color: C.text, fontWeight: '700' },
  skr: { color: C.accent, fontSize: 11, fontWeight: '700' },
  pctWrap: { width: 78, height: 22, borderRadius: 6, backgroundColor: C.cardAlt, justifyContent: 'center', overflow: 'hidden' },
  pctFill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#7C3AED66' },
  pct: { color: C.text, fontWeight: '800', fontSize: 12, textAlign: 'center' },
  pool: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  poolName: { color: C.text, fontWeight: '800' },
  poolLiq: { color: C.text, fontWeight: '900' },
  actions: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: 8,
    padding: 12,
    backgroundColor: '#0A0614F2',
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  sub: { color: C.sub, fontSize: 13 },
  err: { color: C.danger, textAlign: 'center' },
})
