import { router, Stack, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { shortAddr } from '@/features/scout/format'
import { openToken } from '@/features/scout/open-token'
import { C } from '@/features/scout/theme'

/** Landing screen for shared text: shows instant feedback while the proxy resolves token vs pool. */
export default function CheckScreen() {
  const { q } = useLocalSearchParams<{ q: string }>()
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    if (!q) return
    setErr(null)
    openToken(q, true).catch((e) => setErr((e as Error).message))
  }, [q])

  return (
    <View style={s.fill}>
      <Stack.Screen options={{ title: 'Checking token' }} />
      {err ? (
        <>
          <Text style={s.err}>{err}</Text>
          <Pressable onPress={() => router.replace('/')}>
            <Text style={s.link}>Back to home</Text>
          </Pressable>
        </>
      ) : (
        <>
          <ActivityIndicator color={C.accent} size="large" />
          <Text style={s.text}>Seeking {q ? shortAddr(q) : ''}…</Text>
        </>
      )}
    </View>
  )
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 },
  text: { color: C.text, fontSize: 16 },
  err: { color: C.danger, textAlign: 'center' },
  link: { color: C.accent },
})
