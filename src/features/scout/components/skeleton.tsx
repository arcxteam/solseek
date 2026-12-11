import { useEffect, useRef } from 'react'
import { Animated, type DimensionValue, StyleSheet, Text, View } from 'react-native'
import { C } from '../theme'

export function Skeleton({ h = 16, w = '100%', r = 10 }: { h?: number; w?: DimensionValue; r?: number }) {
  const o = useRef(new Animated.Value(0.35)).current
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(o, { toValue: 0.9, duration: 650, useNativeDriver: true }),
        Animated.timing(o, { toValue: 0.35, duration: 650, useNativeDriver: true }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [o])
  return <Animated.View style={{ height: h, width: w, borderRadius: r, backgroundColor: C.cardAlt, opacity: o }} />
}

/** Shown while the proxy fans out to six CoinGecko endpoints. Tells the user what is being checked. */
export function ReportSkeleton() {
  return (
    <View style={s.wrap}>
      <View style={s.row}>
        <Skeleton h={52} w={52} r={26} />
        <View style={{ flex: 1, gap: 8 }}>
          <Skeleton h={18} w="60%" />
          <Skeleton h={12} w="35%" />
        </View>
      </View>
      <Skeleton h={230} r={24} />
      <Text style={s.hint}>Reading pools, holders, trades and contract flags…</Text>
      <Skeleton h={90} r={16} />
      <Skeleton h={140} r={16} />
    </View>
  )
}

const s = StyleSheet.create({
  wrap: { padding: 20, gap: 14 },
  row: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  hint: { color: C.sub, textAlign: 'center', fontSize: 13 },
})
