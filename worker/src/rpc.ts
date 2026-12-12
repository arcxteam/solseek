import { type Env, HttpError } from './env'

/**
 * Solana mainnet RPC with fallbacks. The free public endpoint (api.mainnet-beta.solana.com) often rejects
 * requests coming from Cloudflare Workers, which made wallet balances and the Seeker check fail.
 * Order: your SOLANA_MAINNET_RPC_URL secret (put a free Helius / Triton URL there), then public fallbacks.
 */
const FALLBACKS = ['https://solana-rpc.publicnode.com', 'https://api.mainnet-beta.solana.com']

export function rpcUrls(env: Env) {
  return [...new Set([env.SOLANA_MAINNET_RPC_URL, ...FALLBACKS].filter((u): u is string => !!u && u.startsWith('http')))]
}

/** Host only, never the full URL (a Helius URL contains its API key). */
export const rpcHost = (u: string) => {
  try {
    return new URL(u).host
  } catch {
    return 'invalid-url'
  }
}

export async function rpcCall(env: Env, method: string, params: unknown[]) {
  let last: unknown = null
  for (const url of rpcUrls(env)) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
        signal: AbortSignal.timeout(6000),
      })
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const j = (await res.json().catch(() => ({}))) as { result?: any; error?: unknown }
      if (res.ok && !j.error && 'result' in j) return j.result
      last = j.error ?? `http_${res.status}`
    } catch (e) {
      last = e
    }
    console.log(`rpc ${method} failed on ${rpcHost(url)}:`, String((last as Error)?.message ?? JSON.stringify(last)))
  }
  throw new HttpError(502, 'rpc_error')
}

/** /health?rpc=1 → which RPC endpoints answer from the Worker (hosts only). */
export async function rpcHealth(env: Env) {
  return Promise.all(
    rpcUrls(env).map(async (url) => {
      const t = Date.now()
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getSlot', params: [] }),
          signal: AbortSignal.timeout(6000),
        })
        const j = (await res.json().catch(() => ({}))) as { result?: number }
        return { host: rpcHost(url), ok: res.ok && typeof j.result === 'number', status: res.status, ms: Date.now() - t }
      } catch (e) {
        return { host: rpcHost(url), ok: false, error: String((e as Error)?.message ?? e), ms: Date.now() - t }
      }
    }),
  )
}
