import { Ionicons } from '@expo/vector-icons'
import { useQuery } from '@tanstack/react-query'
import { LinearGradient } from 'expo-linear-gradient'
import { router, Stack } from 'expo-router'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Animated, Easing, FlatList, Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { walletError } from '@/features/scout/wallet-errors'
import { fetchLiveCoins } from '@/features/scout/api'
import { attributionPrefix, BrandLogo } from '@/features/scout/components/attribution'
import { GhostButton, GradientButton } from '@/features/scout/components/buttons'
import { toast } from '@/features/scout/components/toast'
import { fmtPct, fmtUsd, shortAddr } from '@/features/scout/format'
import { success, tap } from '@/features/scout/haptics'
import { onboardedStore } from '@/features/scout/prefs'
import { C, G, type Gradient } from '@/features/scout/theme'
import type { LiveCoin } from '@/features/scout/types'
import { useSignIn } from '@/features/scout/use-seeker'

// eslint-disable-next-line @typescript-eslint/no-require-imports
const LOGO = require('../../assets/images/logo.png')

const SLIDE_MS = 4200

const SLIDES: { icon: keyof typeof Ionicons.glyphMap; colors: Gradient; fg: string; title: string; body: string }[] = [
  { icon: 'scan', colors: G.lime, fg: C.onLime, title: 'Verdict before you ape', body: 'Scan a QR, share a link, or select any address in Telegram and tap "Seek token". A plain-language risk verdict in seconds.' },
  { icon: 'trending-up', colors: G.blue, fg: '#fff', title: 'Stocks next to your crypto', body: 'NVIDIA, Tesla, S&P 500 and gold as Solana tokens. See each one against its real price and its liquidity before you buy.' },
  { icon: 'notifications', colors: G.purple, fg: '#fff', title: 'A rug alarm in your pocket', body: 'Watch tokens. When liquidity drains or a target hits, your phone buzzes and one tap opens Sell.' },
  { icon: 'phone-portrait', colors: G.brand, fg: '#fff', title: 'Built for Seeker', body: 'Sign in with your wallet. Seeker Genesis Token holders unlock deep scans, .skr names and SKR perks.' },
]

function finish() {
  onboardedStore.set(true)
  router.replace('/')
}

/* ---------------- animated pieces ---------------- */

/** Slow drifting glow orbs in the three brand colors. */
function Orb({ color, size, x, y, delay }: { color: string; size: number; x: number; y: number; delay: number }) {
  const v = useRef(new Animated.Value(0)).current
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 6000, delay, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 6000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [v, delay])
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.16, 0.32] }),
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -30] }) }, { scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.15] }) }],
      }}
    />
  )
}

/** A coin logo that floats up through the hero, sways, and loops. Real CoinGecko image + 24h change. */
function CoinBubble({ coin, i, w, h }: { coin: LiveCoin; i: number; w: number; h: number }) {
  const v = useRef(new Animated.Value(0)).current
  const size = 40 + ((i * 13) % 26)
  const x = ((i * 97) % Math.max(1, w - size - 20)) + 10
  const dur = 9000 + ((i * 1733) % 6000)
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(v, { toValue: 1, duration: dur, delay: (i * 700) % dur, easing: Easing.linear, useNativeDriver: true }))
    loop.start()
    return () => loop.stop()
  }, [v, dur, i])
  const up = (coin.change24hPct ?? 0) >= 0
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: x,
        top: 0,
        alignItems: 'center',
        opacity: v.interpolate({ inputRange: [0, 0.12, 0.85, 1], outputRange: [0, 1, 1, 0] }),
        transform: [
          { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [h, -size - 20] }) },
          { translateX: v.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, 14, 0, -14, 0] }) },
        ],
      }}
    >
      <Image source={{ uri: coin.image }} style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: up ? '#B8FF2C88' : '#FF3D3D88' }} />
      <View style={[st.bubbleTag, { backgroundColor: up ? '#B8FF2C26' : '#FF3D3D26' }]}>
        <Text style={[st.bubbleText, { color: up ? C.lime : C.danger }]}>
          {coin.symbol} {fmtPct(coin.change24hPct)}
        </Text>
      </View>
    </Animated.View>
  )
}

/** SOL in the middle with a spinning gradient ring and a heartbeat pulse. */
function SolCore({ coin }: { coin?: LiveCoin }) {
  const spin = useRef(new Animated.Value(0)).current
  const pulse = useRef(new Animated.Value(0)).current
  useEffect(() => {
    const a = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 5000, easing: Easing.linear, useNativeDriver: true }))
    const b = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 900, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ]),
    )
    a.start()
    b.start()
    return () => {
      a.stop()
      b.stop()
    }
  }, [spin, pulse])
  return (
    <View style={st.coreWrap} pointerEvents="none">
      <Animated.View style={[st.ring, { transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }]}>
        <LinearGradient colors={[C.purple, C.blue, C.lime, C.purple]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <Animated.View style={[st.core, { transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) }] }]}>
        {coin ? <Image source={{ uri: coin.image }} style={{ width: 74, height: 74, borderRadius: 37 }} /> : <Image source={LOGO} style={{ width: 74, height: 74, borderRadius: 20 }} />}
      </Animated.View>
      {coin && (
        <View style={st.corePrice}>
          <Text style={st.corePriceText}>SOL {fmtUsd(coin.priceUsd)}</Text>
          <Text style={{ color: (coin.change24hPct ?? 0) >= 0 ? C.lime : C.danger, fontWeight: '900', fontSize: 12 }}>{fmtPct(coin.change24hPct)}</Text>
        </View>
      )}
    </View>
  )
}

/** Endless horizontal price ticker. */
function Ticker({ coins, width }: { coins: LiveCoin[]; width: number }) {
  const x = useRef(new Animated.Value(0)).current
  const rowW = Math.max(width, coins.length * 132)
  useEffect(() => {
    if (!coins.length) return
    x.setValue(0)
    const loop = Animated.loop(Animated.timing(x, { toValue: -rowW, duration: coins.length * 2600, easing: Easing.linear, useNativeDriver: true }))
    loop.start()
    return () => loop.stop()
  }, [coins.length, rowW, x])
  if (!coins.length) return null
  const row = (k: string) => (
    <View key={k} style={{ flexDirection: 'row', width: rowW }}>
      {coins.map((c) => (
        <View key={k + c.id} style={st.tick}>
          <Image source={{ uri: c.image }} style={{ width: 16, height: 16, borderRadius: 8 }} />
          <Text style={st.tickSym}>{c.symbol}</Text>
          <Text style={st.tickPrice}>{fmtUsd(c.priceUsd)}</Text>
          <Text style={{ color: (c.change24hPct ?? 0) >= 0 ? C.lime : C.danger, fontSize: 11, fontWeight: '800' }}>{fmtPct(c.change24hPct)}</Text>
        </View>
      ))}
    </View>
  )
  return (
    <View style={st.tickerWrap}>
      <Animated.View style={{ flexDirection: 'row', transform: [{ translateX: x }] }}>
        {row('a')}
        {row('b')}
      </Animated.View>
    </View>
  )
}

/** "Data powered by [CoinGecko]" with the official logo gently bobbing (position only, logo itself untouched). */
function FloatingGecko() {
  const v = useRef(new Animated.Value(0)).current
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [v])
  return (
    <View style={st.gecko}>
      <Text style={st.geckoText}>{attributionPrefix('price')}</Text>
      <Animated.View style={{ transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) }] }}>
        <BrandLogo kind="price" height={18} />
      </Animated.View>
    </View>
  )
}

/** Story-style progress segment that fills over SLIDE_MS for the active slide. */
function Progress({ active, done, runKey }: { active: boolean; done: boolean; runKey: number }) {
  const v = useRef(new Animated.Value(0)).current
  useEffect(() => {
    v.stopAnimation()
    if (active) {
      v.setValue(0)
      Animated.timing(v, { toValue: 1, duration: SLIDE_MS, easing: Easing.linear, useNativeDriver: false }).start()
    } else v.setValue(done ? 1 : 0)
  }, [active, done, runKey, v])
  return (
    <View style={st.seg}>
      <Animated.View style={[st.segFill, { width: v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
    </View>
  )
}

/* ---------------- screen ---------------- */

export default function Onboarding() {
  const insets = useSafeAreaInsets() // keep the buttons above the Android nav bar
  const { width, height } = useWindowDimensions()
  const heroH = Math.round(height * 0.36)
  const [page, setPage] = useState(0)
  const [runKey, setRunKey] = useState(0)
  const [paused, setPaused] = useState(false)
  const list = useRef<FlatList>(null)
  const signIn = useSignIn()
  const coins = useQuery({ queryKey: ['live-coins'], queryFn: fetchLiveCoins, staleTime: 60_000, refetchInterval: 60_000 })
  const sol = coins.data?.find((c) => c.id === 'solana')
  const floaters = useMemo(() => (coins.data ?? []).filter((c) => c.id !== 'solana').slice(0, 10), [coins.data])

  // Auto-advance; pauses while the user is touching the slides, loops back to the first.
  useEffect(() => {
    if (paused) return
    const t = setTimeout(() => {
      const next = (page + 1) % SLIDES.length
      list.current?.scrollToIndex({ index: next, animated: true })
      setPage(next)
      setRunKey((k) => k + 1)
    }, SLIDE_MS)
    return () => clearTimeout(t)
  }, [page, paused, runKey])

  return (
    <View style={st.fill}>
      <Stack.Screen options={{ headerShown: false }} />
      <LinearGradient colors={['#2A0B52', '#12071F', C.bg]} style={StyleSheet.absoluteFill} />
      <Orb color={C.purple} size={260} x={-80} y={40} delay={0} />
      <Orb color={C.blue} size={220} x={width - 150} y={140} delay={1500} />
      <Orb color={C.lime} size={160} x={width / 2 - 80} y={heroH - 40} delay={3000} />

      <View style={st.top}>
        <Image source={LOGO} style={st.logo} />
        <Text style={st.brand}>
          <Text style={{ color: C.lime }}>SolSeek</Text>
        </Text>
        <View style={st.livePill}>
          <View style={st.liveDot} />
          <Text style={st.liveText}>LIVE</Text>
        </View>
      </View>

      {/* Animated hero: floating meme coins + SOL core */}
      <View style={{ height: heroH }}>
        {floaters.map((c, i) => (
          <CoinBubble key={c.id} coin={c} i={i} w={width} h={heroH} />
        ))}
        <SolCore coin={sol} />
      </View>

      <Ticker coins={coins.data ?? []} width={width} />

      <View style={st.progress}>
        {SLIDES.map((_, i) => (
          <Progress key={i} active={i === page && !paused} done={i < page} runKey={runKey} />
        ))}
      </View>

      <FlatList
        ref={list}
        data={SLIDES}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScrollBeginDrag={() => setPaused(true)}
        onMomentumScrollEnd={(e) => {
          setPage(Math.round(e.nativeEvent.contentOffset.x / width))
          setPaused(false)
          setRunKey((k) => k + 1)
        }}
        getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
        keyExtractor={(i) => i.title}
        style={{ flexGrow: 0 }}
        renderItem={({ item }) => (
          <Pressable style={[st.slide, { width }]} onPressIn={() => setPaused(true)} onPressOut={() => setPaused(false)}>
            <LinearGradient colors={item.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.iconWrap}>
              <Ionicons name={item.icon} size={30} color={item.fg} />
            </LinearGradient>
            <Text style={st.title}>{item.title}</Text>
            <Text style={st.body}>{item.body}</Text>
          </Pressable>
        )}
      />

      <View style={[st.bottom, { paddingBottom: insets.bottom + 18 }]}>
        {signIn.isSuccess ? (
          <>
            <View style={st.done}>
              <Ionicons name="checkmark-circle" size={22} color={C.lime} />
              <Text style={st.doneText}>
                Signed in as {shortAddr(signIn.data.address)}
                {signIn.data.seeker ? ' · Seeker verified' : ''}
              </Text>
            </View>
            <GradientButton label="Start seeking" icon="arrow-forward" onPress={finish} />
          </>
        ) : (
          <>
            <GradientButton
              label="Connect wallet & sign in"
              icon="wallet"
              loading={signIn.isPending}
              onPress={() =>
                signIn.mutate(undefined, {
                  onSuccess: (r) => {
                    success()
                    toast(r.seeker ? 'Seeker verified' : 'Wallet connected', { body: 'Signed in with Solana. No SOL spent.' })
                  },
                  // Show the real reason (declined, wallet closed early, no internet...) instead of always 'cancelled'.
                  onError: (e) => toast('Sign-in did not finish', { kind: 'warn', body: walletError(e).message }),
                })
              }
            />
            <Text style={st.fine}>One wallet prompt. Free: signing a message costs no SOL.</Text>
            <GhostButton
              label="Explore without a wallet"
              onPress={() => {
                tap()
                finish()
              }}
            />
          </>
        )}
        <FloatingGecko />
      </View>
    </View>
  )
}

const st = StyleSheet.create({
  fill: { flex: 1, backgroundColor: C.bg },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 22, paddingTop: 50 },
  logo: { width: 34, height: 34, borderRadius: 10 },
  brand: { fontSize: 22, fontWeight: '900', flex: 1 },
  livePill: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 99, paddingHorizontal: 9, paddingVertical: 4, backgroundColor: '#B8FF2C1F', borderWidth: 1, borderColor: '#B8FF2C66' },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.lime },
  liveText: { color: C.lime, fontWeight: '900', fontSize: 10, letterSpacing: 1 },
  bubbleTag: { marginTop: 3, borderRadius: 99, paddingHorizontal: 6, paddingVertical: 1 },
  bubbleText: { fontSize: 9.5, fontWeight: '900' },
  coreWrap: { position: 'absolute', left: 0, right: 0, top: '22%', alignItems: 'center' },
  ring: { width: 112, height: 112, borderRadius: 56, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  core: { position: 'absolute', top: 6, width: 100, height: 100, borderRadius: 50, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },
  corePrice: { flexDirection: 'row', gap: 8, marginTop: 10, backgroundColor: '#00000066', borderRadius: 99, paddingHorizontal: 12, paddingVertical: 5 },
  corePriceText: { color: C.text, fontWeight: '900', fontSize: 12 },
  tickerWrap: { height: 30, overflow: 'hidden', borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#33204F88', backgroundColor: '#0A061499' },
  tick: { flexDirection: 'row', alignItems: 'center', gap: 5, width: 132, paddingHorizontal: 8, height: 30 },
  tickSym: { color: C.text, fontWeight: '900', fontSize: 11 },
  tickPrice: { color: C.sub, fontSize: 11 },
  progress: { flexDirection: 'row', gap: 6, paddingHorizontal: 24, marginTop: 16 },
  seg: { flex: 1, height: 4, borderRadius: 2, backgroundColor: C.border, overflow: 'hidden' },
  segFill: { height: 4, backgroundColor: C.lime },
  // Icon, title and text centered, in line with the Connect wallet button below.
  slide: { paddingHorizontal: 26, paddingTop: 14, gap: 10, alignItems: 'center' },
  iconWrap: { width: 58, height: 58, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  title: { color: C.text, fontSize: 27, fontWeight: '900', letterSpacing: -0.6, textAlign: 'center' },
  body: { color: C.sub, fontSize: 15, lineHeight: 21, textAlign: 'center' },
  bottom: { paddingHorizontal: 22, paddingBottom: 30, gap: 10, marginTop: 'auto' },
  fine: { color: C.sub, fontSize: 12, textAlign: 'center' },
  done: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  doneText: { color: C.text, fontWeight: '800' },
  gecko: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: 2 },
  geckoText: { color: C.sub, fontSize: 11 },
})
