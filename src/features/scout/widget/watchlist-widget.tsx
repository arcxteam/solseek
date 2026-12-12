import { FlexWidget, TextWidget } from 'react-native-android-widget'
import { fmtPct, fmtUsd } from '../format'

// Widget colors must be literal hex strings.
const W = {
  bg: '#0A0614',
  row: '#140C24',
  text: '#F4F0FF',
  sub: '#9A8DB5',
  accent: '#B8FF2C',
  danger: '#FF3D3D',
  ok: '#9BFF3A',
  warn: '#FF9F1C',
} as const

export interface WidgetRow {
  address: string
  symbol: string
  priceUsd: number | null
  changePct: number | null // since added to the watchlist
  liqDropPct: number | null
  alarmPct: number
}

export interface WidgetPortfolio {
  totalUsd: number
  change24hPct: number | null
}

export function WatchlistWidget({
  rows,
  maxRows,
  updatedAt,
  portfolio,
}: {
  rows: WidgetRow[]
  maxRows: number
  updatedAt: string
  portfolio?: WidgetPortfolio | null
}) {
  return (
    <FlexWidget
      style={{ height: 'match_parent', width: 'match_parent', backgroundColor: W.bg, borderRadius: 20, padding: 12, flexDirection: 'column' }}
    >
      {/* Header */}
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
        <TextWidget text="SolSeek" style={{ fontSize: 15, color: W.accent, fontWeight: 'bold' }} clickAction="OPEN_APP" />
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'solseek://scan' }}
          style={{ backgroundColor: W.accent, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 }}
        >
          <TextWidget text="📷 Scan" style={{ fontSize: 13, color: W.bg, fontWeight: 'bold' }} />
        </FlexWidget>
      </FlexWidget>

      {/* Portfolio of the last connected wallet (tap → Portfolio screen) */}
      {portfolio && (
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'solseek://portfolio' }}
          style={{ width: 'match_parent', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#2A0B52', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, marginBottom: 4 }}
        >
          <TextWidget text="My portfolio" style={{ fontSize: 12, color: W.sub }} />
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
            <TextWidget text={fmtUsd(portfolio.totalUsd)} style={{ fontSize: 15, color: W.text, fontWeight: 'bold', marginRight: 8 }} />
            <TextWidget text={fmtPct(portfolio.change24hPct)} style={{ fontSize: 12, color: (portfolio.change24hPct ?? 0) >= 0 ? W.ok : W.danger }} />
          </FlexWidget>
        </FlexWidget>
      )}

      {/* Rows */}
      {rows.length === 0 ? (
        <FlexWidget clickAction="OPEN_APP" style={{ flex: 1, width: 'match_parent', justifyContent: 'center', alignItems: 'center' }}>
          <TextWidget text="No tokens watched yet" style={{ fontSize: 13, color: W.text }} />
          <TextWidget text="Scan a token and tap 🔔 SeekMe" style={{ fontSize: 12, color: W.sub }} />
        </FlexWidget>
      ) : (
        <FlexWidget style={{ flex: 1, width: 'match_parent', flexDirection: 'column' }}>
          {rows.slice(0, maxRows).map((r) => {
            const danger = r.liqDropPct != null && r.liqDropPct >= r.alarmPct
            const warn = !danger && r.liqDropPct != null && r.liqDropPct >= r.alarmPct / 2
            const sub = danger || warn ? `⚠ liq −${(r.liqDropPct ?? 0).toFixed(0)}%` : fmtPct(r.changePct)
            const subColor = danger ? W.danger : warn ? W.warn : (r.changePct ?? 0) >= 0 ? W.ok : W.danger
            return (
              <FlexWidget
                key={r.address}
                clickAction="OPEN_URI"
                clickActionData={{ uri: `solseek://token/${r.address}` }}
                style={{
                  width: 'match_parent',
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  backgroundColor: W.row,
                  borderRadius: 10,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  marginBottom: 4,
                }}
              >
                <TextWidget text={r.symbol} style={{ fontSize: 14, color: W.text, fontWeight: 'bold' }} />
                <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <TextWidget text={fmtUsd(r.priceUsd)} style={{ fontSize: 14, color: W.text, marginRight: 8 }} />
                  <TextWidget text={sub} style={{ fontSize: 12, color: subColor }} />
                </FlexWidget>
              </FlexWidget>
            )
          })}
        </FlexWidget>
      )}

      {/* Footer: required CoinGecko attribution + tap to refresh */}
      <FlexWidget clickAction="REFRESH" style={{ width: 'match_parent', flexDirection: 'row', justifyContent: 'space-between' }}>
        <TextWidget text="Data provided by CoinGecko" style={{ fontSize: 10, color: W.sub }} />
        <TextWidget text={`↻ ${updatedAt}`} style={{ fontSize: 10, color: W.sub }} />
      </FlexWidget>
    </FlexWidget>
  )
}
