import * as Notifications from 'expo-notifications'
import { Platform } from 'react-native'
import { fetchQuotes } from './api'
import { fmtUsd } from './format'
import type { Quote } from './types'
import { prefsStore } from './prefs'
import { patchWatch, type WatchItem, watchStore } from './watchlist'
import { updateWidget } from './widget/update-widget'

export const ALERT_CHANNEL = 'scout-alerts'
const COOLDOWN_MS = 30 * 60 * 1000

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
})

export async function ensureAlertPermissions() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(ALERT_CHANNEL, {
      name: 'Price & risk alerts',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 200, 100, 200],
    })
  }
  const current = await Notifications.getPermissionsAsync()
  if (current.granted) return true
  const asked = await Notifications.requestPermissionsAsync()
  return asked.granted
}

interface Triggered {
  title: string
  body: string
  action: 'sell' | 'view'
}

export function evaluate(item: WatchItem, q: Quote): Triggered | null {
  const sym = item.symbol || q.symbol
  if (q.liquidityUsd != null && item.baselineLiquidityUsd) {
    const drop = ((item.baselineLiquidityUsd - q.liquidityUsd) / item.baselineLiquidityUsd) * 100
    if (drop >= item.liquidityDropPct) {
      return {
        title: `⚠️ ${sym}: liquidity down ${drop.toFixed(0)}%`,
        body: `Pools fell from ${fmtUsd(item.baselineLiquidityUsd)} to ${fmtUsd(q.liquidityUsd)}. Tap to review and sell. · Source: CoinGecko`,
        action: 'sell',
      }
    }
  }
  if (q.priceUsd != null && item.priceBelowUsd && q.priceUsd <= item.priceBelowUsd) {
    return { title: `📉 ${sym} hit ${fmtUsd(q.priceUsd)}`, body: `Below your ${fmtUsd(item.priceBelowUsd)} alert. Tap to sell. · Source: CoinGecko`, action: 'sell' }
  }
  if (q.priceUsd != null && item.priceAboveUsd && q.priceUsd >= item.priceAboveUsd) {
    return { title: `📈 ${sym} hit ${fmtUsd(q.priceUsd)}`, body: `Above your ${fmtUsd(item.priceAboveUsd)} target. Tap to take profit. · Source: CoinGecko`, action: 'sell' }
  }
  return null
}

/** Runs from the foreground poller, the background task and the widget. Returns how many alerts fired. */
export async function runAlertCheck(opts: { updateWidget?: boolean } = {}): Promise<number> {
  watchStore.reload() // background task may run in a fresh JS context
  prefsStore.reload()
  const items = watchStore.get()
  if (!items.length || !prefsStore.get().alerts) return 0
  const quotes = await fetchQuotes(items.map((i) => i.address))
  let fired = 0
  for (const item of items) {
    const q = quotes[item.address]
    if (!q) continue
    patchWatch(item.address, { lastPriceUsd: q.priceUsd, lastLiquidityUsd: q.liquidityUsd })
    if (item.lastAlertAt && Date.now() - item.lastAlertAt < COOLDOWN_MS) continue
    const hit = evaluate(item, q)
    if (!hit) continue
    await Notifications.scheduleNotificationAsync({
      content: {
        title: hit.title,
        body: hit.body,
        data: { address: item.address, action: hit.action },
      },
      trigger: Platform.OS === 'android' ? { channelId: ALERT_CHANNEL } : null,
    })
    patchWatch(item.address, { lastAlertAt: Date.now() })
    fired++
  }
  if (opts.updateWidget !== false) await updateWidget()
  return fired
}
