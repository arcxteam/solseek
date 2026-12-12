import { Ionicons } from '@expo/vector-icons'
import { router, Stack, usePathname } from 'expo-router'
import { StyleSheet, Text, View } from 'react-native'
import { GradientButton } from '@/features/scout/components/buttons'
import { C } from '@/features/scout/theme'

/** SolSeek-styled fallback for any link the app does not know (instead of the default white "Unmatched Route"). */
export default function NotFound() {
  const path = usePathname()
  return (
    <View style={s.fill}>
      <Stack.Screen options={{ title: 'Not found' }} />
      <Ionicons name="compass-outline" size={48} color={C.lime} />
      <Text style={s.h1}>This page moved</Text>
      <Text style={s.sub}>{path} is not a SolSeek screen.</Text>
      <GradientButton label="Back to Seek" icon="scan" onPress={() => router.replace('/')} style={{ alignSelf: 'stretch' }} />
    </View>
  )
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 28 },
  h1: { color: C.text, fontSize: 24, fontWeight: '900' },
  sub: { color: C.sub, textAlign: 'center' },
})
