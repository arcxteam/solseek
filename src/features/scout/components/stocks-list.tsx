import { Ionicons } from '@expo/vector-icons'
import { useQuery } from '@tanstack/react-query'
import { LinearGradient } from 'expo-linear-gradient'
import { router } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { Image, Pressable, StyleSheet, Text, View } from 'react-native'
import { fetchStocks } from '../api'
import { fmtPct, fmtUsd } from '../format'
import { tap } from '../haptics'
import { C, G } from '../theme'
import type { StockAsset, StockToken } from '../types'
import { useLivePrices } from '../use-live-prices'
import { useRefreshOnFocus, useScreenFocused } from '../use-refresh-on-focus'
import { LiveNumber } from './live-number'
import { Attribution } from './attribution'
import { ReportSkeleton } from './skeleton'
import { Badge, Card } from './ui'

export type StockFilter = 'stock' | 'etf' | 'commodity'

/** Premium/discount of the onchain token vs the real-world reference price. */
function premiumBadge(p: number | null) {
  if (p == null) return { label: '—', color: C.sub }
  const a = Math.abs(p)
  if (a < 0.5) return { label: `${p >= 0 ? '+' : ''}${p.toFixed(2)}% · fair`, color: C.lime }
  if (a < 2) return { label: `${p >= 0 ? '+' : ''}${p.toFixed(2)}%`, color: C.warn }
  return { label: `${p >= 0 ? '+' : ''}${p.toFixed(1)}% off-peg`, color: C.danger }
}

function liqLabel(l: number | null) {
  if (l == null) return { t: 'No pool', c: C.danger }
  if (l >= 1_000_000) return { t: `Deep · ${fmtUsd(l)}`, c: C.lime }
  if (l >= 50_000) return { t: `OK · ${fmtUsd(l)}`, c: C.blue }
  return { t: `Thin · ${fmtUsd(l)}`, c: C.warn }
}

/** Tokenized stocks / ETFs / gold on Solana (Markets tab when mode = Stocks, ETFs or Gold). */
export function StocksList({ filter, onLive }: { filter: StockFilter; onLive?: (live: boolean) => void }) {
  const [open, setOpen] = useState<string | null>(null)
  const q = useQuery({ queryKey: ['stocks'], queryFn: fetchStocks, staleTime: 60_000, refetchInterval: 120_000 })
  const assets = useMemo(() => (q.data ?? []).filter((a) => a.type === filter), [q.data, filter])
  const focused = useScreenFocused()
  useRefreshOnFocus(q.refetch)
  const { ticks, live } = useLivePrices(assets.map((a) => a.best).filter((x): x is string => !!x), { flushMs: 5000, enabled: focused })
  useEffect(() => onLive?.(live), [live, onLive])

  return (
    <View style={{ gap: 12 }}>
      {q.isPending && <ReportSkeleton />}
      {q.isError && <Text style={s.err}>Could not load tokenized assets: {(q.error as Error).message}</Text>}
      {assets.map((a) => (
        <AssetCard key={a.id} a={a} open={open === a.id} onToggle={() => setOpen(open === a.id ? null : a.id)} liveP={a.best ? ticks[a.best]?.p ?? null : null} />
      ))}
      {q.isSuccess && assets.length === 0 && <Text style={s.sub}>No Solana tokens for this category right now.</Text>}
      <View style={s.explain}>
        <Ionicons name="information-circle" size={16} color={C.blue} />
        <Text style={s.explainText}>
          Premium = onchain token price vs the asset's reference price. "Fair" is within ±0.5%. Thin liquidity means bigger slippage. Tokenized
          stocks may not be available in every country, so check the issuer's terms.
        </Text>
      </View>
      <Attribution kind="price" />
      <Attribution kind="onchain" />
    </View>
  )
}

function AssetCard({ a, open, onToggle, liveP }: { a: StockAsset; open: boolean; onToggle: () => void; liveP: number | null }) {
  const best = a.tokens.find((t) => t.address === a.best) ?? a.tokens[0]
  const bestPrice = liveP ?? best?.priceUsd ?? null
  const prem = premiumBadge(bestPrice != null && a.referencePriceUsd ? (bestPrice / a.referencePriceUsd - 1) * 100 : best?.premiumPct ?? null)
  const up = (a.change24hPct ?? 0) >= 0
  return (
    <Card accent={up ? [C.lime, C.blue] : [C.danger, C.purple]}>
      <Pressable
        style={s.assetRow}
        onPress={() => {
          tap()
          onToggle()
        }}
      >
        {a.image ? <Image source={{ uri: a.image }} style={s.logo} /> : <View style={s.logo} />}
        <View style={{ flex: 1 }}>
          <Text style={s.sym}>{a.symbol}</Text>
          <Text style={s.name} numberOfLines={1}>
            {a.name}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={s.ref}>{fmtUsd(a.referencePriceUsd)}</Text>
          <Text style={{ color: up ? C.lime : C.danger, fontWeight: '800', fontSize: 12 }}>{fmtPct(a.change24hPct)} 24h</Text>
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={C.sub} />
      </Pressable>

      <View style={s.bestRow}>
        <Badge label={`${a.tokens.length} ON SOLANA`} color={C.purple} />
        <Badge label={prem.label.toUpperCase()} color={prem.color} />
        {best && <Badge label={liqLabel(best.liquidityUsd).t.toUpperCase()} color={liqLabel(best.liquidityUsd).c} />}
      </View>

      {open &&
        a.tokens.map((t) => (
          <TokenRow key={t.address} t={t} a={a} isBest={t.address === a.best} />
        ))}
      {!open && best && (
        <TokenRow t={{ ...best, priceUsd: bestPrice }} a={a} isBest />
      )}
    </Card>
  )
}

function TokenRow({ t, a, isBest }: { t: StockToken; a: StockAsset; isBest: boolean }) {
  const prem = premiumBadge(t.priceUsd != null && a.referencePriceUsd ? (t.priceUsd / a.referencePriceUsd - 1) * 100 : t.premiumPct)
  const liq = liqLabel(t.liquidityUsd)
  return (
    <Pressable
      style={[s.tok, isBest && { borderColor: '#B8FF2C55' }]}
      onPress={() => {
        tap()
        router.push({
          pathname: '/token/[address]',
          params: { address: t.address, refName: a.name, refSymbol: a.symbol, refPrice: String(a.referencePriceUsd ?? '') },
        })
      }}
    >
      {t.image ? <Image source={{ uri: t.image }} style={s.tokImg} /> : <View style={s.tokImg} />}
      <View style={{ flex: 1 }}>
        <Text style={s.tokSym}>
          {t.symbol} {isBest && <Text style={{ color: C.lime, fontSize: 11 }}>★ best liquidity</Text>}
        </Text>
        <Text style={s.tokIssuer}>{t.issuer}</Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <LiveNumber value={t.priceUsd} style={s.tokPrice} />
        <Text style={{ color: prem.color, fontSize: 11, fontWeight: '800' }}>{prem.label}</Text>
        <Text style={{ color: liq.c, fontSize: 10 }}>{liq.t}</Text>
      </View>
      <LinearGradient colors={G.lime} style={s.buy}>
        <Text style={s.buyText}>Bull</Text>
      </LinearGradient>
    </Pressable>
  )
}

const s = StyleSheet.create({
  wrap: { padding: 18, gap: 12, paddingBottom: 48 },
  glow: { position: 'absolute', top: 0, left: 0, right: 0, height: 300 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  h1: { color: C.text, fontSize: 30, fontWeight: '900', letterSpacing: -0.6 },
  tag: { color: C.sub, fontSize: 14, lineHeight: 19, marginTop: -4 },
  livePill: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 99, paddingHorizontal: 9, paddingVertical: 4, backgroundColor: '#B8FF2C1F', borderWidth: 1, borderColor: '#B8FF2C66' },
  liveDot: { width: 7, height: 7, borderRadius: 4 },
  liveText: { fontWeight: '900', fontSize: 10, letterSpacing: 1 },
  assetRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logo: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.cardAlt },
  sym: { color: C.text, fontWeight: '900', fontSize: 17 },
  name: { color: C.sub, fontSize: 12 },
  ref: { color: C.text, fontWeight: '900', fontSize: 16 },
  bestRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  tok: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.cardAlt, borderRadius: 14, padding: 10, borderWidth: 1, borderColor: C.border },
  tokImg: { width: 30, height: 30, borderRadius: 15, backgroundColor: C.card },
  tokSym: { color: C.text, fontWeight: '900' },
  tokIssuer: { color: C.sub, fontSize: 11 },
  tokPrice: { color: C.text, fontWeight: '900', fontSize: 14 },
  buy: { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, marginLeft: 4 },
  buyText: { color: C.onLime, fontWeight: '900', fontSize: 12 },
  explain: { flexDirection: 'row', gap: 8, backgroundColor: C.card, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: C.border },
  explainText: { color: C.sub, fontSize: 12, lineHeight: 17, flex: 1 },
  sub: { color: C.sub },
  err: { color: C.danger },
})
