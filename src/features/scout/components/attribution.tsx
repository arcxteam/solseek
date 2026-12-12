import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native'
import { C } from '../theme'

/*
 * CoinGecko attribution, per https://brand.coingecko.com/resources/attribution-guide :
 * official logo + hyperlink, with "Data powered by" / "On-chain data powered by" written next to it.
 *
 * Put the OFFICIAL logos from the CoinGecko Brand Kit (https://brand.coingecko.com) here:
 *   assets/brand/coingecko.png      (horizontal CoinGecko logo, dark-background version)
 *   assets/brand/geckoterminal.png  (horizontal GeckoTerminal logo, dark-background version)
 * The kit ships 1×1 placeholders so the build never breaks; while a placeholder is in place the
 * brand name is shown as text instead, so the attribution is always visible.
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const CG_LOGO = require('../../../../assets/brand/coingecko.png')
// eslint-disable-next-line @typescript-eslint/no-require-imports
const GT_LOGO = require('../../../../assets/brand/geckoterminal.png')

const isReal = (src: number) => (Image.resolveAssetSource(src)?.width ?? 0) > 1

/** True when the official brand-kit logo has been added (else the brand name is shown as text). */
export const hasOfficialLogo = (kind: 'price' | 'onchain') => isReal(kind === 'price' ? CG_LOGO : GT_LOGO)

/** Exact phrases from the CoinGecko attribution guide: logo form vs text-only form. */
export function attributionPrefix(kind: 'price' | 'onchain') {
  const logo = hasOfficialLogo(kind)
  if (kind === 'onchain') return logo ? 'On-chain data powered by' : 'On-chain data provided by'
  return logo ? 'Data powered by' : 'Data provided by'
}

const LINKS = {
  price: 'https://www.coingecko.com/?utm_source=solseek&utm_medium=referral',
  api: 'https://www.coingecko.com/en/api?utm_source=solseek&utm_medium=referral',
  onchain: 'https://www.geckoterminal.com/?utm_source=solseek&utm_medium=referral',
}

export function BrandLogo({ kind = 'price', height = 16 }: { kind?: 'price' | 'onchain'; height?: number }) {
  const src = kind === 'price' ? CG_LOGO : GT_LOGO
  if (!isReal(src)) return <Text style={[s.word, { fontSize: height * 0.8 }]}>{kind === 'price' ? 'CoinGecko' : 'GeckoTerminal'}</Text>
  const meta = Image.resolveAssetSource(src)
  return <Image source={src} style={{ height, width: meta?.width && meta?.height ? (height * meta.width) / meta.height : height * 4.5 }} resizeMode="contain" accessibilityLabel={kind === 'price' ? 'CoinGecko' : 'GeckoTerminal'} />
}

export function Attribution({ kind = 'onchain', align = 'center' }: { kind?: 'onchain' | 'price'; align?: 'center' | 'left' }) {
  return (
    <Pressable onPress={() => Linking.openURL(LINKS[kind])} hitSlop={8} accessibilityRole="link" style={[s.row, align === 'left' && { justifyContent: 'flex-start' }]}>
      <Text style={s.t}>{attributionPrefix(kind === 'onchain' ? 'onchain' : 'price')}</Text>
      <BrandLogo kind={kind === 'onchain' ? 'onchain' : 'price'} />
    </Pressable>
  )
}

/**
 * Footer used where both kinds of data appear (Home, Markets, Portfolio): CoinGecko for prices / market data,
 * GeckoTerminal for on-chain data, exactly as the CoinGecko attribution guide splits them.
 */
export function AttributionFooter() {
  return (
    <View style={s.footer}>
      <Attribution kind="price" />
      <Attribution kind="onchain" />
      <Pressable onPress={() => Linking.openURL(LINKS.api)} accessibilityRole="link">
        <Text style={s.t}>Powered by CoinGecko API</Text>
      </Pressable>
    </View>
  )
}

const s = StyleSheet.create({
  footer: { alignItems: 'center', gap: 0, marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginVertical: 8 },
  t: { color: C.sub, fontSize: 11 },
  word: { color: C.lime, fontWeight: '900' },
})

