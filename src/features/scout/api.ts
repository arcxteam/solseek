import type { CryptoList, CryptoRow, JupExecute, JupOrder, LiveCoin, Portfolio, Quote, Radar, Report, StockAsset } from './types'

// Public URL of YOUR proxy (not a secret). The CoinGecko key never ships in the APK.
const API_URL = (process.env.EXPO_PUBLIC_SOLSEEK_API_URL ?? '').replace(/\/$/, '')
/** Public link to a token's verdict page (shared with the image): https://<proxy>/t/<mint> */
export const verdictLink = (mint: string) => (API_URL ? `${API_URL}/t/${mint}` : `https://solscan.io/token/${mint}`)
/** wss:// twin of the proxy URL, for the live price relay. */
export const STREAM_URL = API_URL ? `${API_URL.replace(/^http/, 'ws')}/v1/stream` : ''

export class ApiError extends Error {
  constructor(public status: number, public code: string) {
    super(code)
  }
}

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!API_URL) throw new ApiError(0, 'EXPO_PUBLIC_SOLSEEK_API_URL is not set')
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { accept: 'application/json', ...(init.body ? { 'content-type': 'application/json' } : {}), ...init.headers },
  })
  const text = await res.text()
  const body = text ? JSON.parse(text) : {}
  if (!res.ok) throw new ApiError(res.status, body?.error ?? `http_${res.status}`)
  return body as T
}

export const fetchReport = (address: string, session?: string | null) =>
  api<Report>(`/v1/token/${address}/report${session ? '?deep=1' : ''}`, {
    headers: session ? { authorization: `Bearer ${session}` } : {},
  })

export const resolveAddress = (q: string) => api<{ address: string; via: 'token' | 'pool' }>(`/v1/resolve?q=${encodeURIComponent(q)}`)

export const fetchQuotes = (addresses: string[]) =>
  api<{ quotes: Record<string, Quote> }>('/v1/quotes', { method: 'POST', body: JSON.stringify({ addresses }) }).then((r) => r.quotes)

export const fetchBalance = (owner: string, mint: string) =>
  api<{ mint: string; raw: string; decimals: number }>(`/v1/wallet/${owner}/balance?mint=${mint}`)

/** Without taker: a quote only (no wallet, no funds needed). With taker: quote + unsigned transaction. */
export const fetchOrder = (p: { inputMint: string; outputMint: string; amount: string; taker?: string }) =>
  api<JupOrder>(`/v1/swap/order?${new URLSearchParams(Object.entries(p).filter(([, v]) => !!v) as [string, string][])}`)

export const executeOrder = (p: { signedTransaction: string; requestId: string }) =>
  api<JupExecute>('/v1/swap/execute', { method: 'POST', body: JSON.stringify(p) })

export const siwsNonce = () => api<Record<string, string>>('/v1/siws/nonce', { method: 'POST' })

export const siwsVerify = (p: { address: string; nonce: string; signature: number[]; signedMessage: number[] }) =>
  api<{ address: string; seeker: boolean; sgtChecked?: boolean; devices: number; devAllowlisted: boolean; session: string }>('/v1/siws/verify', {
    method: 'POST',
    body: JSON.stringify(p),
  })

export const fetchLiveCoins = () => api<{ coins: LiveCoin[] }>('/v1/live/coins').then((r) => r.coins)

export const fetchStocks = () => api<{ assets: StockAsset[] }>('/v1/stocks').then((r) => r.assets)

export const fetchCrypto = (list: CryptoList) => api<{ list: CryptoList; rows: CryptoRow[] }>(`/v1/markets/crypto?list=${list}`).then((r) => r.rows)

export const fetchPortfolio = (owner: string) => api<Portfolio>(`/v1/wallet/${owner}/portfolio`)

/** Rug Radar: newest Solana pools with a quick SolSeek verdict each (cached 2 min on the proxy). */
export const fetchRadar = () => api<Radar>('/v1/radar')
