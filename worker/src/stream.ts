import type { Env } from './env'
import { BASE58 } from './env'

const UPSTREAM = 'https://stream.coingecko.com/v1' // wss endpoint; Workers open outbound sockets via fetch + Upgrade
const CHANNEL = JSON.stringify({ channel: 'OnchainSimpleTokenPrice' })
const MAX_TOKENS = 30

/**
 * WebSocket relay so the app gets ~1s CoinGecko price ticks WITHOUT the API key in the APK.
 *
 * App → wss://<worker>/v1/stream
 *   sends   {"tokens":["<mint>", ...]}          (replaces the subscribed set, max 30)
 *   receives {"a":"<mint>","p":price,"pp":change24h,"tr":liquidity,"t":unix}
 *
 * Worker → wss://stream.coingecko.com/v1 (key in header) on channel OnchainSimpleTokenPrice (G1).
 * Analyst plan allows 10 concurrent upstream sockets, so the app falls back to polling when refused.
 */
export async function streamRelay(req: Request, env: Env): Promise<Response> {
  if (req.headers.get('upgrade')?.toLowerCase() !== 'websocket') return new Response('expected websocket', { status: 426 })

  const up = await fetch(UPSTREAM, { headers: { upgrade: 'websocket', 'x-cg-pro-api-key': env.COINGECKO_API_KEY } })
  const upstream = up.webSocket
  if (!upstream) return new Response('upstream_unavailable', { status: 503 })
  upstream.accept()

  const pair = new WebSocketPair()
  const [client, server] = Object.values(pair)
  server.accept()

  let current: string[] = []
  let subscribed = false
  const send = (msg: unknown) => {
    try {
      upstream.send(JSON.stringify(msg))
    } catch {
      /* closed */
    }
  }
  const setTokens = (action: 'set_tokens' | 'unset_tokens', list: string[]) =>
    list.length &&
    send({ command: 'message', identifier: CHANNEL, data: JSON.stringify({ 'network_id:token_addresses': list.map((a) => `solana:${a}`), action }) })

  upstream.addEventListener('message', (ev) => {
    let m: Record<string, unknown>
    try {
      m = JSON.parse(String(ev.data))
    } catch {
      return
    }
    if (m.type === 'confirm_subscription') {
      subscribed = true
      setTokens('set_tokens', current)
      return
    }
    if (m.c === 'G1' && m.n === 'solana') {
      try {
        server.send(JSON.stringify({ a: m.ta, p: m.p, pp: m.pp, tr: m.tr, t: m.t }))
      } catch {
        /* client gone */
      }
    }
  })

  server.addEventListener('message', (ev) => {
    let body: { tokens?: unknown }
    try {
      body = JSON.parse(String(ev.data))
    } catch {
      return
    }
    const next = Array.isArray(body.tokens) ? [...new Set(body.tokens.filter((a): a is string => typeof a === 'string' && BASE58.test(a)))].slice(0, MAX_TOKENS) : []
    const removed = current.filter((a) => !next.includes(a))
    current = next
    if (!subscribed) return
    setTokens('unset_tokens', removed)
    setTokens('set_tokens', current)
  })

  const closeBoth = () => {
    try {
      upstream.close()
    } catch {}
    try {
      server.close()
    } catch {}
  }
  server.addEventListener('close', closeBoth)
  upstream.addEventListener('close', closeBoth)
  upstream.addEventListener('error', closeBoth)

  send({ command: 'subscribe', identifier: CHANNEL })
  return new Response(null, { status: 101, webSocket: client })
}
