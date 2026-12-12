export interface Env {
  COINGECKO_API_KEY: string
  SOLANA_MAINNET_RPC_URL: string
  SESSION_SECRET: string
  JUPITER_API_KEY?: string
  APP_DOMAIN: string
  SGT_DEV_ALLOWLIST?: string
  /** SHA-256 signing-cert fingerprint(s) of the APK, comma-separated (AB:CD:…). Set as a secret so deploys keep it. */
  ASSETLINKS_SHA256?: string
  NONCES: KVNamespace
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

export const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
export const SOL_MINT = 'So11111111111111111111111111111111111111112'

export function json(data: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...headers },
  })
}

export function num(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) ? n : null
}
