import * as Notifications from 'expo-notifications'
import { router, useRootNavigationState } from 'expo-router'
import { useEffect } from 'react'
import { AppState } from 'react-native'
import { runAlertCheck } from './alerts'
import { registerAlertTask } from './alerts-task'
import { watchStore } from './watchlist'
import { updateWidget } from './widget/update-widget'

/**
 * Mount once in the root layout:
 *  - polls the watchlist every 60s while the app is in the foreground
 *  - registers the background task
 *  - redraws the home-screen widget whenever the watchlist changes
 *  - routes a tapped alert straight to the token screen with the sell sheet open
 */
export function useAlertLoop() {
  const navReady = !!useRootNavigationState()?.key

  useEffect(() => {
    registerAlertTask().catch(() => {})
    updateWidget()
    const unsubWidget = watchStore.subscribe(() => {
      updateWidget()
    })

    let timer: ReturnType<typeof setInterval> | null = null
    const start = () => {
      if (timer) return
      timer = setInterval(() => {
        if (watchStore.get().length) runAlertCheck().catch(() => {})
      }, 60_000)
    }
    const stop = () => {
      if (timer) clearInterval(timer)
      timer = null
    }
    start()
    const sub = AppState.addEventListener('change', (s) => (s === 'active' ? start() : stop()))
    return () => {
      stop()
      sub.remove()
      unsubWidget()
    }
  }, [])

  const last = Notifications.useLastNotificationResponse()
  useEffect(() => {
    if (!navReady) return // cold start from a notification: wait until the router is mounted
    const data = last?.notification.request.content.data as { address?: string; action?: string } | undefined
    if (data?.address) {
      router.push({ pathname: '/token/[address]', params: { address: data.address, action: data.action ?? 'view' } })
    }
  }, [last, navReady])
}
