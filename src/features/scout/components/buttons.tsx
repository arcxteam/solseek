import { Ionicons } from '@expo/vector-icons'
import { LinearGradient } from 'expo-linear-gradient'
import type { ReactNode } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, type ViewStyle } from 'react-native'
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
}

export function GradientButton({ label, onPress, icon, colors = G.lime, textColor = C.onLime, loading, disabled, style, big }: Props) {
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
            {icon && <Ionicons name={icon} size={big ? 26 : 18} color={textColor} />}
            <Text style={[s.text, big && s.bigText, { color: textColor }]}>{label}</Text>
          </>
        )}
      </LinearGradient>
    </Pressable>
  )
}

export function GhostButton({ label, onPress, icon, color = C.text, style }: Pick<Props, 'label' | 'onPress' | 'icon' | 'style'> & { color?: string }) {
  return (
    <Pressable
      onPress={() => {
        tap()
        onPress()
      }}
      style={({ pressed }) => [s.ghost, { opacity: pressed ? 0.7 : 1 }, style]}
      accessibilityRole="button"
    >
      {icon && <Ionicons name={icon} size={18} color={color} />}
      <Text style={[s.text, { color }]}>{label}</Text>
    </Pressable>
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
