import { useMemo, useRef, useState } from 'react'
import { PanResponder, StyleSheet, Text, View } from 'react-native'
import Svg, { Circle, Defs, Line, LinearGradient, Path, Polyline, Stop } from 'react-native-svg'
import { fmtPct, fmtUsd } from '../format'
import { tap } from '../haptics'
import { C } from '../theme'

/**
 * 24h price line (15-minute candles) you can touch: press and slide left / right to read the exact price and time at any
 * point (crosshair + dot + label). Lift your finger and it snaps back to the live price.
 * onScrub(true/false) lets the parent ScrollView stop scrolling while the finger is on the chart.
 */
export function PriceChart({
  points,
  width,
  height = 120,
  color,
  onScrub,
  onPoint,
}: {
  points: [number, number][]
  width: number
  height?: number
  color: string
  onScrub?: (active: boolean) => void
  onPoint?: (p: { price: number; time: number; changePct: number } | null) => void
}) {
  const [idx, setIdx] = useState<number | null>(null)
  const last = useRef<number | null>(null)
  const onScrubR = useRef(onScrub)
  onScrubR.current = onScrub

  const geo = useMemo(() => {
    if (points.length < 2) return null
    const ys = points.map((p) => p[1])
    const min = Math.min(...ys)
    const max = Math.max(...ys)
    const span = max - min || 1
    const step = width / (points.length - 1)
    const xy = points.map((p, i) => [i * step, height - 6 - ((p[1] - min) / span) * (height - 14)] as const)
    const line = xy.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
    const area = `M0,${height} L${xy.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L')} L${width},${height} Z`
    return { xy, line, area, step }
  }, [points, width, height])

  const pick = (x: number) => {
    if (!geo) return
    const i = Math.max(0, Math.min(points.length - 1, Math.round(x / geo.step)))
    if (i === last.current) return
    last.current = i
    setIdx(i)
    tap() // light tick as you move between candles
    const first = points[0][1]
    onPoint?.({ price: points[i][1], time: points[i][0], changePct: first ? (points[i][1] / first - 1) * 100 : 0 })
  }
  const end = () => {
    last.current = null
    setIdx(null)
    onPoint?.(null)
    onScrub?.(false)
  }

  // The PanResponder is created once, so it calls the latest pick/end through refs.
  const pickR = useRef(pick)
  const endR = useRef(end)
  pickR.current = pick
  endR.current = end
  const origin = useRef(0) // page X of the chart's left edge, taken at touch start

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        origin.current = e.nativeEvent.pageX - e.nativeEvent.locationX
        onScrubR.current?.(true)
        pickR.current(e.nativeEvent.locationX)
      },
      // pageX keeps working when the finger slides past the edge (locationX can jump on Android).
      onPanResponderMove: (e) => pickR.current(e.nativeEvent.pageX - origin.current),
      onPanResponderRelease: () => endR.current(),
      onPanResponderTerminate: () => endR.current(),
    }),
  ).current
  if (!geo) return <View style={{ height }} />

  const sel = idx != null ? geo.xy[idx] : null
  const p = idx != null ? points[idx] : null
  const labelLeft = sel ? Math.max(0, Math.min(width - 118, sel[0] - 59)) : 0

  return (
    <View style={{ width, height: height + 26 }}>
      <View style={{ height: 26, justifyContent: 'center' }}>
        {p ? (
          <View style={[s.label, { left: labelLeft }]}>
            <Text style={s.labelPrice}>{fmtUsd(p[1])}</Text>
            <Text style={s.labelTime}>{timeLabel(p[0])}</Text>
          </View>
        ) : (
          <Text style={s.hint}>Touch and slide to read any price</Text>
        )}
      </View>
      <View {...pan.panHandlers} style={{ width, height }}>
        <Svg width={width} height={height}>
          <Defs>
            <LinearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={color} stopOpacity={0.28} />
              <Stop offset="1" stopColor={color} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Path d={geo.area} fill="url(#fill)" />
          <Polyline points={geo.line} fill="none" stroke={color} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" />
          {sel && (
            <>
              <Line x1={sel[0]} x2={sel[0]} y1={0} y2={height} stroke={C.text} strokeOpacity={0.45} strokeWidth={1} strokeDasharray="3,3" />
              <Circle cx={sel[0]} cy={sel[1]} r={9} fill={color} fillOpacity={0.25} />
              <Circle cx={sel[0]} cy={sel[1]} r={4.5} fill={color} stroke={C.bg} strokeWidth={2} />
            </>
          )}
        </Svg>
      </View>
    </View>
  )
}

export function timeLabel(ts: number) {
  const d = new Date(ts < 1e12 ? ts * 1000 : ts)
  return d.toLocaleString('en-US', { weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false })
}

export const changeLabel = (pct: number) => fmtPct(pct)

const s = StyleSheet.create({
  hint: { color: C.sub, fontSize: 11 },
  label: { position: 'absolute', width: 118, backgroundColor: C.cardAlt, borderRadius: 10, paddingVertical: 3, paddingHorizontal: 8, borderWidth: 1, borderColor: C.border },
  labelPrice: { color: C.text, fontWeight: '900', fontSize: 13 },
  labelTime: { color: C.sub, fontSize: 10 },
})
