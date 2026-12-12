import { Redirect } from 'expo-router'

/**
 * The template's Wallet screen links to "/activity". In SolSeek the wallet screens live under the
 * Wallet tab, so that route is /wallet/activity. This forwards old links instead of "Unmatched Route".
 */
export default function ActivityRedirect() {
  return <Redirect href={'/wallet/activity' as never} />
}
