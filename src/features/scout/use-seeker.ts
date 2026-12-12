import { useMutation } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useEffect, useRef, useSyncExternalStore } from 'react'
import { siwsNonce, siwsVerify } from './api'
import { lastWalletStore, portfolioSnapStore } from './prefs'
import { createStore } from './storage'
import { updateWidget } from './widget/update-widget'
import { withWalletRetry } from './wallet-errors'

export interface Session {
  address: string
  token: string
  seeker: boolean
  devAllowlisted: boolean
  /** false when no Solana RPC answered, so the Seeker check still has to be done ('Check again'). */
  sgtChecked?: boolean
  verifiedAt: number
}

export const sessionStore = createStore<Session | null>('session.v2', null)

export function useSession() {
  return useSyncExternalStore(sessionStore.subscribe, sessionStore.get)
}

/** Session only when the wallet holds a Seeker Genesis Token. */
export function useSeekerSession() {
  const s = useSession()
  return s?.seeker ? s : null
}

/**
 * Sign-In With Solana, done the safe way (seeker-genesis-token skill):
 * server issues the payload -> ONE wallet prompt (connect + sign) -> server verifies the signature
 * and checks that same address for a Seeker Genesis Token on mainnet -> signed session token.
 * Needs no SOL, so a judge with the Fake Wallet can complete connect + sign on a fresh install.
 */
export function useSignIn() {
  const { account, signIn } = useMobileWallet()

  return useMutation({
    mutationFn: () =>
      withWalletRetry(async () => {
        const issued = await siwsNonce() // fresh one-time nonce on every attempt
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const output: any = await signIn({ ...issued, ...(account ? { address: account.address.toString() } : {}) } as any)
        const address = String(output?.account?.address ?? account?.address ?? '')
        // The server copes with every shape wallets return (raw bytes or base64 text) and reads the
        // signer's address from the signed message itself.
        const res = await siwsVerify({
          address,
          nonce: issued.nonce,
          signature: Array.from(output.signature as Uint8Array),
          signedMessage: Array.from(output.signedMessage as Uint8Array),
        })
        if (res.session) {
          sessionStore.set({ address: res.address, token: res.session, seeker: res.seeker, devAllowlisted: res.devAllowlisted, sgtChecked: res.sgtChecked !== false, verifiedAt: Date.now() })
        }
        return res
      }),
  })
}

/**
 * Keep the Seeker session tied to the connected wallet: disconnect (or switch account) → session cleared,
 * so Home shows "Connect" / "Sign in" again instead of a stale "VERIFIED".
 */
export function useSessionFollowsWallet() {
  const { account } = useMobileWallet()
  const addr = account?.address?.toString() ?? null
  const prev = useRef<string | null>(null)
  useEffect(() => {
    const s = sessionStore.get()
    // addr is null for a moment at app start while the wallet cache loads, so only react to real changes:
    // a connected wallet that went away (disconnect) or a different account.
    if (s && ((prev.current && !addr) || (addr && s.address !== addr))) sessionStore.set(null)
    if (prev.current && !addr) {
      // Disconnected: forget the portfolio shown on the home-screen widget too.
      lastWalletStore.set(null)
      portfolioSnapStore.set(null)
      updateWidget()
    }
    prev.current = addr
  }, [addr])
}

export const useVerifySeeker = useSignIn

export function signOut() {
  sessionStore.set(null)
}
export const clearSeeker = signOut
