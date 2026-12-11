import { Ionicons } from '@expo/vector-icons'
import { LinearGradient } from 'expo-linear-gradient'
import { router } from 'expo-router'
import { useEffect, useRef } from 'react'
import { Animated, Easing, Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { success, tap } from '../haptics'
import { type MarketMode, marketModeStore, marketPicker, useMarketMode, useMarketPickerOpen } from '../prefs'
import { C } from '../theme'
import { toast } from './toast'

// eslint-disable-next-line @typescript-eslint/no-require-imports
export const SOL_MARK = require('../../../../assets/images/sol.png')

type IconName = keyof typeof Ionicons.glyphMap

export const MODES: { key: MarketMode; label: string; hint: string; icon: IconName | 'sol' }[] = [
  { key: 'crypto', label: 'Crypto', hint: 'Solana tokens, live', icon: 'sol' },
  { key: 'stock', label: 'Stocks', hint: 'NVIDIA, Tesla, SpaceX…', icon: 'trending-up' },
  { key: 'etf', label: 'ETFs', hint: 'S&P 500, Nasdaq…', icon: 'pie-chart' },
  { key: 'commodity', label: 'Gold', hint: 'Gold, silver', icon: 'diamond' },
]

/** The icon of a market mode: the SOL mark for Crypto, an Ionicon for the rest. */
export function ModeIcon({ mode, size, color }: { mode: MarketMode; size: number; color: string }) {
  const m = MODES.find((x) => x.key === mode) ?? MODES[0]
  if (m.icon === 'sol') return <Image source={SOL_MARK} style={{ width: size, height: size }} resizeMode="contain" />
  return <Ionicons name={m.icon} size={size} color={color} />
}

export function chooseMarket(mode: MarketMode) {
  marketModeStore.set(mode)
  marketPicker.set(false)
  success()
  const m = MODES.find((x) => x.key === mode)
  toast(`Markets · ${m?.label}`, { body: m?.hint, ms: 1300 })
  router.navigate('/markets')
}

/** One option bubble. Pops in with a staggered spring ("blip"). */
function Option({ i, open, mode, active }: { i: number; open: boolean; mode: (typeof MODES)[number]; active: boolean }) {
  const v = useRef(new Animated.Value(0)).current
  useEffect(() => {
    if (open) {
      v.setValue(0)
      Animated.sequence([Animated.delay(i * 55), Animated.spring(v, { toValue: 1, useNativeDriver: true, speed: 20, bounciness: 14 })]).start()
    }
  }, [open, i, v])
  return (
    <Animated.View
      style={{
        opacity: v,
        transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }, { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [26, 0] }) }],
      }}
    >
      <Pressable onPress={() => chooseMarket(mode.key)} accessibilityRole="button" accessibilityLabel={`Markets: ${mode.label}`}>
        {active ? (
          <LinearGradient colors={['#D4FF5C', '#9BFF3A']} style={st.opt}>
            <ModeIcon mode={mode.key} size={26} color={C.onLime} />
            <Text style={[st.optLabel, { color: C.onLime }]}>{mode.label}</Text>
          </LinearGradient>
        ) : (
          <View style={[st.opt, st.optOff]}>
            <ModeIcon mode={mode.key} size={26} color={C.lime} />
            <Text style={st.optLabel}>{mode.label}</Text>
          </View>
        )}
      </Pressable>
    </Animated.View>
  )
}

/**
 * Pop-up above the tab bar, opened by tapping (or long-pressing) the Markets tab.
 * Mount once inside the tabs layout.
 */
export function MarketsPicker() {
  const open = useMarketPickerOpen()
  const mode = useMarketMode()
  const insets = useSafeAreaInsets()
  const card = useRef(new Animated.Value(0)).current
  useEffect(() => {
    if (open) tap()
    Animated.spring(card, { toValue: open ? 1 : 0, useNativeDriver: true, speed: 22, bounciness: 8 }).start()
  }, [open, card])

  return (
    <Modal transparent visible={open} animationType="fade" onRequestClose={() => marketPicker.set(false)} statusBarTranslucent>
      <Pressable style={st.backdrop} onPress={() => marketPicker.set(false)}>
        <Animated.View
          style={[
            st.sheet,
            { bottom: insets.bottom + 82, transform: [{ scale: card.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] },
          ]}
        >
          <Pressable>
            <Text style={st.title}>Markets</Text>
            <View style={st.row}>
              {MODES.map((m, i) => (
                <Option key={m.key} i={i} open={open} mode={m} active={m.key === mode} />
              ))}
            </View>
          </Pressable>
        </Animated.View>
        <View style={[st.caret, { bottom: insets.bottom + 74 }]} />
      </Pressable>
    </Modal>
  )
}

const st = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#0A061499' },
  sheet: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: C.card,
    borderRadius: 24,
    padding: 14,
    borderWidth: 1,
    borderColor: '#B8FF2C55',
    shadowColor: '#B8FF2C',
    shadowOpacity: 0.35,
    shadowRadius: 18,
    elevation: 14,
  },
  title: { color: C.sub, fontWeight: '900', fontSize: 11, letterSpacing: 1.2, textAlign: 'center', marginBottom: 10 },
  row: { flexDirection: 'row', gap: 10 },
  opt: { width: 70, height: 74, borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 6 },
  optOff: { backgroundColor: C.cardAlt, borderWidth: 1, borderColor: C.border },
  optLabel: { color: C.text, fontWeight: '900', fontSize: 12 },
  caret: { position: 'absolute', alignSelf: 'center', width: 16, height: 16, backgroundColor: C.card, transform: [{ rotate: '45deg' }], borderRightWidth: 1, borderBottomWidth: 1, borderColor: '#B8FF2C55' },
})
