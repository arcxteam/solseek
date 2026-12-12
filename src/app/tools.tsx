import { Redirect } from 'expo-router'

/** The old Tools tab moved into Wallet → Wallet actions. Forwards any old /tools link. */
export default function ToolsRedirect() {
  return <Redirect href={'/wallet/wallet-actions' as never} />
}
