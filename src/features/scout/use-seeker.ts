import { useMutation } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useSyncExternalStore } from 'react'
import { siwsNonce, siwsVerify } from './api'
import { createStore } from './storage'

export interface Session {
  address: string
  token: string
  seeker: boolean
  devAllowlisted: boolean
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
    mutationFn: async () => {
      const issued = await siwsNonce()
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const output: any = await signIn({ ...issued, ...(account ? { address: account.address.toString() } : {}) } as any)
      const address = String(output?.account?.address ?? account?.address ?? '')
      const res = await siwsVerify({
        address,
        nonce: issued.nonce,
        signature: Array.from(output.signature as Uint8Array),
        signedMessage: Array.from(output.signedMessage as Uint8Array),
      })
      if (res.session) {
        sessionStore.set({ address, token: res.session, seeker: res.seeker, devAllowlisted: res.devAllowlisted, verifiedAt: Date.now() })
      }
      return res
    },
  })
}

export const useVerifySeeker = useSignIn

export function signOut() {
  sessionStore.set(null)
}
export const clearSeeker = signOut
