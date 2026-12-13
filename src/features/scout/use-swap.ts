import {
  getBase64Decoder,
  getBase64Encoder,
  getTransactionDecoder,
  getTransactionEncoder,
} from '@solana/kit'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { executeOrder, fetchOrder } from './api'
import { toast } from './components/toast'
import type { JupExecute, JupOrder } from './types'

export const SOL_MINT = 'So11111111111111111111111111111111111111112'

export interface SwapInput {
  inputMint: string
  outputMint: string
  amount: bigint // smallest units of inputMint
}

/** /execute codes where a fresh order + new signature can still succeed (quote / blockhash went stale). */
const STALE = new Set([-1, -1004, -1005, -2003])

/** Jupiter /order and /execute error codes → one plain sentence (developers.jup.ag › Order and Execute › Error codes). */
export function swapErrorMessage(code: number, router?: string): string {
  if (code === -1005 || code === -1004)
    return 'The quote expired while the wallet was open (Solana blockhashes last about a minute). Tap again and confirm a bit faster.'
  if (code === -1 || code === -2003) return 'The quote expired. Tap again for a fresh one.'
  if (code === -1000 || code === -2000) return 'The network did not land the swap in time. Nothing was spent. Try again.'
  if (code === -1003) return 'The wallet did not fully sign the swap. Try again.'
  if (code === -2 || code === -3 || code === -1002 || code === -2002) return 'The wallet returned a transaction Jupiter could not accept. Try again or use another wallet.'
  if (code === -2004) return 'The market maker rejected this quote. Try again.'
  return `Swap failed (code ${code}${router ? `, ${router}` : ''}). Nothing was spent.`
}

export function orderErrorMessage(o: JupOrder) {
  const agg = o.router !== 'jupiterz'
  if (o.errorCode === 1) return agg ? 'Not enough balance for this amount.' : 'Not enough balance to fund this swap.'
  if (o.errorCode === 2) return agg ? 'Not enough SOL left for network fees. Keep about 0.003 SOL in the wallet.' : 'A token account is missing for this swap.'
  if (o.errorCode === 3) return agg ? 'This amount is below the minimum for a gasless swap. Add a little SOL for fees.' : 'This quote could not be built. Try again.'
  return o.errorMessage ?? 'No route available for this trade.'
}

/**
 * Jupiter Meta-Aggregator swap signed with Mobile Wallet Adapter:
 *   proxy /order (taker = connected wallet)  ->  MWA signTransaction  ->  proxy /execute (Jupiter lands it)
 * Sign-only (not sign-and-send) because JupiterZ routes need a market-maker co-signature added in /execute.
 * Every route source competes inside /order (Metis across Raydium, Orca, Meteora DLMM…, JupiterZ RFQ, Dflow, OKX).
 *
 * The order is fetched right before the wallet opens. If the wallet took so long that the blockhash expired
 * (/execute -1005 etc.), SolSeek fetches a fresh order once and asks the wallet to sign again.
 */
export function useJupiterSwap() {
  const { account, connect, signTransaction } = useMobileWallet()
  const qc = useQueryClient()

  return useMutation({
    mutationFn: async ({ inputMint, outputMint, amount }: SwapInput) => {
      if (amount <= 0n) throw new Error('Amount must be greater than zero')
      // Connect inside the mutation so a first-time user goes connect -> sign in one tap.
      const acct = account ?? (await connect())
      const taker = acct.address.toString()

      const attempt = async (): Promise<{ result: JupExecute; order: JupOrder }> => {
        const order = await fetchOrder({ inputMint, outputMint, amount: amount.toString(), taker })
        if (!order.transaction) throw new Error(orderErrorMessage(order))
        const unsigned = getTransactionDecoder().decode(getBase64Encoder().encode(order.transaction))
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const signed = await signTransaction(unsigned as any)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const signedB64 = getBase64Decoder().decode(getTransactionEncoder().encode(signed as any))
        const result = await executeOrder({ signedTransaction: signedB64, requestId: order.requestId })
        return { result, order }
      }

      let { result, order } = await attempt()
      if (result.status !== 'Success' && STALE.has(result.code)) {
        toast('Quote refreshed', { kind: 'info', body: 'The first quote expired. Confirm once more in your wallet.', icon: 'refresh' })
        ;({ result, order } = await attempt())
      }
      if (result.status !== 'Success') throw new Error(swapErrorMessage(result.code, order.router))
      return { ...result, router: order.router }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['balance'] }),
  })
}
