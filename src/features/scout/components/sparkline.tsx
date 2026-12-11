import Svg, { Polyline } from 'react-native-svg'

export function Sparkline({ points, width, height, color }: { points: [number, number][]; width: number; height: number; color: string }) {
  if (points.length < 2) return null
  const ys = points.map((p) => p[1])
  const min = Math.min(...ys)
  const max = Math.max(...ys)
  const span = max - min || 1
  const step = width / (points.length - 1)
  const d = points.map((p, i) => `${(i * step).toFixed(1)},${(height - ((p[1] - min) / span) * (height - 4) - 2).toFixed(1)}`).join(' ')
  return (
    <Svg width={width} height={height}>
      <Polyline points={d} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
    </Svg>
  )
}
