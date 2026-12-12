import { LinearGradient } from 'expo-linear-gradient'
import { useCallback, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { CryptoList } from '@/features/scout/components/crypto-list'
import { MODES, ModeIcon } from '@/features/scout/components/markets-picker'
import { StocksList } from '@/features/scout/components/stocks-list'
import { Segmented } from '@/features/scout/components/ui'
import { marketModeStore, type MarketMode, useMarketMode } from '@/features/scout/prefs'
import { C } from '@/features/scout/theme'

const TITLE: Record<MarketMode, { a: string; b: string; tag: string }> = {
  crypto: { a: 'Crypto', b: 'on Solana', tag: 'Top tokens, trending and brand-new pools. Every token opens its risk verdict.' },
  stock: { a: 'Stocks', b: 'on Solana', tag: 'Tokenized stocks priced against the real share. Go Bull with SOL through your wallet.' },
  etf: { a: 'ETFs', b: 'on Solana', tag: 'Tokenized index funds, priced against the real fund.' },
  commodity: { a: 'Gold', b: 'on Solana', tag: 'Tokenized gold and silver, priced against spot.' },
}

/** Markets tab: Crypto · Stocks · ETFs · Gold. Mode comes from the tab pop-up or the switch below. */
export default function MarketsTab() {
  const insets = useSafeAreaInsets()
  const mode = useMarketMode()
  const [live, setLive] = useState(false)
  const onLive = useCallback((v: boolean) => setLive(v), [])
  const t = TITLE[mode]

  return (
    <ScrollView style={{ backgroundColor: C.bg }} contentContainerStyle={[s.wrap, { paddingTop: insets.top + 12 }]}>
      <LinearGradient colors={['#2A0B52', '#0A061400']} style={s.glow} pointerEvents="none" />
      <View style={s.header}>
        <ModeIcon mode={mode} size={30} color={C.lime} />
        <Text style={s.h1}>
          {t.a} <Text style={{ color: C.lime }}>{t.b}</Text>
        </Text>
        <View style={[s.livePill, !live && { borderColor: C.border, backgroundColor: C.card }]}>
          <View style={[s.liveDot, { backgroundColor: live ? C.lime : C.sub }]} />
          <Text style={[s.liveText, { color: live ? C.lime : C.sub }]}>{live ? 'LIVE' : 'DELAYED'}</Text>
        </View>
      </View>
      <Text style={s.tag}>{t.tag}</Text>

      <Segmented
        items={MODES.map((m) => ({ key: m.key, label: m.label }))}
        value={mode}
        onChange={(v) => marketModeStore.set(v)}
      />

      {mode === 'crypto' ? <CryptoList onLive={onLive} /> : <StocksList filter={mode} onLive={onLive} />}
    </ScrollView>
  )
}

const s = StyleSheet.create({
  wrap: { padding: 18, gap: 12, paddingBottom: 48 },
  glow: { position: 'absolute', top: 0, left: 0, right: 0, height: 300 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  h1: { color: C.text, fontSize: 27, fontWeight: '900', letterSpacing: -0.6, flex: 1 },
  tag: { color: C.sub, fontSize: 14, lineHeight: 19, marginTop: -4 },
  livePill: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 99, paddingHorizontal: 9, paddingVertical: 4, backgroundColor: '#B8FF2C1F', borderWidth: 1, borderColor: '#B8FF2C66' },
  liveDot: { width: 7, height: 7, borderRadius: 4 },
  liveText: { fontWeight: '900', fontSize: 10, letterSpacing: 1 },
})
