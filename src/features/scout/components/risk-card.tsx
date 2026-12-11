import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { C, SEV } from '../theme'
import type { Report } from '../types'

/** Full "why this score" list under the verdict card. */
export function RiskCard({ risk }: { risk: Report['risk'] }) {
  return (
    <View style={s.card}>
      <Text style={s.h}>Why this score</Text>
      {risk.reasons.map((r, i) => (
        <View key={i} style={s.row}>
          <View style={[s.dot, { backgroundColor: `${SEV[r.severity].color}22` }]}>
            <Ionicons name={SEV[r.severity].icon} size={18} color={SEV[r.severity].color} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[s.title, { color: SEV[r.severity].color }]}>{r.title}</Text>
            <Text style={s.detail}>{r.detail}</Text>
          </View>
        </View>
      ))}
    </View>
  )
}

const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 20, padding: 16, gap: 12, borderWidth: 1, borderColor: C.border },
  h: { color: C.text, fontSize: 16, fontWeight: '900' },
  row: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  dot: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  title: { fontWeight: '800', fontSize: 14 },
  detail: { color: C.sub, fontSize: 13, marginTop: 2, lineHeight: 18 },
})
