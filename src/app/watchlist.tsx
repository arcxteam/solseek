import { useQuery } from '@tanstack/react-query'
import { router, Stack } from 'expo-router'
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchQuotes } from '@/features/scout/api'
import { Attribution } from '@/features/scout/components/attribution'
import { fmtPct, fmtUsd } from '@/features/scout/format'
import { C } from '@/features/scout/theme'
import { removeWatch, useWatchlist } from '@/features/scout/watchlist'

export default function WatchlistScreen() {
  const list = useWatchlist()
  const quotes = useQuery({
    enabled: list.length > 0,
    queryKey: ['quotes', list.map((w) => w.address).join(',')],
    queryFn: () => fetchQuotes(list.map((w) => w.address)),
    refetchInterval: 60_000,
  })

  return (
    <ScrollView style={{ backgroundColor: C.bg }} contentContainerStyle={s.wrap}>
      <Stack.Screen options={{ title: 'Watchlist' }} />
      {list.length === 0 && <Text style={s.sub}>Nothing watched yet. Scan a token and tap 🔔 SeekMe.</Text>}
      {list.map((w) => {
        const q = quotes.data?.[w.address]
        const price = q?.priceUsd ?? w.lastPriceUsd ?? null
        const sinceAdd = price != null && w.addedPriceUsd ? ((price - w.addedPriceUsd) / w.addedPriceUsd) * 100 : null
        const liq = q?.liquidityUsd ?? w.lastLiquidityUsd ?? null
        const liqDrop = liq != null && w.baselineLiquidityUsd ? ((w.baselineLiquidityUsd - liq) / w.baselineLiquidityUsd) * 100 : null
        return (
          <Pressable key={w.address} style={s.row} onPress={() => router.push({ pathname: '/token/[address]', params: { address: w.address } })}>
            {w.imageUrl ? <Image source={{ uri: w.imageUrl }} style={s.img} /> : <View style={s.img} />}
            <View style={{ flex: 1 }}>
              <Text style={s.sym}>{w.symbol}</Text>
              <Text style={s.sub}>
                Liq {fmtUsd(liq)}
                {liqDrop != null && liqDrop > 5 ? ` (−${liqDrop.toFixed(0)}%)` : ''} · {w.liquidityDropPct >= 100 ? 'rug alarm off' : `alarm at −${w.liquidityDropPct}%`}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={s.price}>{fmtUsd(price)}</Text>
              <Text style={{ color: (sinceAdd ?? 0) >= 0 ? C.ok : C.danger, fontSize: 12 }}>{fmtPct(sinceAdd)} since added</Text>
            </View>
            <Pressable onPress={() => removeWatch(w.address)} hitSlop={10}>
              <Text style={s.x}>✕</Text>
            </Pressable>
          </Pressable>
        )
      })}
      {list.length > 0 && <Attribution />}
      <Text style={s.fine}>Checks every 60s while open, and about every 15 minutes in the background (Android limit).</Text>
    </ScrollView>
  )
}

const s = StyleSheet.create({
  wrap: { padding: 20, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderRadius: 14, padding: 12 },
  img: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.cardAlt },
  sym: { color: C.text, fontWeight: '800' },
  price: { color: C.text, fontWeight: '800' },
  sub: { color: C.sub, fontSize: 12 },
  x: { color: C.sub, fontSize: 16, paddingLeft: 6 },
  fine: { color: C.sub, fontSize: 11, textAlign: 'center', marginTop: 8 },
})
