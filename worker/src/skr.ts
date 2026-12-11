import { getPrimarySkrDomain } from '@solana-mobile/skr-domain'
import { address as toAddress, createSolanaRpc } from '@solana/kit'
import type { Env } from './env'

const TTL_S = 3600 // reverse names change rarely (seeker-domains skill: an hour is fine)

/**
 * Reverse-resolve wallet addresses to their PRIMARY .skr name (the name the wallet chose).
 * Uses only getPrimarySkrDomain (no getProgramAccounts), caches hits AND misses in the edge cache,
 * and treats an RPC failure as "unknown" so an outage never blanks the holder list.
 */
export async function primarySkrNames(env: Env, addresses: string[]): Promise<Record<string, string>> {
  const rpc = createSolanaRpc(env.SOLANA_MAINNET_RPC_URL)
  const cache = caches.default
  const out: Record<string, string> = {}

  await Promise.all(
    addresses.map(async (a) => {
      const key = new Request(`https://skr-cache.solseek.internal/${a}`)
      const hit = await cache.match(key)
      if (hit) {
        const name = await hit.text()
        if (name) out[a] = name
        return
      }
      try {
        const name = (await getPrimarySkrDomain(rpc, toAddress(a))) ?? ''
        if (name) out[a] = String(name)
        await cache.put(key, new Response(String(name), { headers: { 'cache-control': `max-age=${TTL_S}` } }))
      } catch {
        // RPC hiccup: show the address instead, do not cache
      }
    }),
  )
  return out
}
