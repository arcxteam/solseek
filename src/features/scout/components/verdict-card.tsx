import { Ionicons } from '@expo/vector-icons'
import { LinearGradient } from 'expo-linear-gradient'
import { type ComponentRef, forwardRef } from 'react'
import { Image, StyleSheet, Text, View } from 'react-native'
import { fmtPct, fmtUsd, shortAddr } from '../format'
import { C, LEVEL, SEV } from '../theme'
import type { Report } from '../types'
import { attributionPrefix, BrandLogo } from './attribution'
import { RiskGauge } from './risk-gauge'

interface Props {
  report: Report
  signature?: string | null
  signer?: string | null
}

/**
 * The hero of the token screen AND the image that gets shared to Telegram/X.
 * Kept self-contained (logo, verdict, top reasons, attribution) so a screenshot of it stands on its own.
 */
export const VerdictCard = forwardRef<ComponentRef<typeof View>, Props>(function VerdictCard({ report: r, signature, signer }, ref) {
  const lvl = LEVEL[r.risk.level]
  const top = r.risk.reasons.filter((x) => x.severity !== 'info').slice(0, 3)
  const up = (r.change24hPct ?? 0) >= 0

  return (
    <View ref={ref} collapsable={false} style={s.card}>
      <LinearGradient colors={[`${lvl.color}33`, '#0C1117']} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} style={StyleSheet.absoluteFill} />

      <View style={s.head}>
        {r.imageUrl ? <Image source={{ uri: r.imageUrl }} style={s.logo} /> : <View style={s.logo} />}
        <View style={{ flex: 1 }}>
          <Text style={s.sym} numberOfLines={1}>
            {r.symbol}
          </Text>
          <Text style={s.name} numberOfLines={1}>
            {r.name} · {shortAddr(r.address)}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={s.price}>{fmtUsd(r.priceUsd)}</Text>
          <Text style={[s.change, { color: up ? C.ok : C.danger }]}>{fmtPct(r.change24hPct)} 24h</Text>
        </View>
      </View>

      <View style={{ alignItems: 'center', marginVertical: 6 }}>
        <RiskGauge score={r.risk.score} label={lvl.label} color={lvl.color} />
        <Text style={s.advice}>{lvl.advice}</Text>
      </View>

      <View style={{ gap: 8 }}>
        {top.map((x, i) => (
          <View key={i} style={s.reason}>
            <Ionicons name={SEV[x.severity].icon} size={18} color={SEV[x.severity].color} />
            <Text style={s.reasonText} numberOfLines={1}>
              {x.title}
            </Text>
          </View>
        ))}
      </View>

      {signature && (
        <View style={s.sig}>
          <Ionicons name="finger-print" size={14} color={C.accent} />
          <Text style={s.sigText} numberOfLines={1}>
            Signed by {signer ? shortAddr(signer) : 'wallet'} · {signature.slice(0, 10)}…
          </Text>
        </View>
      )}

      <View style={s.foot}>
        <Text style={s.brand}>
          <Text style={{ color: C.lime }}>SolSeek</Text>
        </Text>
        {/* Official logos, same style as the in-app cards. The guide asks for its short phrase next to each logo. */}
        <View style={s.attrCol}>
          <View style={s.attrRow}>
            <Text style={s.attr}>{attributionPrefix('onchain')}</Text>
            <BrandLogo kind="onchain" height={13} />
          </View>
          <View style={s.attrRow}>
            <Text style={s.attr}>{attributionPrefix('price')}</Text>
            <BrandLogo kind="price" height={13} />
          </View>
        </View>
      </View>
    </View>
  )
})

const s = StyleSheet.create({
  card: { borderRadius: 24, padding: 18, gap: 10, overflow: 'hidden', backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logo: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.cardAlt },
  sym: { color: C.text, fontSize: 22, fontWeight: '900' },
  name: { color: C.sub, fontSize: 12 },
  price: { color: C.text, fontSize: 18, fontWeight: '900' },
  change: { fontSize: 12, fontWeight: '800' },
  advice: { color: C.text, fontSize: 14, textAlign: 'center', marginTop: 6, paddingHorizontal: 12 },
  reason: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#00000040', borderRadius: 12, padding: 10 },
  reasonText: { color: C.text, fontWeight: '700', flex: 1 },
  sig: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sigText: { color: C.accent, fontSize: 12, flex: 1 },
  foot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  brand: { fontWeight: '900', fontSize: 14 },
  attrCol: { alignItems: 'flex-end', gap: 4, flexShrink: 1 },
  attrRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  attr: { color: C.sub, fontSize: 9.5 },
})
