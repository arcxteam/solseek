import { Ionicons } from '@expo/vector-icons'
import { LinearGradient } from 'expo-linear-gradient'
import { useEffect, useRef, useSyncExternalStore } from 'react'
import { Animated, Easing, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { C } from '../theme'

type Kind = 'success' | 'info' | 'warn' | 'error'
interface ToastMsg {
  id: number
  kind: Kind
  title: string
  body?: string
  icon?: keyof typeof Ionicons.glyphMap
  ms: number
}

let current: ToastMsg | null = null
const listeners = new Set<() => void>()
let seq = 0

/** Show a toast from anywhere (components, hooks, background-safe no-op if not mounted). */
export function toast(title: string, opts: { kind?: Kind; body?: string; icon?: keyof typeof Ionicons.glyphMap; ms?: number } = {}) {
  current = { id: ++seq, kind: opts.kind ?? 'success', title, body: opts.body, icon: opts.icon, ms: opts.ms ?? 2200 }
  listeners.forEach((l) => l())
}

const STYLE: Record<Kind, { colors: readonly [string, string]; fg: string; icon: keyof typeof Ionicons.glyphMap }> = {
  success: { colors: ['#D4FF5C', '#9BFF3A'], fg: C.onLime, icon: 'checkmark-circle' },
  info: { colors: ['#A78BFA', '#D4FF5C'], fg: '#fff', icon: 'information-circle' },
  warn: { colors: ['#FF9F1C', '#FF6A1F'], fg: '#1A1000', icon: 'warning' },
  error: { colors: ['#FF3D3D', '#7C3AED'], fg: '#fff', icon: 'close-circle' },
}

/** Mount once at the root. Slides down from the top with a spring, auto-hides. */
export function ToastHost() {
  const msg = useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => current,
  )
  const insets = useSafeAreaInsets()
  const y = useRef(new Animated.Value(-140)).current

  useEffect(() => {
    if (!msg) return
    y.setValue(-140)
    Animated.spring(y, { toValue: 0, useNativeDriver: true, speed: 16, bounciness: 9 }).start()
    const t = setTimeout(() => Animated.timing(y, { toValue: -140, duration: 260, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(), msg.ms)
    return () => clearTimeout(t)
  }, [msg, y])

  if (!msg) return null
  const st = STYLE[msg.kind]
  return (
    <Animated.View pointerEvents="none" style={[s.wrap, { top: insets.top + 8, transform: [{ translateY: y }] }]}>
      <LinearGradient colors={st.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.card}>
        <Ionicons name={msg.icon ?? st.icon} size={22} color={st.fg} />
        <View style={{ flex: 1 }}>
          <Text style={[s.title, { color: st.fg }]}>{msg.title}</Text>
          {msg.body && <Text style={[s.body, { color: st.fg }]}>{msg.body}</Text>}
        </View>
      </LinearGradient>
    </Animated.View>
  )
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', left: 14, right: 14, zIndex: 999, elevation: 20 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 14 },
  title: { fontWeight: '900', fontSize: 15 },
  body: { fontSize: 12, opacity: 0.85, marginTop: 1 },
})
