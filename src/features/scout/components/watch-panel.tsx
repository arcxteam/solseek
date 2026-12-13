import { useState } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { ensureAlertPermissions } from '../alerts'
import { fmtUsd } from '../format'
import { success } from '../haptics'
import { C, G } from '../theme'
import type { Report } from '../types'
import { useSeekerSession } from '../use-seeker'
import { MAX_FREE_WATCH, MAX_SEEKER_WATCH, removeWatch, upsertWatch, useWatchlist } from '../watchlist'
import { GhostButton, GradientButton } from './buttons'
import { toast } from './toast'
import { Chip, ToggleRow } from './ui'

const DROPS = [20, 30, 50]

export function WatchPanel({ report, onClose }: { report: Report; onClose: () => void }) {
  const list = useWatchlist()
  const seeker = useSeekerSession() // null unless the wallet holds a Seeker Genesis Token
  const existing = list.find((w) => w.address === report.address)

  const [aboveOn, setAboveOn] = useState(!!existing?.priceAboveUsd)
  const [belowOn, setBelowOn] = useState(!!existing?.priceBelowUsd)
  const [rugOn, setRugOn] = useState(existing ? existing.liquidityDropPct < 100 : true)
  const [above, setAbove] = useState(existing?.priceAboveUsd ? String(existing.priceAboveUsd) : report.priceUsd ? (report.priceUsd * 1.2).toPrecision(4) : '')
  const [below, setBelow] = useState(existing?.priceBelowUsd ? String(existing.priceBelowUsd) : report.priceUsd ? (report.priceUsd * 0.8).toPrecision(4) : '')
  const [drop, setDrop] = useState(existing && existing.liquidityDropPct < 100 ? existing.liquidityDropPct : 30)
  const [msg, setMsg] = useState<string | null>(null)

  const limit = seeker ? MAX_SEEKER_WATCH : MAX_FREE_WATCH
  const full = !existing && list.length >= limit
  const nothingOn = !aboveOn && !belowOn && !rugOn

  async function save() {
    if (full || nothingOn) return
    const granted = await ensureAlertPermissions()
    upsertWatch({
      address: report.address,
      symbol: report.symbol,
      name: report.name,
      imageUrl: report.imageUrl,
      addedPriceUsd: report.priceUsd,
      baselineLiquidityUsd: report.liquidityUsd,
      priceAboveUsd: aboveOn ? Number(above) || undefined : undefined,
      priceBelowUsd: belowOn ? Number(below) || undefined : undefined,
      liquidityDropPct: rugOn ? drop : 100, // 100% = never triggers
      lastAlertAt: existing?.lastAlertAt,
    })
    success()
    toast(existing ? 'Alerts updated' : `Watching ${report.symbol}`, { body: 'Your phone will buzz when an alert triggers.', icon: 'notifications' })
    setMsg(granted ? 'Watching. Your phone will buzz when an alert triggers.' : 'Saved, but notifications are off in Android settings.')
  }

  return (
    <View style={s.panel}>
      <View style={s.head}>
        <Text style={s.title}>Alerts for {report.symbol}</Text>
        <Pressable onPress={onClose} hitSlop={12}>
          <Ionicons name="close" size={22} color={C.sub} />
        </Pressable>
      </View>
      <Text style={s.sub}>
        Now {fmtUsd(report.priceUsd)} · liquidity {fmtUsd(report.liquidityUsd)}
      </Text>

      <ToggleRow icon="trending-up" color={C.lime} label="Price rises above" hint="Take-profit alert" value={aboveOn} onChange={setAboveOn} />
      {aboveOn && <TextInput value={above} onChangeText={setAbove} keyboardType="decimal-pad" placeholder="USD" placeholderTextColor={C.sub} style={s.input} />}

      <ToggleRow icon="trending-down" color={C.orange} label="Price falls below" hint="Stop-loss alert" value={belowOn} onChange={setBelowOn} />
      {belowOn && <TextInput value={below} onChangeText={setBelow} keyboardType="decimal-pad" placeholder="USD" placeholderTextColor={C.sub} style={s.input} />}

      <ToggleRow icon="water" color={C.purple} label="Rug alarm" hint="Liquidity drains from the pools" value={rugOn} onChange={setRugOn} />
      {rugOn && (
        <View style={s.row}>
          {DROPS.map((d) => (
            <Chip key={d} label={`−${d}%`} on={drop === d} onPress={() => setDrop(d)} color={C.purple} />
          ))}
        </View>
      )}

      {full ? (
        <Text style={s.warn}>
          Free watchlist holds {MAX_FREE_WATCH} tokens. Sign in with a Seeker to watch up to {MAX_SEEKER_WATCH}.
        </Text>
      ) : (
        <GradientButton label={existing ? 'Update SeekMe' : 'SeekMe & alert me'} shake icon="notifications" colors={G.lime} disabled={nothingOn} onPress={save} />
      )}
      {existing && (
        <GhostButton
          label="Stop watching"
          icon="trash-outline"
          color={C.danger}
          onPress={() => {
            removeWatch(report.address)
            onClose()
          }}
        />
      )}
      {msg && <Text style={s.ok}>{msg}</Text>}
    </View>
  )
}

const s = StyleSheet.create({
  panel: { backgroundColor: C.cardAlt, borderRadius: 22, padding: 16, gap: 8, borderWidth: 1, borderColor: C.border },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: C.text, fontSize: 20, fontWeight: '900' },
  sub: { color: C.sub, fontSize: 13, marginBottom: 4 },
  input: { backgroundColor: C.card, color: C.text, borderRadius: 12, borderWidth: 1, borderColor: C.border, padding: 12, marginLeft: 48 },
  row: { flexDirection: 'row', gap: 8, marginLeft: 48 },
  warn: { color: C.warn },
  ok: { color: C.ok, fontWeight: '700' },
})
