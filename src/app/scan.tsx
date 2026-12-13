import { CameraView, useCameraPermissions } from 'expo-camera'
import { router, Stack } from 'expo-router'
import { useRef, useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { openToken } from '@/features/scout/open-token'
import { extractAddress } from '@/features/scout/parse-address'
import { tap } from '@/features/scout/haptics'
import { C } from '@/features/scout/theme'

export default function ScanScreen() {
  const insets = useSafeAreaInsets()
  const [perm, requestPerm] = useCameraPermissions()
  const locked = useRef(false)
  const [status, setStatus] = useState<string | null>(null)

  async function onScan({ data }: { data: string }) {
    if (locked.current) return
    const addr = extractAddress(data)
    if (!addr) {
      setStatus('That QR has no Solana token address. Try another one.')
      return
    }
    locked.current = true
    tap()
    setStatus('Checking token…')
    try {
      await openToken(addr, true)
    } catch (e) {
      setStatus((e as Error).message)
      setTimeout(() => (locked.current = false), 1500)
    }
  }

  if (!perm) return <View style={s.fill} />
  if (!perm.granted) {
    return (
      <View style={[s.fill, s.center]}>
        <Stack.Screen options={{ title: 'Scan' }} />
        <Text style={s.text}>SolSeek needs the camera to read token QR codes.</Text>
        <Pressable style={s.btn} onPress={requestPerm}>
          <Text style={s.btnText}>Allow camera</Text>
        </Pressable>
      </View>
    )
  }

  return (
    <View style={s.fill}>
      <Stack.Screen options={{ title: 'Scan a token QR' }} />
      <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={onScan} />
      <View style={s.frame} pointerEvents="none" />
      <View style={[s.bottom, { bottom: insets.bottom + 32 }]}>
        {status === 'Checking token…' && <ActivityIndicator color={C.accent} />}
        <Text style={s.text}>{status ?? 'Point at a token QR, a Solana Pay code or a pump.fun / DexScreener link'}</Text>
        <Pressable onPress={() => router.back()}>
          <Text style={s.cancel}>Cancel</Text>
        </Pressable>
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#000' },
  center: { justifyContent: 'center', alignItems: 'center', padding: 24, gap: 16 },
  frame: { position: 'absolute', top: '25%', left: '12%', width: '76%', aspectRatio: 1, borderWidth: 3, borderColor: C.accent, borderRadius: 24 },
  bottom: { position: 'absolute', bottom: 48, left: 24, right: 24, alignItems: 'center', gap: 10 },
  text: { color: '#fff', textAlign: 'center', fontSize: 15 },
  btn: { backgroundColor: C.accent, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 24 },
  btnText: { color: '#0A0614', fontWeight: '800' },
  cancel: { color: C.sub, fontSize: 15 },
})
