import { getBase58Decoder } from '@solana/kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import * as Clipboard from 'expo-clipboard'
import * as Sharing from 'expo-sharing'
import type { ComponentRef, RefObject } from 'react'
import { Share, type View } from 'react-native'
import { captureRef } from 'react-native-view-shot'
import ShareIntent from '../../../modules/share-intent'
import { verdictLink } from './api'
import { fmtUsd, shortAddr } from './format'
import { LEVEL } from './theme'
import type { Report } from './types'

export const APK_LINK = 'https://github.com/arcxteam/solseek/releases/latest'

/** The text that travels with the image: verdict, top red flags, links back to the token and the app. */
export function verdictCaption(r: Report, signed?: { signer: string; signature: string } | null) {
  const lvl = LEVEL[r.risk.level]
  const flags = r.risk.reasons.filter((x) => x.severity !== 'info' && x.severity !== 'good').slice(0, 3)
  return [
    `${lvl.emoji} ${r.symbol} (${r.name}) scored ${r.risk.score}/100: ${lvl.label} on SolSeek`,
    ...(flags.length ? flags.map((f) => `• ${f.title}`) : ['• No major red flags found']),
    `Price ${fmtUsd(r.priceUsd)} · Liquidity ${fmtUsd(r.liquidityUsd)}`,
    ...(signed ? [`✍️ Signed by ${shortAddr(signed.signer)} (sig ${signed.signature.slice(0, 12)}…)`] : []),
    '',
    `🔎 Live verdict: ${verdictLink(r.address)}`,
    `📲 Get SolSeek for Android: ${APK_LINK}`,
    '',
    `${r.address}`,
    'On-chain data provided by GeckoTerminal · Powered by CoinGecko API',
  ].join('\n')
}

/**
 * Screenshot the verdict card and share it WITH its caption (one post: image + text + links).
 * v0.2.0 builds do it natively; if the native function is missing (older build) the image is shared and the
 * caption is put on the clipboard so it can be pasted under the image.
 */
export async function shareVerdictImage(
  ref: RefObject<ComponentRef<typeof View> | null>,
  r: Report,
  signed?: { signer: string; signature: string } | null,
): Promise<'native' | 'image+clipboard' | 'text'> {
  const caption = verdictCaption(r, signed)
  const title = `${r.symbol} on SolSeek`
  try {
    if (!ref.current) throw new Error('card not mounted')
    const uri = await captureRef(ref as never, { format: 'png', quality: 1, result: 'tmpfile' })
    if (ShareIntent?.shareImage) {
      ShareIntent.shareImage(uri, caption, title)
      return 'native'
    }
    if (await Sharing.isAvailableAsync()) {
      await Clipboard.setStringAsync(caption)
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: title })
      return 'image+clipboard'
    }
  } catch {
    // fall through to a text share
  }
  await Share.share({ message: caption, title })
  return 'text'
}

export function verdictMessage(r: Report) {
  return [
    'SolSeek verdict',
    `Token: ${r.symbol} ${r.address}`,
    `Risk: ${r.risk.score}/100 (${LEVEL[r.risk.level].label})`,
    `Checked at: ${r.updatedAt}`,
    'On-chain data provided by GeckoTerminal',
  ].join('\n')
}

/**
 * Off-chain attestation: the user's wallet signs the verdict text over MWA (no SOL, no transaction).
 * The base58 signature is printed on the shared card so anyone can verify who vouched for the scan.
 */
export function useSignVerdict() {
  const { account, connect, signMessages } = useMobileWallet()
  return async (r: Report) => {
    const acct = account ?? (await connect())
    const sig = await signMessages(new TextEncoder().encode(verdictMessage(r)))
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const bytes: Uint8Array = (sig as any)?.signature ?? (Array.isArray(sig) ? sig[0] : sig)
    return { signer: acct.address.toString(), signature: getBase58Decoder().decode(bytes) }
  }
}
