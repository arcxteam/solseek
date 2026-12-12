import { memo, useEffect, useRef, useState } from 'react'
import { Animated, Easing, StyleSheet, Text, type TextStyle, View } from 'react-native'
import { fmtUsd } from '../format'
import { C } from '../theme'

/**
 * A number that ticks like a trading screen: digits that changed roll up (price up) or down (price down)
 * and the whole value flashes lime / red for a moment. Only the changed digits animate, on the native
 * driver, so a list of 30 live prices stays smooth on mid-range phones.
 */
export const LiveNumber = memo(function LiveNumber({
  value,
  format = fmtUsd,
  style,
  flash = true,
}: {
  value: number | null | undefined
  format?: (n: number | null | undefined) => string
  style?: TextStyle
  flash?: boolean
}) {
  const text = format(value)
  const prev = useRef<{ v: number | null | undefined; t: string }>({ v: value, t: text })
  const [dir, setDir] = useState<1 | -1>(1)
  const [tint, setTint] = useState<string | null>(null)

  useEffect(() => {
    const p = prev.current
    if (p.t !== text && value != null && p.v != null) {
      const d = value >= p.v ? 1 : -1
      setDir(d)
      if (flash) {
        setTint(d > 0 ? C.lime : C.danger)
        const id = setTimeout(() => setTint(null), 900)
        prev.current = { v: value, t: text }
        return () => clearTimeout(id)
      }
    }
    prev.current = { v: value, t: text }
  }, [text, value, flash])

  const flat = StyleSheet.flatten(style) ?? {}
  const size = flat.fontSize ?? 14
  const h = Math.round(size * 1.3)
  const color = tint ?? flat.color ?? C.text
  const chars = text.split('')

  return (
    <View style={[s.row, { height: h }]} accessibilityLabel={text}>
      {chars.map((ch, i) => {
        const k = chars.length - i // key from the right, so decimals stay aligned when the length changes
        return /\d/.test(ch) ? (
          <Digit key={k} ch={ch} dir={dir} h={h} style={[style, s.tab, { color, lineHeight: h }]} />
        ) : (
          <Text key={k} style={[style, s.tab, { color, lineHeight: h }]}>
            {ch}
          </Text>
        )
      })}
    </View>
  )
})

function Digit({ ch, dir, h, style }: { ch: string; dir: 1 | -1; h: number; style: (TextStyle | undefined)[] }) {
  const [shown, setShown] = useState({ cur: ch, old: null as string | null })
  const t = useRef(new Animated.Value(1)).current

  useEffect(() => {
    if (ch === shown.cur) return
    setShown({ cur: ch, old: shown.cur })
    t.setValue(0)
    Animated.timing(t, { toValue: 1, duration: 360, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(() =>
      setShown((s) => ({ ...s, old: null })),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ch])

  const inY = t.interpolate({ inputRange: [0, 1], outputRange: [dir * h, 0] })
  const outY = t.interpolate({ inputRange: [0, 1], outputRange: [0, -dir * h] })
  return (
    <View style={{ height: h, overflow: 'hidden' }}>
      {shown.old != null && (
        <Animated.Text style={[...style, s.abs, { transform: [{ translateY: outY }], opacity: t.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>
          {shown.old}
        </Animated.Text>
      )}
      <Animated.Text style={[...style, { transform: [{ translateY: inY }] }]}>{shown.cur}</Animated.Text>
    </View>
  )
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', overflow: 'hidden' },
  tab: { fontVariant: ['tabular-nums'] },
  abs: { position: 'absolute', left: 0, top: 0 },
})
