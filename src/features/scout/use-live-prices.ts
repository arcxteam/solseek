import { useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'
import { fetchQuotes, STREAM_URL } from './api'
import type { LiveTick } from './types'

interface Opts {
  /** How often the screen re-renders with new prices. Ticks arrive ~1s; lists use 5s so the phone stays cool. */
  flushMs?: number
  /** Pause everything (socket + polling) while false, e.g. when the screen is not focused. */
  enabled?: boolean
}

/**
 * Live CoinGecko prices for a set of Solana mints.
 * 1st choice: WebSocket ticks (~1s) through our proxy's /v1/stream relay (key never in the APK).
 * Fallback: poll /v1/quotes if the socket can't open (offline, plan connection limit, etc).
 * Ticks are buffered and flushed to React every `flushMs`, so 30 streaming rows cost one render per flush.
 * Returns { ticks, live } where live=true means data is streaming over the socket.
 */
export function useLivePrices(addresses: string[], { flushMs = 2000, enabled = true }: Opts = {}) {
  const key = enabled ? [...new Set(addresses)].sort().join(',') : ''
  const [ticks, setTicks] = useState<Record<string, LiveTick>>({})
  const [live, setLive] = useState(false)
  const ws = useRef<WebSocket | null>(null)

  useEffect(() => {
    const list = key ? key.split(',') : []
    if (!list.length) {
      setLive(false)
      return
    }
    let closed = false
    let retry = 0
    let dirty = false
    const buf: Record<string, LiveTick> = {}
    let poll: ReturnType<typeof setInterval> | null = null
    let reconnect: ReturnType<typeof setTimeout> | null = null

    const flush = setInterval(() => {
      if (!dirty) return
      dirty = false
      setTicks((prev) => ({ ...prev, ...buf }))
    }, flushMs)

    const startPolling = () => {
      if (poll) return
      const run = () =>
        fetchQuotes(list.slice(0, 30))
          .then((q) => {
            const now = Math.floor(Date.now() / 1000)
            for (const [a, v] of Object.entries(q)) buf[a] = { p: v.priceUsd, pp: buf[a]?.pp ?? null, tr: v.liquidityUsd, t: now }
            dirty = true
          })
          .catch(() => {})
      run()
      poll = setInterval(run, Math.max(10_000, flushMs * 2))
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
          if (!live) setLive(true)
          stopPolling()
          buf[m.a] = { p: m.p, pp: m.pp, tr: m.tr, t: m.t }
          dirty = true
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

    // Background: close the socket (battery). Foreground again: reconnect right away.
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') ws.current?.close()
      else if (ws.current?.readyState !== WebSocket.OPEN) {
        retry = 0
        if (reconnect) clearTimeout(reconnect)
        connect()
      }
    })
    return () => {
      closed = true
      sub.remove()
      clearInterval(flush)
      stopPolling()
      if (reconnect) clearTimeout(reconnect)
      ws.current?.close()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, flushMs])

  return { ticks, live }
}
