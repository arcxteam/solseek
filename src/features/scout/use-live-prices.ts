import { useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'
import { fetchQuotes, STREAM_URL } from './api'
import type { LiveTick } from './types'

/**
 * Live CoinGecko prices for a set of Solana mints.
 * 1st choice: WebSocket ticks (~1s) through our proxy's /v1/stream relay (key never in the APK).
 * Fallback: poll /v1/quotes every 20s if the socket can't open (offline, plan connection limit, etc).
 * Returns { ticks, live } where live=true means data is streaming over the socket.
 */
export function useLivePrices(addresses: string[]) {
  const key = [...new Set(addresses)].sort().join(',')
  const [ticks, setTicks] = useState<Record<string, LiveTick>>({})
  const [live, setLive] = useState(false)
  const ws = useRef<WebSocket | null>(null)

  useEffect(() => {
    const list = key ? key.split(',') : []
    if (!list.length) return
    let closed = false
    let retry = 0
    let poll: ReturnType<typeof setInterval> | null = null
    let reconnect: ReturnType<typeof setTimeout> | null = null

    const startPolling = () => {
      if (poll) return
      const run = () =>
        fetchQuotes(list)
          .then((q) => {
            const now = Math.floor(Date.now() / 1000)
            setTicks((prev) => {
              const next = { ...prev }
              for (const [a, v] of Object.entries(q)) next[a] = { p: v.priceUsd, pp: prev[a]?.pp ?? null, tr: v.liquidityUsd, t: now }
              return next
            })
          })
          .catch(() => {})
      run()
      poll = setInterval(run, 20_000)
    }
    const stopPolling = () => {
      if (poll) clearInterval(poll)
      poll = null
    }

    const connect = () => {
      if (closed || !STREAM_URL) return startPolling()
      const sock = new WebSocket(STREAM_URL)
      ws.current = sock
      sock.onopen = () => {
        retry = 0
        sock.send(JSON.stringify({ tokens: list }))
      }
      sock.onmessage = (e) => {
        try {
          const m = JSON.parse(String(e.data)) as { a: string; p: number; pp: number; tr: number; t: number }
          if (!m.a) return
          setLive(true)
          stopPolling()
          setTicks((prev) => ({ ...prev, [m.a]: { p: m.p, pp: m.pp, tr: m.tr, t: m.t } }))
        } catch {}
      }
      sock.onerror = () => sock.close()
      sock.onclose = () => {
        setLive(false)
        if (closed) return
        startPolling()
        retry = Math.min(retry + 1, 6)
        reconnect = setTimeout(connect, 1000 * 2 ** retry) // exponential backoff, as CoinGecko recommends
      }
    }
    connect()

    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') ws.current?.close()
    })
    return () => {
      closed = true
      sub.remove()
      stopPolling()
      if (reconnect) clearTimeout(reconnect)
      ws.current?.close()
    }
  }, [key])

  return { ticks, live }
}
