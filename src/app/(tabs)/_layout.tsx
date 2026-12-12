import Ionicons from '@expo/vector-icons/Ionicons'
import { LinearGradient } from 'expo-linear-gradient'
import { Tabs } from 'expo-router/js-tabs'
import { type ReactNode, useEffect, useRef } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { MarketsPicker, ModeIcon } from '@/features/scout/components/markets-picker'
import { toast } from '@/features/scout/components/toast'
import { tap } from '@/features/scout/haptics'
import { marketPicker, useMarketMode } from '@/features/scout/prefs'
import { C } from '@/features/scout/theme'

type IconName = keyof typeof Ionicons.glyphMap

/** Seek · Wallet · Markets (center) · Portfolio · Settings. Wallet (incl. the template's Wallet actions) and Settings are template screens. */
const TABS: { name: string; title: string; on: IconName; off: IconName; hint: string }[] = [
  { name: 'index', title: 'Seek', on: 'scan', off: 'scan-outline', hint: 'Scan or paste any Solana token' },
  { name: 'wallet', title: 'Wallet', on: 'wallet', off: 'wallet-outline', hint: 'Balance, activity and wallet actions' },
  { name: 'markets', title: 'Markets', on: 'trending-up', off: 'trending-up-outline', hint: 'Crypto, stocks, ETFs and gold' },
  { name: 'portfolio', title: 'Portfolio', on: 'pie-chart', off: 'pie-chart-outline', hint: 'Your tokens, value and PnL' },
  { name: 'settings', title: 'Settings', on: 'settings', off: 'settings-outline', hint: 'Network and app info' },
]

/** Lime pill behind the active icon: springs in, with a soft glow. */
function Pill({ focused, children }: { focused: boolean; children: ReactNode }) {
  const v = useRef(new Animated.Value(focused ? 1 : 0)).current
  useEffect(() => {
    Animated.spring(v, { toValue: focused ? 1 : 0, useNativeDriver: true, speed: 18, bounciness: 10 }).start()
  }, [focused, v])
  return (
    <View style={st.iconBox}>
      <Animated.View style={[st.pill, { opacity: v, transform: [{ scaleX: v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }]}>
        <LinearGradient colors={['#D4FF5C', '#9BFF3A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <Animated.View style={{ transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) }] }}>{children}</Animated.View>
    </View>
  )
}

/** Markets icon follows the chosen mode: SOL mark for Crypto, arrow-up for Stocks, pie for ETFs, gem for Gold. */
function MarketsIcon({ focused, size }: { focused: boolean; size: number }) {
  const mode = useMarketMode()
  return (
    <Pill focused={focused}>
      <View style={{ opacity: focused || mode === 'crypto' ? 1 : 0.75 }}>
        <ModeIcon mode={mode} size={size - 4} color={focused ? C.onLime : C.sub} />
      </View>
    </Pill>
  )
}

export default function TabsLayout() {
  const last = useRef('index')
  // Android 3-button / gesture bar: lift the tab bar above it (it was hidden behind the nav bar on Xiaomi).
  const insets = useSafeAreaInsets()
  return (
    <>
      <Tabs
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: C.bg },
          tabBarActiveTintColor: C.lime,
          tabBarInactiveTintColor: C.sub,
          tabBarHideOnKeyboard: true,
          tabBarLabelStyle: { fontWeight: '800', fontSize: 10.5 },
          tabBarStyle: { backgroundColor: C.bg, borderTopColor: C.border, height: 62 + insets.bottom, paddingTop: 6, paddingBottom: Math.max(insets.bottom, 8) },
        }}
        screenListeners={({ route }) => ({
          tabPress: () => {
            if (route.name === 'markets' || last.current === route.name) return
            last.current = route.name
            tap()
            const t = TABS.find((x) => x.name === route.name)
            if (t) toast(t.title, { kind: 'success', body: t.hint, icon: t.on, ms: 1300 })
          },
        })}
      >
        {TABS.map((t) =>
          t.name === 'markets' ? (
            <Tabs.Screen
              key={t.name}
              name="markets"
              options={{ title: t.title, tabBarIcon: ({ focused, size }) => <MarketsIcon focused={focused} size={size} /> }}
              listeners={{
                // Tap or long-press Markets → pop-up with Crypto / Stocks / ETFs / Gold. Choosing one opens the tab.
                tabPress: (e) => {
                  e.preventDefault()
                  last.current = 'markets'
                  marketPicker.set(true)
                },
                tabLongPress: () => marketPicker.set(true),
              }}
            />
          ) : (
            <Tabs.Screen
              key={t.name}
              name={t.name}
              options={{
                title: t.title,
                tabBarIcon: ({ focused, size }) => (
                  <Pill focused={focused}>
                    <Ionicons name={focused ? t.on : t.off} size={size - 2} color={focused ? C.onLime : C.sub} />
                  </Pill>
                ),
              }}
            />
          ),
        )}
      </Tabs>
      <MarketsPicker />
    </>
  )
}

const st = StyleSheet.create({
  iconBox: { width: 50, height: 30, alignItems: 'center', justifyContent: 'center' },
  pill: {
    position: 'absolute',
    width: 50,
    height: 30,
    borderRadius: 15,
    overflow: 'hidden',
    shadowColor: '#B8FF2C',
    shadowOpacity: 0.6,
    shadowRadius: 10,
    elevation: 6,
  },
})
