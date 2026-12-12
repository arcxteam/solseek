import { useQuery } from '@tanstack/react-query'
import { LinearGradient } from 'expo-linear-gradient'
import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { Image, Pressable, StyleSheet, Text, View } from 'react-native'
import { fetchCrypto } from '../api'
import { ageLabel, fmtPct, fmtUsd } from '../format'
import { tap } from '../haptics'
import { C, G } from '../theme'
import type { CryptoList as ListKey, CryptoRow } from '../types'
import { useLivePrices } from '../use-live-prices'
import { useRefreshOnFocus, useScreenFocused } from '../use-refresh-on-focus'
import { LiveNumber } from './live-number'
import { Attribution } from './attribution'
import { ReportSkeleton } from './skeleton'
import { Badge, Card, Segmented } from './ui'

function liq(l: number | null) {
  if (l == null) return { t: 'NO POOL', c: C.danger }
  if (l >= 1_000_000) return { t: `DEEP ${fmtUsd(l)}`, c: C.lime }
  if (l >= 50_000) return { t: `LIQ ${fmtUsd(l)}`, c: C.blue }
  return { t: `THIN ${fmtUsd(l)}`, c: C.orange }
}

/**
 * Solana crypto markets (Markets tab when mode = Crypto).
 *   Top Solana → SOL, JUP, SKR, BONK, WIF, TRUMP, PENGU, PUMP, MET, RAY
 *   Trending   → GeckoTerminal trending pools on Solana
 *   New        → newest pools (highest rug risk; every row opens the full risk verdict)
 * Tap a row → full SolSeek verdict with SeekMe / Bull / Bear. "Bull" opens the buy sheet directly.
 * Prices tick live: socket ticks are buffered and drawn every 5s with rolling digits (paused when hidden).
 */
export function CryptoList({ onLive }: { onLive?: (live: boolean) => void }) {
  const [list, setList] = useState<ListKey>('majors')
  const q = useQuery({ queryKey: ['crypto', list], queryFn: () => fetchCrypto(list), staleTime: 15_000, refetchInterval: list === 'new' ? 20_000 : 45_000 })
  const rows = q.data ?? []
  const focused = useScreenFocused()
  useRefreshOnFocus(q.refetch)
  const { ticks, live } = useLivePrices(rows.slice(0, 30).map((r) => r.address), { flushMs: 5000, enabled: focused })
  useEffect(() => onLive?.(live), [live, onLive])

  return (
    <View style={{ gap: 12 }}>
      <Segmented
        items={[
          { key: 'majors', label: 'Top Solana', icon: 'star' },
          { key: 'trending', label: 'Trending', icon: 'flame' },
          { key: 'new', label: 'New', icon: 'sparkles' },
        ]}
        value={list}
        onChange={setList}
      />
      {list === 'new' && (
        <Card accent={[C.orange, C.danger]}>
          <Text style={s.warnText}>New pools are where most rugs happen. Open one to see its SolSeek risk verdict before you buy.</Text>
        </Card>
      )}
      {q.isPending && <ReportSkeleton />}
      {q.isError && <Text style={s.err}>Could not load markets: {(q.error as Error).message}</Text>}

      <Card accent={[C.purple, C.lime]} style={{ gap: 0, paddingVertical: 6 }}>
        {rows.map((r, i) => (
          <Row key={r.address} r={r} rank={i + 1} list={list} live={ticks[r.address]?.p ?? null} />
        ))}
        {q.isSuccess && rows.length === 0 && <Text style={s.sub}>Nothing here right now.</Text>}
      </Card>
      <Attribution kind="onchain" />
    </View>
  )
}

function Row({ r, rank, list, live }: { r: CryptoRow; rank: number; list: ListKey; live: number | null }) {
  const price = live ?? r.priceUsd
  const up = (r.change24hPct ?? 0) >= 0
  const l = liq(r.liquidityUsd)
  const open = (action?: 'buy') => {
    tap()
    router.push({ pathname: '/token/[address]', params: { address: r.address, ...(action ? { action } : {}) } })
  }
  return (
    <Pressable style={s.row} onPress={() => open()}>
      <Text style={s.rank}>{rank}</Text>
      {r.image ? <Image source={{ uri: r.image }} style={s.img} /> : <View style={[s.img, s.imgPh]}><Text style={s.imgTxt}>{r.symbol.slice(0, 2)}</Text></View>}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.sym} numberOfLines={1}>
          {r.symbol}
        </Text>
        <View style={s.meta}>
          <Badge label={l.t} color={l.c} />
          {list !== 'majors' && r.poolCreatedAt && <Text style={s.age}>{ageLabel(r.poolCreatedAt)}</Text>}
        </View>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <LiveNumber value={price} style={s.price} />
        <Text style={{ color: up ? C.lime : C.danger, fontWeight: '800', fontSize: 12 }}>{fmtPct(r.change24hPct)}</Text>
      </View>
      <Pressable onPress={() => open('buy')} hitSlop={6}>
        <LinearGradient colors={G.lime} style={s.buy}>
          <Text style={s.buyText}>Bull</Text>
        </LinearGradient>
      </Pressable>
    </Pressable>
  )
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.border },
  rank: { color: C.sub, width: 18, fontWeight: '800', fontSize: 12 },
  img: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.cardAlt },
  imgPh: { alignItems: 'center', justifyContent: 'center' },
  imgTxt: { color: C.sub, fontWeight: '900', fontSize: 11 },
  sym: { color: C.text, fontWeight: '900', fontSize: 15 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 },
  age: { color: C.sub, fontSize: 11 },
  price: { color: C.text, fontWeight: '900', fontSize: 14 },
  buy: { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  buyText: { color: C.onLime, fontWeight: '900', fontSize: 12 },
  warnText: { color: C.text, fontSize: 13, lineHeight: 18 },
  sub: { color: C.sub, padding: 10 },
  err: { color: C.danger },
})
