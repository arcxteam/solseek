import { Ionicons } from '@expo/vector-icons'
import { LinearGradient } from 'expo-linear-gradient'
import { type ReactNode, useEffect, useRef } from 'react'
import { Animated, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native'
import { tap } from '../haptics'
import { C, type Gradient } from '../theme'

/* ---------- Card: dark surface with a thin gradient top edge ---------- */
export function Card({ children, style, accent = [C.purple, C.blue, C.lime] }: { children: ReactNode; style?: ViewStyle; accent?: Gradient }) {
  return (
    <View style={[ui.card, style]}>
      <LinearGradient colors={accent} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={ui.edge} />
      {children}
    </View>
  )
}

export function CardTitle({ icon, title, right, color = C.lime }: { icon?: keyof typeof Ionicons.glyphMap; title: string; right?: ReactNode; color?: string }) {
  return (
    <View style={ui.titleRow}>
      {icon && (
        <View style={[ui.titleIcon, { backgroundColor: `${color}1F` }]}>
          <Ionicons name={icon} size={16} color={color} />
        </View>
      )}
      <Text style={ui.title}>{title}</Text>
      <View style={{ marginLeft: 'auto' }}>{right}</View>
    </View>
  )
}

/* ---------- Toggle: animated switch, lime when on ---------- */
export function Toggle({ value, onChange, disabled }: { value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const x = useRef(new Animated.Value(value ? 1 : 0)).current
  useEffect(() => {
    Animated.spring(x, { toValue: value ? 1 : 0, useNativeDriver: false, bounciness: 8, speed: 18 }).start()
  }, [value, x])
  const bg = x.interpolate({ inputRange: [0, 1], outputRange: [C.cardAlt, C.lime] })
  const left = x.interpolate({ inputRange: [0, 1], outputRange: [3, 25] })
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      hitSlop={8}
      onPress={() => {
        tap()
        onChange(!value)
      }}
      style={{ opacity: disabled ? 0.4 : 1 }}
    >
      <Animated.View style={[ui.track, { backgroundColor: bg, borderColor: value ? C.lime : C.border }]}>
        <Animated.View style={[ui.thumb, { left, backgroundColor: value ? C.onLime : C.sub }]} />
      </Animated.View>
    </Pressable>
  )
}

/** A settings row: icon, label + hint, toggle. */
export function ToggleRow({
  icon,
  label,
  hint,
  value,
  onChange,
  color = C.blue,
  disabled,
}: {
  icon: keyof typeof Ionicons.glyphMap
  label: string
  hint?: string
  value: boolean
  onChange: (v: boolean) => void
  color?: string
  disabled?: boolean
}) {
  return (
    <View style={ui.row}>
      <View style={[ui.rowIcon, { backgroundColor: `${color}1F` }]}>
        <Ionicons name={icon} size={18} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={ui.rowLabel}>{label}</Text>
        {hint && <Text style={ui.rowHint}>{hint}</Text>}
      </View>
      <Toggle value={value} onChange={onChange} disabled={disabled} />
    </View>
  )
}

/* ---------- Segmented menu ---------- */
export function Segmented<T extends string>({ items, value, onChange }: { items: { key: T; label: string; icon?: keyof typeof Ionicons.glyphMap }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={ui.seg}>
      {items.map((it) => {
        const on = it.key === value
        return (
          <Pressable
            key={it.key}
            onPress={() => {
              tap()
              onChange(it.key)
            }}
            style={{ flex: 1 }}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
          >
            {on ? (
              <LinearGradient colors={[C.purple, C.blue]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={ui.segItem}>
                {it.icon && <Ionicons name={it.icon} size={15} color="#fff" />}
                <Text style={[ui.segText, { color: '#fff' }]}>{it.label}</Text>
              </LinearGradient>
            ) : (
              <View style={ui.segItem}>
                {it.icon && <Ionicons name={it.icon} size={15} color={C.sub} />}
                <Text style={ui.segText}>{it.label}</Text>
              </View>
            )}
          </Pressable>
        )
      })}
    </View>
  )
}

/* ---------- Chip (choice pill) ---------- */
export function Chip({ label, on, onPress, color = C.lime }: { label: string; on: boolean; onPress: () => void; color?: string }) {
  return (
    <Pressable
      onPress={() => {
        tap()
        onPress()
      }}
      style={[ui.chip, on && { backgroundColor: color, borderColor: color }]}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
    >
      <Text style={[ui.chipText, on && { color: color === C.lime ? C.onLime : '#fff' }]}>{label}</Text>
    </Pressable>
  )
}

/* ---------- Badge ---------- */
export function Badge({ label, color = C.blue }: { label: string; color?: string }) {
  return (
    <View style={[ui.badge, { backgroundColor: `${color}22`, borderColor: `${color}88` }]}>
      <Text style={[ui.badgeText, { color }]}>{label}</Text>
    </View>
  )
}

const ui = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 22, padding: 16, gap: 10, borderWidth: 1, borderColor: C.border, overflow: 'hidden' },
  edge: { position: 'absolute', top: 0, left: 0, right: 0, height: 2, opacity: 0.9 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  titleIcon: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  title: { color: C.text, fontSize: 16, fontWeight: '900' },
  track: { width: 50, height: 28, borderRadius: 14, borderWidth: 1.5, justifyContent: 'center' },
  thumb: { position: 'absolute', width: 20, height: 20, borderRadius: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  rowIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { color: C.text, fontWeight: '800', fontSize: 15 },
  rowHint: { color: C.sub, fontSize: 12, marginTop: 1 },
  seg: { flexDirection: 'row', backgroundColor: C.card, borderRadius: 16, padding: 4, borderWidth: 1, borderColor: C.border, gap: 4 },
  segItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 12 },
  segText: { color: C.sub, fontWeight: '800', fontSize: 13 },
  chip: { borderWidth: 1.5, borderColor: C.border, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 14, backgroundColor: C.cardAlt },
  chipText: { color: C.text, fontWeight: '800' },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1 },
  badgeText: { fontWeight: '900', fontSize: 11, letterSpacing: 0.4 },
})
