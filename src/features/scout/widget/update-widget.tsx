import { requestWidgetUpdate } from 'react-native-android-widget'
import { portfolioSnapStore } from '../prefs'
import { type WatchItem, watchStore } from '../watchlist'
import { WatchlistWidget, type WidgetRow } from './watchlist-widget'

export const WIDGET_NAME = 'Watchlist' // must match "name" in the app.json plugin config

export function buildRows(items: WatchItem[]): WidgetRow[] {
  return items.map((w) => {
    const price = w.lastPriceUsd ?? w.addedPriceUsd ?? null
    const liq = w.lastLiquidityUsd ?? null
    return {
      address: w.address,
      symbol: w.symbol,
      priceUsd: price,
      changePct: price != null && w.addedPriceUsd ? ((price - w.addedPriceUsd) / w.addedPriceUsd) * 100 : null,
      liqDropPct: liq != null && w.baselineLiquidityUsd ? ((w.baselineLiquidityUsd - liq) / w.baselineLiquidityUsd) * 100 : null,
      alarmPct: w.liquidityDropPct,
    }
  })
}

/** ~2 rows on a 4x2 widget, more when the user stretches it taller. */
export function rowsFor(heightDp?: number) {
  if (!heightDp) return 2
  return Math.max(1, Math.min(6, Math.floor((heightDp - 70) / 34)))
}

const clock = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

export function renderWatchlistWidget(heightDp?: number) {
  const snap = portfolioSnapStore.get()
  const rows = snap ? Math.max(1, rowsFor(heightDp) - 1) : rowsFor(heightDp) // portfolio line takes one row
  return <WatchlistWidget rows={buildRows(watchStore.get())} maxRows={rows} updatedAt={clock()} portfolio={snap} />
}

/** Redraw every placed copy of the widget. Safe to call when no widget is on the home screen. */
export async function updateWidget() {
  try {
    await requestWidgetUpdate({
      widgetName: WIDGET_NAME,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      renderWidget: (info: any) => renderWatchlistWidget(info?.height),
      widgetNotFound: () => {},
    })
  } catch {
    // Widget module missing in this build (e.g. before a native rebuild). Ignore.
  }
}
