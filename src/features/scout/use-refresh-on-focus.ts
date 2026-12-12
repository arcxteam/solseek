import { useFocusEffect } from 'expo-router'
import { useCallback, useRef, useState } from 'react'

/** true while this screen is the one on top (used to pause live prices on hidden tabs). */
export function useScreenFocused() {
  const [focused, setFocused] = useState(true)
  useFocusEffect(
    useCallback(() => {
      setFocused(true)
      return () => setFocused(false)
    }, []),
  )
  return focused
}

/**
 * Refetch when the user comes back to a screen (tab switch, back button), so numbers are never stale.
 * Skips the very first focus, because the query is already fetching then.
 */
export function useRefreshOnFocus(...refetchers: (() => unknown)[]) {
  const first = useRef(true)
  useFocusEffect(
    useCallback(() => {
      if (first.current) {
        first.current = false
        return
      }
      for (const r of refetchers) r()
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  )
}
