import '../global.css'
import { Stack } from 'expo-router/stack'
import { AppProviders } from '@/features/core/data-access/app-providers'
import { ToastHost } from '@/features/scout/components/toast'
import { useAlertLoop } from '@/features/scout/use-alert-loop'
import { useShareIntent } from '@/features/scout/use-share-intent'

/**
 * SolSeek root: a Stack on top of the template's tab bar, so token / scan / watchlist
 * screens push over the tabs with a back button. The template's providers (wallet, cluster,
 * React Query, HeroUI) are reused unchanged from src/features/core.
 */
export default function RootLayout() {
  return (
    <AppProviders>
      <ScoutBoot />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: '#0A0614' },
          headerShadowVisible: false,
          headerTintColor: '#F4F0FF',
          headerTitleStyle: { fontWeight: '800' },
          contentStyle: { backgroundColor: '#0A0614' },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false, animation: 'fade' }} />
        <Stack.Screen name="scan" options={{ title: 'Scan a token QR', presentation: 'fullScreenModal' }} />
        <Stack.Screen name="check" options={{ title: 'Checking token' }} />
        <Stack.Screen name="token/[address]" options={{ title: 'Token' }} />
        <Stack.Screen name="watchlist" options={{ title: 'Watchlist' }} />
      </Stack>
      <ToastHost />
    </AppProviders>
  )
}

/** Alerts poller, background task, widget refresh, notification taps and share-sheet intake. */
function ScoutBoot() {
  useAlertLoop()
  useShareIntent()
  return null
}
