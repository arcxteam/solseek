import { Ionicons } from '@expo/vector-icons'
import { useQuery } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useEffect, useMemo, useState } from 'react'
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { fetchBalance, fetchOrder, fetchQuotes } from '../api'
import { fmtUsd, fromRaw, pctOf, toRaw } from '../format'
import { failure, success, tap } from '../haptics'
import { C, G } from '../theme'
import type { Report } from '../types'
import { SOL_MINT, useJupiterSwap } from '../use-swap'
import { GradientButton } from './buttons'
import { toast } from './toast'
import { Chip } from './ui'

const BULL_SOL = ['0.01', '0.05', '0.1'] // 3 chips, same as Bear (25 / 50 / 100%)
const BEAR_PCT = ['25', '50', '100']
const SOL_FEE_RESERVE = 0.01 // kept back when using "Max" on a Bull
// Network fee + a one-time token account (~0.00204 SOL rent) when you buy a token for the first time.
const MIN_SOL_LEFT = 0.003

const num = (s: string) => {
  const n = Number(s.replace(',', '.'))
  return Number.isFinite(n) && n > 0 ? n : 0
}

/**
 * Bull = buy with SOL, Bear = sell for SOL (Jupiter, signed in the wallet over MWA).
 * Quick chips OR type your own amount: in SOL / USD for a Bull, in tokens / USD for a Bear.
 */
export function TradePanel({ report, mode, onClose }: { report: Report; mode: 'buy' | 'sell'; onClose: () => void }) {
  const bull = mode === 'buy'
  const { account } = useMobileWallet()
  const owner = account?.address?.toString()
  const swap = useJupiterSwap()
  const [chip, setChip] = useState<string | null>(bull ? '0.05' : '50')
  const [input, setInput] = useState('')
  const [unit, setUnit] = useState<'base' | 'usd'>('base') // base = SOL for Bull, the token for Bear
  useEffect(() => {
    setChip(bull ? '0.05' : '50')
    setInput('')
    setUnit('base')
  }, [bull])

  const inputMint = bull ? SOL_MINT : report.address
  const outputMint = bull ? report.address : SOL_MINT
  const balance = useQuery({ enabled: !!owner, queryKey: ['balance', owner, inputMint], queryFn: () => fetchBalance(owner!, inputMint), staleTime: 10_000, retry: 2 })
  const solPx = useQuery({ queryKey: ['sol-price'], queryFn: () => fetchQuotes([SOL_MINT]).then((q) => q[SOL_MINT]?.priceUsd ?? null), staleTime: 30_000 })
  const inDec = balance.data?.decimals ?? (bull ? 9 : (report.decimals ?? 6))
  const baseSym = bull ? 'SOL' : report.symbol
  const basePx = bull ? solPx.data ?? null : report.priceUsd // USD per 1 base unit
  const balRaw = BigInt(balance.data?.raw ?? '0')

  const amount = useMemo(() => {
    if (chip) return bull ? toRaw(chip, 9) : pctOf(balRaw, Number(chip))
    const v = num(input)
    if (!v) return 0n
    const base = unit === 'usd' ? (basePx ? v / basePx : 0) : v
    return base > 0 ? toRaw(base.toFixed(inDec), inDec) : 0n
  }, [chip, input, unit, bull, balRaw, basePx, inDec])

  const overBalance = !!owner && balance.isSuccess && amount > balRaw
  const baseUi = Number(amount) / 10 ** inDec
  const equiv = input && !chip ? (unit === 'usd' ? `≈ ${baseUi.toLocaleString('en-US', { maximumFractionDigits: 6 })} ${baseSym}` : basePx ? `≈ ${fmtUsd(baseUi * basePx)}` : '') : ''

  // Live Jupiter quote with no wallet involved, so anyone (including a judge with no funds) sees the real price.
  const quote = useQuery({
    enabled: amount > 0n,
    queryKey: ['quote', inputMint, outputMint, amount.toString()],
    queryFn: () => fetchOrder({ inputMint, outputMint, amount: amount.toString() }),
    refetchInterval: 15_000,
  })

  const outDec = bull ? (report.decimals ?? 6) : 9
  const outUi = quote.data ? Number(BigInt(quote.data.outAmount)) / 10 ** outDec : null
  const outUsd = outUi != null ? outUi * ((bull ? report.priceUsd : solPx.data) ?? 0) || null : null
  const noBalance = !bull && !!owner && balance.isSuccess && balRaw === 0n
  // Not a SolSeek minimum: Solana itself needs a little SOL left for fees and the token account.
  const solLeft = bull && balance.isSuccess ? (Number(balRaw) - Number(amount)) / 1e9 : null
  const lowSol = solLeft != null && amount > 0n && solLeft < MIN_SOL_LEFT && !overBalance
  // Which DEXes Jupiter picked (Metis splits across Raydium, Orca, Meteora DLMM, …; RFQ = market maker).
  const venues = [...new Set((quote.data?.routePlan ?? []).map((r) => r.swapInfo?.label).filter(Boolean))].slice(0, 3)
  const impact = quote.data?.priceImpact

  useEffect(() => {
    if (swap.isSuccess) {
      success()
      toast(bull ? 'Bull confirmed' : 'Bear confirmed', { body: `${bull ? 'Bought' : 'Sold'} ${report.symbol} on mainnet`, icon: bull ? 'flash' : 'trending-down' })
    }
    if (swap.isError) {
      failure()
      toast('Swap failed', { kind: 'error', body: (swap.error as Error)?.message })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [swap.isSuccess, swap.isError])

  const setMax = () => {
    tap()
    if (!bull) return setChip('100')
    const max = Math.max(0, Number(balRaw) / 1e9 - SOL_FEE_RESERVE)
    setChip(null)
    setUnit('base')
    setInput(max ? max.toFixed(4) : '')
  }

  const accent = bull ? C.lime : C.danger

  return (
    <View style={s.panel}>
      <View style={s.head}>
        <View>
          <Text style={s.title}>
            {bull ? 'Bull' : 'Bear'} {report.symbol}
          </Text>
          <Text style={s.sub}>{bull ? 'Buy with SOL' : 'Sell for SOL'}</Text>
        </View>
        <Pressable onPress={onClose} hitSlop={12}>
          <Ionicons name="close" size={22} color={C.sub} />
        </Pressable>
      </View>

      {report.risk.level === 'avoid' && bull && (
        <View style={s.warnBox}>
          <Ionicons name="warning" size={16} color={C.danger} />
          <Text style={s.warn}>SolSeek rates this token "Avoid". Only go Bull if you accept losing it all.</Text>
        </View>
      )}

      <View style={s.row}>
        {(bull ? BULL_SOL : BEAR_PCT).map((o) => (
          <Chip
            key={o}
            label={bull ? `${o} SOL` : `${o}%`}
            on={chip === o}
            onPress={() => {
              setChip(o)
              setInput('')
            }}
            color={accent}
          />
        ))}
      </View>

      {/* Own amount */}
      <View style={[s.inputRow, !chip && input ? { borderColor: accent } : null]}>
        <TextInput
          value={input}
          onChangeText={(t) => {
            setInput(t.replace(/[^0-9.,]/g, ''))
            setChip(null)
          }}
          keyboardType="decimal-pad"
          placeholder={unit === 'usd' ? 'Amount in USD' : `Amount in ${baseSym}`}
          placeholderTextColor={C.sub}
          style={s.input}
        />
        <View style={s.units}>
          {(['base', 'usd'] as const).map((u) => (
            <Pressable
              key={u}
              onPress={() => {
                tap()
                setUnit(u)
                setChip(null)
              }}
              style={[s.unit, unit === u && { backgroundColor: accent }]}
            >
              <Text style={[s.unitText, unit === u && { color: bull ? C.onLime : '#fff' }]} numberOfLines={1}>
                {u === 'usd' ? 'USD' : baseSym}
              </Text>
            </Pressable>
          ))}
        </View>
        {owner && (
          <Pressable onPress={setMax} hitSlop={8} style={s.max}>
            <Text style={[s.maxText, { color: accent }]}>MAX</Text>
          </Pressable>
        )}
      </View>
      {!!equiv && <Text style={s.fine}>{equiv}</Text>}
      {overBalance && <Text style={s.err}>More than your balance.</Text>}
      {lowSol && (
        <View style={s.warnBox}>
          <Ionicons name="information-circle" size={16} color={C.warn} />
          <Text style={[s.warn, { color: C.warn }]}>
            Keep about {MIN_SOL_LEFT} SOL after the swap for network fees and the new token account. SolSeek has no minimum trade size.
          </Text>
        </View>
      )}

      <View style={[s.quote, { borderLeftColor: accent }]}>
        <Text style={s.sub}>You receive (est.)</Text>
        <Text style={s.quoteBig}>
          {quote.isFetching && !quote.data ? '…' : outUi != null ? `${outUi.toLocaleString('en-US', { maximumFractionDigits: 4 })} ${bull ? report.symbol : 'SOL'}` : '—'}
        </Text>
        {outUsd != null && <Text style={s.sub}>≈ {fmtUsd(outUsd)} at CoinGecko price</Text>}
        {quote.data?.router && (
          <Text style={s.fine}>
            Best route: {venues.length ? venues.join(' + ') : quote.data.router === 'jupiterz' ? 'Jupiter RFQ market maker' : quote.data.router}
            {` · ${quote.data.router} via Jupiter`}
            {impact != null && Math.abs(impact) >= 0.01 ? ` · impact ${impact.toFixed(2)}%` : ''}
          </Text>
        )}
      </View>

      {owner ? (
        <Pressable onPress={() => balance.refetch()} style={s.balRow} hitSlop={6}>
          <Ionicons name="wallet-outline" size={15} color={C.sub} />
          <Text style={s.sub}>
            Balance:{' '}
            <Text style={s.balVal}>
              {balance.isSuccess
                ? `${fromRaw(balance.data.raw, inDec, 6)} ${baseSym}`
                : balance.isError
                  ? 'unavailable · tap to retry'
                  : 'loading…'}
            </Text>
            {balance.isSuccess && basePx ? <Text style={s.sub}> ≈ {fmtUsd((Number(balance.data.raw) / 10 ** inDec) * basePx)}</Text> : null}
          </Text>
        </Pressable>
      ) : (
        <Text style={s.sub}>Your wallet opens to connect, then to approve. One flow.</Text>
      )}

      <GradientButton
        label={noBalance ? `No ${report.symbol} to sell` : owner ? `${bull ? 'Bull' : 'Bear'} ${report.symbol}` : `Connect & ${bull ? 'Bull' : 'Bear'}`}
        icon={bull ? 'flash' : 'trending-down'}
        colors={bull ? G.buy : G.sell}
        textColor={bull ? C.onLime : '#fff'}
        loading={swap.isPending}
        disabled={noBalance || overBalance || amount === 0n}
        onPress={() => swap.mutate({ inputMint, outputMint, amount })}
      />

      {swap.isError && <Text style={s.err}>{(swap.error as Error).message}</Text>}
      {swap.isSuccess && (
        <Pressable onPress={() => Linking.openURL(`https://solscan.io/tx/${swap.data.signature}`)} style={s.okBox}>
          <Ionicons name="checkmark-circle" size={18} color={C.ok} />
          <Text style={s.ok}>Confirmed on mainnet. View on Solscan</Text>
        </Pressable>
      )}
      <Text style={s.fine}>Routed by Jupiter (Metis, RFQ, Dflow and OKX compete for the best price) · signed in your wallet with Mobile Wallet Adapter. Confirm in the wallet within about 30 seconds.</Text>
    </View>
  )
}

const s = StyleSheet.create({
  panel: { backgroundColor: C.cardAlt, borderRadius: 22, padding: 16, gap: 12, borderWidth: 1, borderColor: C.border },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: C.text, fontSize: 20, fontWeight: '900' },
  sub: { color: C.sub, fontSize: 13 },
  warnBox: { flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: '#FF3D3D18', borderRadius: 12, padding: 10 },
  warn: { color: C.danger, fontWeight: '700', flex: 1 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  inputRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 16, borderWidth: 1.5, borderColor: C.border, paddingLeft: 12, gap: 6 },
  input: { flex: 1, color: C.text, fontSize: 18, fontWeight: '800', paddingVertical: 12 },
  units: { flexDirection: 'row', backgroundColor: C.cardAlt, borderRadius: 10, padding: 3, gap: 3 },
  unit: { borderRadius: 8, paddingHorizontal: 9, paddingVertical: 6, maxWidth: 84 },
  unitText: { color: C.sub, fontWeight: '900', fontSize: 12 },
  max: { paddingHorizontal: 10, paddingVertical: 12 },
  maxText: { fontWeight: '900', fontSize: 12 },
  quote: { backgroundColor: C.card, borderRadius: 16, padding: 14, gap: 2, borderLeftWidth: 3 },
  quoteBig: { color: C.text, fontSize: 24, fontWeight: '900' },
  err: { color: C.danger },
  okBox: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  ok: { color: C.ok, fontWeight: '800' },
  fine: { color: C.sub, fontSize: 11 },
  balRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  balVal: { color: C.text, fontWeight: '900' },
})
