import { useEffect, useRef, useState } from 'react'
import { Animated, Easing, StyleSheet, Text, View } from 'react-native'
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg'
import { C } from '../theme'

const AnimatedPath = Animated.createAnimatedComponent(Path)

/** Half-ring speedometer that sweeps green → amber → red and counts up to the score. */
export function RiskGauge({ score, label, color, size = 230 }: { score: number; label: string; color: string; size?: number }) {
  const stroke = 18
  const r = (size - stroke) / 2
  const cy = size / 2
  const arc = `M ${stroke / 2} ${cy} A ${r} ${r} 0 0 1 ${size - stroke / 2} ${cy}`
  const len = Math.PI * r

  const anim = useRef(new Animated.Value(0)).current
  const [shown, setShown] = useState(0)

  useEffect(() => {
    anim.setValue(0)
    const id = anim.addListener(({ value }) => setShown(Math.round(value * score)))
    Animated.timing(anim, { toValue: 1, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start()
    return () => anim.removeListener(id)
  }, [score]) // eslint-disable-line react-hooks/exhaustive-deps

  const dashOffset = anim.interpolate({ inputRange: [0, 1], outputRange: [len, len * (1 - score / 100)] })

  return (
    <View style={{ width: size, height: cy + 34, alignItems: 'center' }}>
      <Svg width={size} height={cy + stroke}>
        <Defs>
          <LinearGradient id="risk" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={C.ok} />
            <Stop offset="0.5" stopColor={C.warn} />
            <Stop offset="1" stopColor={C.danger} />
          </LinearGradient>
        </Defs>
        <Path d={arc} stroke={C.border} strokeWidth={stroke} fill="none" strokeLinecap="round" />
        <AnimatedPath
          d={arc}
          stroke="url(#risk)"
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${len} ${len}`}
          strokeDashoffset={dashOffset}
        />
      </Svg>
      <View style={s.center}>
        <Text style={s.score}>
          {shown}
          <Text style={s.of}>/100</Text>
        </Text>
        <Text style={[s.label, { color }]}>{label}</Text>
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  center: { position: 'absolute', bottom: 0, alignItems: 'center' },
  score: { color: C.text, fontSize: 44, fontWeight: '900', letterSpacing: -1 },
  of: { color: C.sub, fontSize: 16, fontWeight: '700' },
  label: { fontSize: 16, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 1.5 },
})
