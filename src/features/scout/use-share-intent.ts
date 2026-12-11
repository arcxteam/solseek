import { router, useRootNavigationState } from 'expo-router'
import { useEffect } from 'react'
import { Alert } from 'react-native'
import ShareIntent from '../../../modules/share-intent'
import { extractAddress } from './parse-address'

function handleShared(text: string) {
  const address = extractAddress(text)
  if (!address) {
    Alert.alert(
      'No Solana address found',
      'Shared post links (like an X post) do not contain the token. Select the address text instead and tap "Seek token".',
    )
    return
  }
  router.push({ pathname: '/check', params: { q: address } })
}

/** Mount once in the root layout. Waits for the router so cold-start shares don't navigate too early. */
export function useShareIntent() {
  const navReady = !!useRootNavigationState()?.key

  useEffect(() => {
    if (!navReady || !ShareIntent) return
    const initial = ShareIntent.getInitialShare()
    if (initial) handleShared(initial)
    const sub = ShareIntent.addListener('onShare', (e) => handleShared(e.text))
    return () => sub.remove()
  }, [navReady])
}
