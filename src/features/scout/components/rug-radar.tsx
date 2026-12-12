import { Ionicons } from '@expo/vector-icons'
import { useQuery } from '@tanstack/react-query'
import { LinearGradient } from 'expo-linear-gradient'
import { router } from 'expo-router'
import { useState } from 'react'
import { Image, Pressable, StyleSheet, Text, View } from 'react-native'
import { fetchRadar } from '../api'
import { ageLabel, fmtUsd } from '../format'
import { tap } from '../haptics'
import { C, type Gradient } from '../theme'
import type { RiskLevel } from '../types'
import { useRefreshOnFocus } from '../use-refresh-on-focus'
import { Attribution } from './attribution'
import { Badge, Card, CardTitle } from './ui'

/**
 * Rug Radar palette (design B "Risk Tiles + Feed"), all from the SolSeek colors:
 * Avoid = Bear orange-red · High = purple · Caution = dark emerald · OK = lime.
 */
const RADAR: Record<RiskLevel, { label: string; color: string; gradient: Gradient; fg: string }> = {
  avoid: { label: 'Avoid', color: '#FF5A2A', gradient: ['#FF3D3D', '#FF7A1F'], fg: '#FFFFFF' },
  high: { label: 'High', color: '#A78BFA', gradient: ['#5B21B6', '#7C3AED'], fg: '#FFFFFF' },
  caution: { label: 'Caution', color: '#10B981', gradient: ['#065F46', '#047857'], fg: '#FFFFFF' },
  low: { label: 'OK', color: C.lime, gradient: ['#D4FF5C', '#9BFF3A'], fg: C.onLime },
}
const ORDER: RiskLevel[] = ['avoid', 'high', 'caution', 'low']
const VISIBLE = 3

/**
 * Rug Radar (Seek tab): the newest Solana pools, already judged.
 * 2×2 risk tiles with the count per level, then "Latest launches" as cards with a color strip and a verdict badge.
 * Tap a launch for the full report.
 */
export function RugRadar() {
  const q = useQuery({ queryKey: ['radar'], queryFn: fetchRadar, staleTime: 60_000, refetchInterval: 120_000 })
  useRefreshOnFocus(q.refetch)
  const [all, setAll] = useState(false)
  const r = q.data
  const risky = r ? r.counts.avoid + r.counts.high : 0

  return (
    <Card accent={[C.lime, C.purple, '#FF7A1F']}>
      <CardTitle icon="radio" color={C.lime} title="Rug Radar" right={<Badge label="LIVE" color={C.lime} />} />
      {q.isPending ? (
        <Text style={s.sub}>Scanning the newest Solana pools…</Text>
      ) : q.isError || !r ? (
        <Pressable onPress={() => q.refetch()}>
          <Text style={s.err}>Radar unavailable. Tap to retry.</Text>
        </Pressable>
      ) : (
        <>
          <Text style={s.lead}>
            <Text style={{ color: risky ? RADAR.avoid.color : C.lime, fontWeight: '900' }}>
              {risky} of {r.scanned}
            </Text>{' '}
            newest Solana pools look risky right now
          </Text>

          {/* 2×2 risk tiles */}
          <View style={s.tiles}>
            {ORDER.map((l) => {
              const v = RADAR[l]
              const share = r.scanned ? r.counts[l] / r.scanned : 0
              return (
                <LinearGradient key={l} colors={v.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.tile}>
                  <Text style={[s.tileNum, { color: v.fg }]}>{r.counts[l]}</Text>
                  <Text style={[s.tileLabel, { color: v.fg }]}>{v.label.toUpperCase()}</Text>
                  <View style={s.tileTrack}>
                    <View style={[s.tileFill, { width: `${Math.round(share * 100)}%`, backgroundColor: v.fg }]} />
                  </View>
                </LinearGradient>
              )
            })}
          </View>

          <Text style={s.feedTitle}>LATEST LAUNCHES</Text>
          {(all ? r.items : r.items.slice(0, VISIBLE)).map((it) => {
            const v = RADAR[it.level]
            return (
              <Pressable
                key={it.address}
                style={({ pressed }) => [s.row, pressed && { opacity: 0.75 }]}
                onPress={() => {
                  tap()
                  router.push({ pathname: '/token/[address]', params: { address: it.address } })
                }}
              >
                <LinearGradient colors={v.gradient} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={s.strip} />
                {it.image ? (
                  <Image source={{ uri: it.image }} style={s.img} />
                ) : (
                  <View style={[s.img, s.imgPh]}>
                    <Text style={s.imgTxt}>{it.symbol.slice(0, 2)}</Text>
                  </View>
                )}
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={s.sym} numberOfLines={1}>
                    {it.symbol} <Text style={s.age}>{ageLabel(it.poolCreatedAt)}</Text>
                  </Text>
                  <Text style={[s.reason, { color: v.color }]} numberOfLines={1}>
                    {it.topReason ?? 'No major red flags found'}
                  </Text>
                </View>
                <View style={s.right}>
                  <LinearGradient colors={v.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.badge}>
                    <Text style={[s.badgeText, { color: v.fg }]}>{v.label.toUpperCase()}</Text>
                  </LinearGradient>
                  <Text style={s.meta}>
                    {it.score}/100 · {fmtUsd(it.liquidityUsd)}
                  </Text>
                </View>
              </Pressable>
            )
          })}
          {r.items.length > VISIBLE && (
            <Pressable
              onPress={() => {
                tap()
                setAll((x) => !x)
              }}
              style={s.more}
            >
              <Text style={s.link}>{all ? 'Show less' : `Show all ${r.items.length}`}</Text>
              <Ionicons name={all ? 'chevron-up' : 'chevron-down'} size={16} color={C.lime} />
            </Pressable>
          )}
          <Text style={s.fine}>Quick verdict from pool and token data. Tap a launch for the full report before you ape.</Text>
        </>
      )}
      <Attribution kind="onchain" />
    </Card>
  )
}

const s = StyleSheet.create({
  sub: { color: C.sub, fontSize: 13 },
  err: { color: C.danger },
  lead: { color: C.text, fontSize: 14, lineHeight: 19 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  tile: { width: '48.5%', borderRadius: 16, paddingVertical: 10, paddingHorizontal: 12, overflow: 'hidden' },
  tileNum: { fontSize: 26, fontWeight: '900', lineHeight: 30 },
  tileLabel: { fontSize: 11, fontWeight: '900', letterSpacing: 0.6, opacity: 0.92 },
  tileTrack: { height: 4, borderRadius: 2, backgroundColor: '#00000033', marginTop: 7, overflow: 'hidden' },
  tileFill: { height: 4, borderRadius: 2, opacity: 0.85 },
  feedTitle: { color: C.sub, fontSize: 11, fontWeight: '800', letterSpacing: 0.7, marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.cardAlt, borderRadius: 16, paddingVertical: 9, paddingRight: 10, overflow: 'hidden' },
  strip: { width: 4, alignSelf: 'stretch', borderTopRightRadius: 3, borderBottomRightRadius: 3 },
  img: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.card },
  imgPh: { alignItems: 'center', justifyContent: 'center' },
  imgTxt: { color: C.sub, fontWeight: '900', fontSize: 11 },
  sym: { color: C.text, fontWeight: '900', fontSize: 14 },
  age: { color: C.sub, fontSize: 11, fontWeight: '700' },
  reason: { fontSize: 11.5, fontWeight: '700', marginTop: 1 },
  right: { alignItems: 'flex-end', gap: 4 },
  badge: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  badgeText: { fontSize: 10, fontWeight: '900', letterSpacing: 0.4 },
  meta: { color: C.sub, fontSize: 10, fontWeight: '700' },
  more: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingTop: 8, borderTopWidth: 1, borderTopColor: C.border },
  link: { color: C.lime, fontWeight: '800' },
  fine: { color: C.sub, fontSize: 11, lineHeight: 15 },
})
