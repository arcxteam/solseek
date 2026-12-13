import { Ionicons } from '@expo/vector-icons'
import { useQuery } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import * as Clipboard from 'expo-clipboard'
import { LinearGradient } from 'expo-linear-gradient'
import { Redirect, router, useFocusEffect } from 'expo-router'
import { useCallback, useRef, useState } from 'react'
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { fetchQuotes } from '../api'
import { fmtPct, fmtUsd, shortAddr } from '../format'
import { success, tap } from '../haptics'
import { openToken } from '../open-token'
import { extractAddress } from '../parse-address'
import { setPref, SKR_IMAGE, SKR_MINT, useOnboarded, usePrefs } from '../prefs'
import { C, G, LEVEL } from '../theme'
import { signOut, useSession, useSignIn } from '../use-seeker'
import { useRecentScans, useWatchlist } from '../watchlist'
import { useRefreshOnFocus } from '../use-refresh-on-focus'
import { walletError } from '../wallet-errors'
import { AttributionFooter } from './attribution'
import { RugRadar } from './rug-radar'
import { toast } from './toast'
import { WalletSheet } from './wallet-sheet'
import { GradientButton } from './buttons'
import { Badge, Card, CardTitle, ToggleRow } from './ui'

/** Recent scans shown before "Tap for more". Collapses again every time you come back to Seek. */
const RECENT_VISIBLE = 5

// eslint-disable-next-line @typescript-eslint/no-require-imports
const LOGO = require('../../../../assets/images/logo.png')

/** Home tab (src/app/(tabs)/index.tsx). */
export function ScoutHome() {
  const insets = useSafeAreaInsets()
  const onboarded = useOnboarded()
  const prefs = usePrefs()
  const [text, setText] = useState('')
  const [clip, setClip] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const recent = useRecentScans()
  const watch = useWatchlist()
  const session = useSession()
  const signIn = useSignIn()
  const mw = useMobileWallet()
  const { account, connect } = mw
  const disconnect = (mw as unknown as { disconnect?: () => Promise<void> }).disconnect
  const [showAll, setShowAll] = useState(false)
  const [sheet, setSheet] = useState(false)
  const [tipOpen, setTipOpen] = useState(false)
  const usedClip = useRef<string | null>(null) // an address already opened from the clipboard is not offered again

  const skr = useQuery({ queryKey: ['skr'], queryFn: () => fetchQuotes([SKR_MINT]).then((q) => q[SKR_MINT] ?? null), staleTime: 60_000 })
  const watchQuotes = useQuery({
    enabled: watch.length > 0,
    queryKey: ['home-quotes', watch.map((w) => w.address).join(',')],
    queryFn: () => fetchQuotes(watch.slice(0, 4).map((w) => w.address)),
    refetchInterval: 60_000,
  })
  useRefreshOnFocus(skr.refetch, watchQuotes.refetch)

  // Phone-native shortcut: an address copied in Telegram/X shows up here (can be turned off below).
  // Every time Seek comes back into view: empty search box, short recent list, fresh clipboard check.
  useFocusEffect(
    useCallback(() => {
      setText('')
      setErr(null)
      setBusy(false)
      setShowAll(false)
      if (!prefs.clipboard) return setClip(null)
      Clipboard.hasStringAsync()
        .then(async (has) => (has ? extractAddress(await Clipboard.getStringAsync()) : null))
        .then((a) => setClip(a && a !== usedClip.current ? a : null))
        .catch(() => setClip(null))
    }, [prefs.clipboard]),
  )

  function walletMenu() {
    tap()
    if (!account) return connect().catch((e) => toast('Wallet', { kind: 'error', body: walletError(e).message }))
    setSheet(true)
  }
  const walletAddr = account?.address?.toString() ?? ''
  const copyAddr = () => Clipboard.setStringAsync(walletAddr).then(() => (success(), toast('Address copied', { kind: 'info', icon: 'copy' })))
  const doDisconnect = () =>
    Promise.resolve(disconnect?.())
      .then(() => {
        signOut()
        toast('Wallet disconnected', { kind: 'info', body: 'Tap Connect to use a wallet again.', icon: 'log-out' })
      })
      .catch(() => {})

  if (!onboarded) return <Redirect href="/onboarding" />

  async function go(input: string) {
    const addr = extractAddress(input)
    if (!addr) return setErr('No Solana address found in that text.')
    setErr(null)
    setBusy(true)
    try {
      if (input === clip) usedClip.current = addr
      await openToken(addr)
      setText('') // back on Seek later: the box is empty again
      setClip(null)
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <ScrollView style={{ backgroundColor: C.bg }} contentContainerStyle={[s.wrap, { paddingTop: insets.top + 12 }]}>
      <LinearGradient colors={['#2A0B52', '#0A061400']} style={s.glow} pointerEvents="none" />

      {/* Header */}
      <View style={s.header}>
        <Image source={LOGO} style={s.logo} />
        <Text style={s.brand}>
          <Text style={{ color: C.lime }}>SolSeek</Text>
        </Text>
        <Pressable
          style={[s.walletChip, account && { borderColor: `${C.lime}88` }]}
          onPress={walletMenu}
        >
          <View style={[s.dot, { backgroundColor: account ? C.lime : C.sub }]} />
          <Text style={s.walletText}>{account ? shortAddr(account.address.toString()) : 'Connect'}</Text>
        </Pressable>
      </View>

      <Text style={s.h1} numberOfLines={1} adjustsFontSizeToFit>
        Verdict <Text style={{ color: C.lime }}>before</Text> you ape.
      </Text>
      <Text style={s.tag}>Scan any Solana token. Plain-language risk verdict in seconds.</Text>

      <GradientButton big label="Scan token QR" icon="scan" onPress={() => router.push('/scan')} />

      {clip && (
        <Pressable style={s.clip} onPress={() => go(clip)}>
          <View style={[s.iconBox, { backgroundColor: `${C.purple}22` }]}>
            <Ionicons name="clipboard" size={18} color={C.purple} />
          </View>
          <Text style={s.clipText}>Check {shortAddr(clip)} from clipboard</Text>
          <Ionicons name="chevron-forward" size={18} color={C.sub} />
        </Pressable>
      )}

      <View style={s.pasteRow}>
        <Ionicons name="link" size={18} color={C.blue} style={{ marginLeft: 14 }} />
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Paste address, pump.fun or DexScreener link"
          placeholderTextColor={C.sub}
          style={s.input}
          autoCapitalize="none"
          autoCorrect={false}
          onSubmitEditing={() => go(text)}
        />
        <Pressable onPress={() => go(text)} disabled={busy}>
          <LinearGradient colors={G.blue} style={s.goBtn}>
            <Ionicons name={busy ? 'hourglass' : 'arrow-forward'} size={20} color="#fff" />
          </LinearGradient>
        </Pressable>
      </View>
      {err && <Text style={s.err}>{err}</Text>}

      <Pressable
        style={s.tip}
        onPress={() => {
          tap()
          setTipOpen((v) => !v)
        }}
        accessibilityRole="button"
      >
        <Ionicons name="bulb" size={16} color={C.lime} />
        <Text style={s.tipText}>Select any address in Telegram or X and tap "Seek token".</Text>
        <Ionicons name={tipOpen ? 'chevron-up' : 'help-circle-outline'} size={16} color={C.sub} />
      </Pressable>
      {tipOpen && (
        <View style={s.tipBox}>
          <Text style={s.tipHow}>Check a token without leaving the chat</Text>
          <Text style={s.tipStep}>1. In Telegram, X, Chrome or any app, long-press a token address (or a pump.fun / DexScreener link) to select it.</Text>
          <Text style={s.tipStep}>2. In the text menu that pops up, tap ⋮ / More, then “Seek token”.</Text>
          <Text style={s.tipStep}>3. SolSeek opens straight to that token’s risk verdict. You can also use Share → SolSeek on a link.</Text>
        </View>
      )}

      {/* Seeker + SKR */}
      <LinearGradient colors={G.seeker} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.seeker}>
        <CardTitle
          icon="phone-portrait"
          color={C.lime}
          title={session?.seeker ? 'Seeker mode' : 'Seeker perks'}
          right={session ? <Badge label={session.seeker ? 'VERIFIED' : 'SIGNED IN'} color={session.seeker ? C.lime : C.blue} /> : undefined}
        />
        <Text style={s.sub}>
          {session?.seeker
            ? `Deep scans with top 40 holders, PnL and .skr names. Watch up to 30 tokens.${session.devAllowlisted ? ' (dev allowlist)' : ''}`
            : session?.sgtChecked === false
              ? 'Signed in. Solana was busy, so we could not check for a Seeker Genesis Token yet.'
              : session
                ? 'No Seeker Genesis Token in this wallet, so deep scans stay locked.'
              : 'Sign one message with your wallet (free, no SOL). Our server checks the signature, then looks for your Seeker Genesis Token on mainnet.'}
        </Text>
        {!session ? (
          <GradientButton label="Sign in & verify Seeker" icon="shield-checkmark" colors={G.purple} textColor="#fff" loading={signIn.isPending} onPress={() => signIn.mutate()} />
        ) : (
          <View style={{ gap: 8 }}>
            {session.sgtChecked === false && (
              <GradientButton label="Check Seeker again" icon="refresh" colors={G.purple} textColor="#fff" loading={signIn.isPending} onPress={() => signIn.mutate()} />
            )}
            <Pressable onPress={signOut}>
              <Text style={s.link}>Sign out</Text>
            </Pressable>
          </View>
        )}
        {signIn.isError && <Text style={s.err}>{walletError(signIn.error).message}</Text>}

        <Pressable style={s.skrRow} onPress={() => router.push({ pathname: '/token/[address]', params: { address: SKR_MINT } })}>
          <Image source={{ uri: SKR_IMAGE }} style={s.skrLogo} accessibilityLabel="SKR logo" />
          <View style={{ flex: 1 }}>
            <Text style={s.skrSym}>SKR</Text>
            <Text style={s.small}>Seeker ecosystem token</Text>
          </View>
          <Text style={s.skrPrice}>{fmtUsd(skr.data?.priceUsd ?? null)}</Text>
          <Ionicons name="chevron-forward" size={16} color={C.sub} />
        </Pressable>
      </LinearGradient>

      {/* Rug Radar: newest Solana pools, already judged (portfolio moved to its own tab) */}
      <RugRadar />

      {/* Watchlist preview */}
      {watch.length > 0 && (
        <Pressable onPress={() => router.push('/watchlist')}>
          <Card accent={[C.lime, C.blue]}>
            <CardTitle icon="notifications" title={`SeekMe · ${watch.length} token${watch.length === 1 ? '' : 's'}`} right={<Text style={s.link}>All →</Text>} />
            {watch.slice(0, 4).map((w) => {
              const p = watchQuotes.data?.[w.address]?.priceUsd ?? w.lastPriceUsd ?? null
              const ch = p != null && w.addedPriceUsd ? ((p - w.addedPriceUsd) / w.addedPriceUsd) * 100 : null
              return (
                <View key={w.address} style={s.miniRow}>
                  <Text style={s.miniSym}>{w.symbol}</Text>
                  <Text style={s.miniPrice}>{fmtUsd(p)}</Text>
                  <Text style={[s.miniCh, { color: (ch ?? 0) >= 0 ? C.ok : C.danger }]}>{fmtPct(ch)}</Text>
                </View>
              )
            })}
          </Card>
        </Pressable>
      )}

      {/* Recent scans */}
      {recent.length > 0 && (
        <Card accent={[C.purple, C.blue]}>
          <CardTitle icon="time" color={C.lime} title="Recent scans" right={<Text style={s.small}>{recent.length}</Text>} />
          {(showAll ? recent : recent.slice(0, RECENT_VISIBLE)).map((r) => {
            const lvl = LEVEL[r.riskLevel as keyof typeof LEVEL]
            return (
              <Pressable key={r.address} style={s.recent} onPress={() => router.push({ pathname: '/token/[address]', params: { address: r.address } })}>
                {r.imageUrl ? <Image source={{ uri: r.imageUrl }} style={s.img} /> : <View style={s.img} />}
                <View style={{ flex: 1 }}>
                  <Text style={s.recentSym}>{r.symbol}</Text>
                  <Text style={s.small} numberOfLines={1}>
                    {r.name}
                  </Text>
                </View>
                {lvl && <Badge label={lvl.label.toUpperCase()} color={lvl.color} />}
              </Pressable>
            )
          })}
          {recent.length > RECENT_VISIBLE && (
            <Pressable
              onPress={() => {
                tap()
                setShowAll((v) => !v)
              }}
              style={s.more}
            >
              <Text style={s.link}>{showAll ? 'Show less' : `Tap for more (${recent.length - RECENT_VISIBLE})`}</Text>
              <Ionicons name={showAll ? 'chevron-up' : 'chevron-down'} size={16} color={C.blue} />
            </Pressable>
          )}
        </Card>
      )}

      {/* Preferences */}
      <Card accent={[C.blue, C.purple]}>
        <CardTitle icon="options" color={C.blue} title="Preferences" />
        <ToggleRow icon="notifications" color={C.lime} label="Watchlist alerts" hint="Every 60s in app, ~15 min in background" value={prefs.alerts} onChange={(v) => setPref('alerts', v)} />
        <ToggleRow icon="clipboard" color={C.lime} label="Clipboard detection" hint="Offer addresses you just copied" value={prefs.clipboard} onChange={(v) => setPref('clipboard', v)} />
        <ToggleRow icon="pulse" color={C.lime} label="Haptic feedback" hint="Feel the verdict" value={prefs.haptics} onChange={(v) => setPref('haptics', v)} />
        <ToggleRow
          icon="sparkles"
          color={C.lime}
          label="Seeker deep scan"
          hint={
            session?.seeker
              ? 'Top 40 holders, PnL, .skr names'
              : session
                ? 'Locked: no Seeker Genesis Token in this wallet'
                : 'Locked: sign in above with a Seeker wallet first'
          }
          value={prefs.deepScan && !!session?.seeker}
          disabled={!session?.seeker}
          onChange={(v) => setPref('deepScan', v)}
        />
      </Card>

      <AttributionFooter />
      {account && (
        <WalletSheet
          address={walletAddr}
          open={sheet}
          onClose={() => setSheet(false)}
          onCopy={copyAddr}
          onPortfolio={() => router.push('/portfolio')}
          onDisconnect={doDisconnect}
        />
      )}
    </ScrollView>
  )
}

const s = StyleSheet.create({
  wrap: { padding: 20, gap: 14, paddingBottom: 48 },
  glow: { position: 'absolute', top: 0, left: 0, right: 0, height: 320 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: { width: 36, height: 36, borderRadius: 11 },
  brand: { fontSize: 21, fontWeight: '900', flex: 1 },
  walletChip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.card, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: C.border },
  dot: { width: 8, height: 8, borderRadius: 4 },
  walletText: { color: C.text, fontWeight: '800', fontSize: 13 },
  h1: { color: C.text, fontSize: 34, fontWeight: '900', letterSpacing: -0.8, marginTop: 8 },
  tag: { color: C.sub, fontSize: 15, marginTop: -6 },
  clip: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.card, borderRadius: 18, padding: 12, borderWidth: 1, borderColor: `${C.purple}88` },
  iconBox: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  clipText: { color: C.text, fontWeight: '800', flex: 1 },
  pasteRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 18, borderWidth: 1, borderColor: C.border },
  input: { flex: 1, color: C.text, padding: 14 },
  goBtn: { borderRadius: 13, padding: 11, margin: 5 },
  err: { color: C.danger },
  tip: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  tipText: { color: C.sub, fontSize: 12, flex: 1 },
  tipBox: { backgroundColor: C.card, borderRadius: 16, padding: 12, gap: 5, borderWidth: 1, borderColor: `${C.lime}44`, marginTop: -6 },
  tipHow: { color: C.text, fontWeight: '900', fontSize: 13 },
  tipStep: { color: C.sub, fontSize: 12, lineHeight: 17 },
  seeker: { borderRadius: 22, padding: 16, gap: 10, borderWidth: 1, borderColor: `${C.purple}66` },
  sub: { color: C.sub, fontSize: 13, lineHeight: 18 },
  small: { color: C.sub, fontSize: 12 },
  link: { color: C.blue, fontWeight: '800' },
  skrRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#00000055', borderRadius: 16, padding: 12 },
  skrLogo: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.cardAlt },
  skrLogoText: { color: '#fff', fontWeight: '900' },
  skrSym: { color: C.text, fontWeight: '900' },
  skrPrice: { color: C.lime, fontWeight: '900' },
  miniRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 5, borderTopWidth: 1, borderTopColor: C.border },
  miniSym: { color: C.text, fontWeight: '800', flex: 1 },
  miniPrice: { color: C.text },
  miniCh: { fontWeight: '800', width: 76, textAlign: 'right' },
  recent: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  more: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingTop: 8, borderTopWidth: 1, borderTopColor: C.border },
  img: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.cardAlt },
  recentSym: { color: C.text, fontWeight: '900' },
})
