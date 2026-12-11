import { router } from 'expo-router'
import { resolveAddress } from './api'

/** Resolve a token mint or pool address via the proxy, then open the report. */
export async function openToken(candidate: string, replace = false) {
  const r = await resolveAddress(candidate).catch((e) => {
    if (e?.status === 404) throw new Error('CoinGecko has no Solana token or pool at that address.')
    throw e
  })
  const nav = { pathname: '/token/[address]' as const, params: { address: r.address } }
  if (replace) router.replace(nav)
  else router.push(nav)
}
