import { router } from 'expo-router'
import { resolveAddress } from './api'

/** Resolve a token mint or pool address via the proxy, then open the report. Errors are plain sentences. */
export async function openToken(candidate: string, replace = false) {
  const r = await resolveAddress(candidate).catch((e) => {
    const code = String(e?.code ?? e?.message ?? '')
    if (e?.status === 404) throw new Error('CoinGecko has no Solana token or pool at that address. A wallet address is not a token.')
    if (e?.status === 400) throw new Error('That is not a valid Solana address.')
    if (/rate_limited/.test(code) || e?.status === 429) throw new Error('Too many checks at once. Try again in a few seconds.')
    if (e?.status === 0 || /network|fetch/i.test(code)) throw new Error('No connection to SolSeek. Check your internet and try again.')
    throw new Error('Could not check this token right now. Try again.')
  })
  const nav = { pathname: '/token/[address]' as const, params: { address: r.address } }
  if (replace) router.replace(nav)
  else router.push(nav)
}
