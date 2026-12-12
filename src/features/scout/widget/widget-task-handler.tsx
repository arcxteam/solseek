import type { WidgetTaskHandlerProps } from 'react-native-android-widget'
import { fetchPortfolio } from '../api'
import { runAlertCheck } from '../alerts'
import { lastWalletStore, portfolioSnapStore } from '../prefs'
import { watchStore } from '../watchlist'
import { renderWatchlistWidget, WIDGET_NAME } from './update-widget'

/** Refresh prices (and fire any due alerts) with a hard timeout so the widget never hangs. */
async function refresh() {
  lastWalletStore.reload()
  portfolioSnapStore.reload()
  const owner = lastWalletStore.get()
  const portfolio = owner
    ? fetchPortfolio(owner).then((p) => portfolioSnapStore.set({ totalUsd: p.totalUsd, change24hPct: p.change24hPct, at: Date.now() }))
    : Promise.resolve()
  await Promise.race([Promise.allSettled([runAlertCheck({ updateWidget: false }), portfolio]), new Promise((r) => setTimeout(r, 8000))]).catch(() => {})
}

/**
 * Runs headlessly when Android asks for the widget: placed, resized, every 30 min
 * (updatePeriodMillis, Android's minimum), or tapped on the "↻" footer.
 * Register in index.js with registerWidgetTaskHandler(widgetTaskHandler).
 */
export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  if (props.widgetInfo.widgetName !== WIDGET_NAME) return
  const height = props.widgetInfo.height

  switch (props.widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED':
      watchStore.reload()
      await refresh()
      props.renderWidget(renderWatchlistWidget(height))
      break
    case 'WIDGET_CLICK':
      if (props.clickAction === 'REFRESH') {
        await refresh()
        props.renderWidget(renderWatchlistWidget(height))
      }
      break
    default:
      break
  }
}
