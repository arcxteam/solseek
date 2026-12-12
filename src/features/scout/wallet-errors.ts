/**
 * Turn Mobile Wallet Adapter errors into one clear sentence, and tell us whether a silent retry makes sense.
 * "Cancelled" from the Fake Wallet usually means the wallet session closed before it answered (MIUI / HyperOS
 * battery saver, or switching apps too early), not that the user said no.
 */
export function walletError(e: unknown): { message: string; retry: boolean } {
  const raw = `${(e as { code?: unknown })?.code ?? ''} ${(e as Error)?.message ?? e}`.toLowerCase()
  if (/not.?found|no .*wallet|activitynotfound|no installed/.test(raw))
    return { message: 'No Solana wallet app found. Install Phantom, Solflare or the Fake Wallet, then try again.', retry: false }
  if (/declin|reject|denied|user/.test(raw)) return { message: 'Cancelled in the wallet. Tap again when you are ready.', retry: false }
  if (/session|closed|cancel|timeout|timed out|websocket|association|interrupted/.test(raw))
    return { message: 'The wallet closed before it finished. Try again and stay in the wallet until it sends you back.', retry: true }
  if (/nonce_invalid|nonce_mismatch/.test(raw)) return { message: 'That sign-in expired. Tap to sign in again.', retry: true }
  if (/signature_invalid|bad_signature|bad_message|not_a_siws|wrong_domain/.test(raw))
    return { message: 'The wallet returned a signature our server could not verify. Please try again.', retry: false }
  if (/rpc_unavailable/.test(raw)) return { message: 'Solana RPC is busy. Your wallet is fine, please try again in a moment.', retry: false }
  if (/network|failed to fetch|http_5/.test(raw)) return { message: 'No connection to SolSeek. Check your internet and try again.', retry: false }
  return { message: (e as Error)?.message ?? 'Something went wrong with the wallet.', retry: false }
}

export class WalletError extends Error {}

/** Run a wallet action; if the session dropped (not a user decline), try once more after a short pause. */
export async function withWalletRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn()
  } catch (e) {
    const w = walletError(e)
    if (!w.retry) throw new WalletError(w.message)
    await new Promise((r) => setTimeout(r, 700))
    try {
      return await fn()
    } catch (e2) {
      throw new WalletError(walletError(e2).message)
    }
  }
}
