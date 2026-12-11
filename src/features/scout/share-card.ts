import { getBase58Decoder } from '@solana/kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import * as Sharing from 'expo-sharing'
import type { ComponentRef, RefObject } from 'react'
import { Share, type View } from 'react-native'
import { captureRef } from 'react-native-view-shot'
import { LEVEL } from './theme'
import type { Report } from './types'

/** Screenshot the verdict card and open the Android share sheet (Telegram, X, WhatsApp...). */
export async function shareVerdictImage(ref: RefObject<ComponentRef<typeof View> | null>, r: Report) {
  const caption = `${LEVEL[r.risk.level].emoji} ${r.symbol}: ${r.risk.score}/100 (${LEVEL[r.risk.level].label}) on SolSeek\n${r.address}\nData provided by CoinGecko`
  try {
    if (!ref.current) throw new Error('card not mounted')
    const uri = await captureRef(ref as never, { format: 'png', quality: 1, result: 'tmpfile' })
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: caption })
      return
    }
  } catch {
    // fall through to a text share
  }
  await Share.share({ message: caption })
}

export function verdictMessage(r: Report) {
  return [
    'SolSeek verdict',
    `Token: ${r.symbol} ${r.address}`,
    `Risk: ${r.risk.score}/100 (${LEVEL[r.risk.level].label})`,
    `Checked at: ${r.updatedAt}`,
    'Data provided by CoinGecko',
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
