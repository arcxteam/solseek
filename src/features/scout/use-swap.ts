import {
  getBase64Decoder,
  getBase64Encoder,
  getTransactionDecoder,
  getTransactionEncoder,
} from '@solana/kit'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { executeOrder, fetchOrder } from './api'

export const SOL_MINT = 'So11111111111111111111111111111111111111112'

export interface SwapInput {
  inputMint: string
  outputMint: string
  amount: bigint // smallest units of inputMint
}

/**
 * Jupiter Meta-Aggregator swap signed with Mobile Wallet Adapter:
 *   proxy /order (taker = connected wallet)  ->  MWA signTransaction  ->  proxy /execute (Jupiter lands it)
 * Sign-only (not sign-and-send) because JupiterZ routes need a market-maker co-signature added in /execute.
 */
export function useJupiterSwap() {
  const { account, connect, signTransaction } = useMobileWallet()
  const qc = useQueryClient()

  return useMutation({
    mutationFn: async ({ inputMint, outputMint, amount }: SwapInput) => {
      if (amount <= 0n) throw new Error('Amount must be greater than zero')
      // Connect inside the mutation so a first-time user goes connect -> sign in one tap.
      const acct = account ?? (await connect())

      const order = await fetchOrder({ inputMint, outputMint, amount: amount.toString(), taker: acct.address.toString() })
      if (!order.transaction) throw new Error(order.errorMessage ?? 'No route available for this trade')

      const unsigned = getTransactionDecoder().decode(getBase64Encoder().encode(order.transaction))
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const signed = await signTransaction(unsigned as any)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const signedB64 = getBase64Decoder().decode(getTransactionEncoder().encode(signed as any))

      const result = await executeOrder({ signedTransaction: signedB64, requestId: order.requestId })
      if (result.status !== 'Success') throw new Error(`Swap failed (code ${result.code})`)
      return { ...result, router: order.router }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['balance'] }),
  })
}
