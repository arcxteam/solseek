import { cg, getQuotes, getReport, resolveAddress } from './coingecko'
import { BASE58, type Env, HttpError, json, SOL_MINT } from './env'
import { cryptoMarkets, type CryptoList, liveCoins, solanaStocks } from './markets'
import { getPortfolio } from './portfolio'
import { rpcCall, rpcHealth } from './rpc'
import { iconBytes } from './icon'
import { rugRadar } from './radar'
import { sharePage } from './share-page'
import { issueNonce, verifySeeker, verifySession } from './siws'
import { streamRelay } from './stream'

const JUP = 'https://api.jup.ag/swap/v2'

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url)
    const path = url.pathname
    try {
      if (req.method === 'GET' && path === '/') return json({ name: 'SolSeek API', ok: true, app: 'https://github.com/arcxteam/solseek' })
      // App identity for wallet pop-ups: icon + Digital Asset Links (domain ↔ APK fun.solseek.app)
      if (req.method === 'GET' && (path === '/icon.png' || path === '/favicon.ico')) {
        return new Response(iconBytes(), { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400' } })
      }
      if (req.method === 'GET' && path === '/.well-known/assetlinks.json') {
        const prints = (env.ASSETLINKS_SHA256 ?? '').split(',').map((x) => x.trim().toUpperCase()).filter((x) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(x))
        const body = prints.length
          ? [{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: 'fun.solseek.app', sha256_cert_fingerprints: prints } }]
          : []
        return json(body, 200, { 'cache-control': 'public, max-age=3600' })
      }
      if (req.method === 'GET' && path === '/v1/radar') return cached(req, ctx, 120, async () => json(await rugRadar(env)))

      if (req.method === 'GET' && path === '/health') {
        return json(url.searchParams.get('rpc') === '1' ? { ok: true, rpc: await rpcHealth(env) } : { ok: true })
      }

      // --- Live data: WebSocket relay, animated coins, tokenized stocks --------------
      if (path === '/v1/stream') return streamRelay(req, env)
      if (req.method === 'GET' && path === '/v1/live/coins') return cached(req, ctx, 60, async () => json({ coins: await liveCoins(env) }))
      if (req.method === 'GET' && path === '/v1/markets/crypto') {
        const l = url.searchParams.get('list') ?? 'majors'
        const list: CryptoList = l === 'trending' || l === 'new' ? l : 'majors'
        return cached(req, ctx, list === 'new' ? 15 : 30, async () => json({ list, rows: await cryptoMarkets(env, list) }))
      }
      if (req.method === 'GET' && path === '/v1/stocks') return cached(req, ctx, 120, async () => json({ assets: await solanaStocks(env) }))

      // --- Shared verdict landing page (link inside every shared verdict) -------------
      const t = path.match(/^\/t\/([1-9A-HJ-NP-Za-km-z]{32,44})$/)
      if (req.method === 'GET' && t) return cached(req, ctx, 60, () => sharePage(env, t[1]))

      // --- CoinGecko-backed routes -------------------------------------------------
      if (req.method === 'GET' && path === '/v1/resolve') {
        const q = (url.searchParams.get('q') ?? '').trim()
        if (!BASE58.test(q)) throw new HttpError(400, 'not_a_solana_address')
        const r = await resolveAddress(env, q)
        return r ? json(r) : json({ error: 'not_found' }, 404)
      }

      const report = path.match(/^\/v1\/token\/([1-9A-HJ-NP-Za-km-z]{32,44})\/report$/)
      if (req.method === 'GET' && report) {
        const deep = url.searchParams.get('deep') === '1'
        if (deep && !(await verifySession(req, env))?.seeker) return json({ error: 'seeker_required' }, 403)
        return cached(req, ctx, 20, async () => json(await getReport(env, report[1], deep)))
      }

      if (req.method === 'POST' && path === '/v1/quotes') {
        const body = (await req.json().catch(() => ({}))) as { addresses?: unknown }
        const list = Array.isArray(body.addresses) ? body.addresses.filter((a): a is string => typeof a === 'string' && BASE58.test(a)) : []
        if (list.length > 30) throw new HttpError(400, 'max_30_addresses')
        return json({ quotes: await getQuotes(env, [...new Set(list)]) })
      }

      // --- Portfolio (CoinGecko Onchain Wallets: balances + PnL) ---------------------
      const port = path.match(/^\/v1\/wallet\/([1-9A-HJ-NP-Za-km-z]{32,44})\/portfolio$/)
      if (req.method === 'GET' && port) return cached(req, ctx, 30, async () => json(await getPortfolio(env, port[1])))

      // --- Wallet balance via server-side mainnet RPC (keeps RPC key out of the APK) ---
      const bal = path.match(/^\/v1\/wallet\/([1-9A-HJ-NP-Za-km-z]{32,44})\/balance$/)
      if (req.method === 'GET' && bal) {
        const mint = url.searchParams.get('mint') ?? SOL_MINT
        if (!BASE58.test(mint)) throw new HttpError(400, 'bad_mint')
        return json(await walletBalance(env, bal[1], mint))
      }

      // --- Jupiter swap proxy --------------------------------------------------------
      if (req.method === 'GET' && path === '/v1/swap/order') {
        const p = url.searchParams
        const inputMint = p.get('inputMint') ?? ''
        const outputMint = p.get('outputMint') ?? ''
        const amount = p.get('amount') ?? ''
        const taker = p.get('taker') ?? ''
        // taker is optional: without it Jupiter returns a quote only (no transaction), used for the preview.
        if (![inputMint, outputMint].every((v) => BASE58.test(v)) || (taker && !BASE58.test(taker)) || !/^\d{1,20}$/.test(amount)) {
          throw new HttpError(400, 'bad_order_params')
        }
        const q = new URLSearchParams({ inputMint, outputMint, amount, ...(taker ? { taker } : {}) })
        return passthrough(await jup(env, `/order?${q}`))
      }

      if (req.method === 'POST' && path === '/v1/swap/execute') {
        const body = (await req.json().catch(() => ({}))) as { signedTransaction?: unknown; requestId?: unknown }
        if (typeof body.signedTransaction !== 'string' || typeof body.requestId !== 'string') throw new HttpError(400, 'bad_execute_body')
        return passthrough(
          await jup(env, '/execute', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ signedTransaction: body.signedTransaction, requestId: body.requestId }),
          }),
        )
      }

      // --- Seeker Genesis Token verification (SIWS) -----------------------------------
      if (req.method === 'POST' && path === '/v1/siws/nonce') return json(await issueNonce(env))
      if (req.method === 'POST' && path === '/v1/siws/verify') return json(await verifySeeker(env, await req.json()))

      return json({ error: 'not_found' }, 404)
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status)
      console.error(e)
      return json({ error: 'internal_error' }, 500)
    }
  },
} satisfies ExportedHandler<Env>

/**
 * Jupiter Swap API v2 with your key (secret JUPITER_API_KEY, x-api-key header, higher rate limit).
 * If the key is rejected or rate-limited, retry once keyless (0.5 req/s) so swaps never break because of the key.
 * /execute is only retried when the key itself was refused (401/403), never after Jupiter accepted the transaction.
 */
async function jup(env: Env, path: string, init: RequestInit = {}) {
  const base = { ...init, headers: { ...(init.headers as Record<string, string>) } }
  if (env.JUPITER_API_KEY) {
    const res = await fetch(`${JUP}${path}`, { ...base, headers: { ...base.headers, 'x-api-key': env.JUPITER_API_KEY } })
    const retry = res.status === 401 || res.status === 403 || (res.status === 429 && !path.startsWith('/execute'))
    if (!retry) return res
    console.log(`jupiter ${path.split('?')[0]}: key got ${res.status}, retrying keyless`)
  }
  return fetch(`${JUP}${path}`, base)
}

async function passthrough(res: Response) {
  // Orders carry a fresh blockhash: never let anything cache them.
  return new Response(await res.text(), { status: res.status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })
}

/** Edge cache for public, non-user-specific GETs. Auth header is not part of the key, so only call after auth checks. */
async function cached(req: Request, ctx: ExecutionContext, ttl: number, make: () => Promise<Response>) {
  const cache = caches.default
  const key = new Request(new URL(req.url).toString(), { method: 'GET' })
  const hit = await cache.match(key)
  if (hit) return hit
  const res = await make()
  if (res.ok) {
    const copy = new Response(res.clone().body, res)
    copy.headers.set('cache-control', `public, max-age=${ttl}`)
    ctx.waitUntil(cache.put(key, copy))
  }
  return res
}

const NATIVE_SOL = '11111111111111111111111111111111'

/**
 * Balance of one mint. 1st: Solana RPC (exact, real-time). If every RPC endpoint fails, fall back to
 * CoinGecko Onchain Wallets balances (same numbers the Portfolio uses, refreshed by CoinGecko every few minutes).
 */
async function walletBalance(env: Env, owner: string, mint: string) {
  try {
    if (mint === SOL_MINT) {
      const r = await rpcCall(env, 'getBalance', [owner, { commitment: 'confirmed' }])
      return { mint, raw: String(r.value), decimals: 9, source: 'rpc' }
    }
    // Both token programs (classic SPL + Token-2022, e.g. xStocks) via the mint filter.
    const r = await rpcCall(env, 'getTokenAccountsByOwner', [owner, { mint }, { encoding: 'jsonParsed', commitment: 'confirmed' }])
    let raw = 0n
    let decimals = 0
    for (const acc of r.value ?? []) {
      const ta = acc.account?.data?.parsed?.info?.tokenAmount
      if (!ta) continue
      raw += BigInt(ta.amount)
      decimals = ta.decimals
    }
    return { mint, raw: raw.toString(), decimals, source: 'rpc' }
  } catch {
    const bal = await cg(env, `/onchain/wallets/${owner}/balances`, { networks: 'solana' })
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const list = (bal?.data?.attributes?.balances ?? []) as any[]
    const want = mint === SOL_MINT ? NATIVE_SOL : mint
    const b = list.find((x) => x.address === want)
    return { mint, raw: String(b?.balance_raw ?? '0'), decimals: Number(b?.decimals ?? (mint === SOL_MINT ? 9 : 0)), source: 'coingecko' }
  }
}
