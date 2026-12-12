import { Ionicons } from '@expo/vector-icons'
import { LinearGradient } from 'expo-linear-gradient'
import { type ReactNode, useEffect, useRef } from 'react'
import { ActivityIndicator, Animated, Easing, Pressable, StyleSheet, Text, type ViewStyle } from 'react-native'
import { tap } from '../haptics'
import { C, G, type Gradient } from '../theme'

interface Props {
  label: string
  onPress: () => void
  icon?: keyof typeof Ionicons.glyphMap
  colors?: Gradient
  textColor?: string
  loading?: boolean
  disabled?: boolean
  style?: ViewStyle
  big?: boolean
  children?: ReactNode
  /** Bell-style wiggle every `shakeEveryMs` (SeekMe buttons). */
  shake?: boolean
}

export function GradientButton({ label, onPress, icon, colors = G.lime, textColor = C.onLime, loading, disabled, style, big, shake }: Props) {
  return (
    <Pressable
      onPress={() => {
        tap()
        onPress()
      }}
      disabled={disabled || loading}
      style={({ pressed }) => [{ transform: [{ scale: pressed ? 0.97 : 1 }], opacity: disabled ? 0.5 : 1 }, style]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.btn, big && s.big]}>
        {loading ? (
          <ActivityIndicator color={textColor} />
        ) : (
          <>
            {icon && (shake ? <ShakeIcon name={icon} size={big ? 26 : 18} color={textColor} /> : <Ionicons name={icon} size={big ? 26 : 18} color={textColor} />)}
            <Text style={[s.text, big && s.bigText, { color: textColor }]}>{label}</Text>
          </>
        )}
      </LinearGradient>
    </Pressable>
  )
}

export function GhostButton({ label, onPress, icon, color = C.text, style, shake }: Pick<Props, 'label' | 'onPress' | 'icon' | 'style' | 'shake'> & { color?: string }) {
  return (
    <Pressable
      onPress={() => {
        tap()
        onPress()
      }}
      style={({ pressed }) => [s.ghost, { opacity: pressed ? 0.7 : 1 }, style]}
      accessibilityRole="button"
    >
      {icon && (shake ? <ShakeIcon name={icon} size={18} color={color} /> : <Ionicons name={icon} size={18} color={color} />)}
      <Text style={[s.text, { color }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  )
}

type IconName = keyof typeof Ionicons.glyphMap

/**
 * Icon that rings like a bell: a quick wiggle shortly after it appears, then every 30s.
 * Native driver + one Animated.Value, so it costs nothing while idle.
 */
export function ShakeIcon({ name, size, color, everyMs = 30_000 }: { name: IconName; size: number; color: string; everyMs?: number }) {
  const r = useRef(new Animated.Value(0)).current
  useEffect(() => {
    const ring = Animated.sequence([
      ...[-1, 1, -0.8, 0.8, -0.5, 0.5, 0].map((v) => Animated.timing(r, { toValue: v, duration: 70, easing: Easing.linear, useNativeDriver: true })),
    ])
    const loop = Animated.loop(Animated.sequence([ring, Animated.delay(everyMs)]))
    const first = setTimeout(() => loop.start(), 1200)
    return () => {
      clearTimeout(first)
      loop.stop()
    }
  }, [r, everyMs])
  const rotate = r.interpolate({ inputRange: [-1, 1], outputRange: ['-18deg', '18deg'] })
  return (
    <Animated.View style={{ transform: [{ translateY: -size * 0.3 }, { rotate }, { translateY: size * 0.3 }] }}>
      <Ionicons name={name} size={size} color={color} />
    </Animated.View>
  )
}

const s = StyleSheet.create({
  btn: { borderRadius: 16, paddingVertical: 14, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  big: { paddingVertical: 22, borderRadius: 22 },
  text: { fontWeight: '900', fontSize: 16 },
  bigText: { fontSize: 20 },
  ghost: {
    borderRadius: 16,
    paddingVertical: 13,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderColor: C.border,
    backgroundColor: C.card,
  },
})
