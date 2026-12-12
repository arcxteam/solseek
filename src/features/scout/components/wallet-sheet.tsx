import { Ionicons } from '@expo/vector-icons'
import { useEffect, useRef } from 'react'
import { Animated, Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { shortAddr } from '../format'
import { tap } from '../haptics'
import { C } from '../theme'

type IconName = keyof typeof Ionicons.glyphMap

/**
 * SolSeek-styled bottom sheet for the connected wallet (replaces the grey Android Alert).
 * Closes on: backdrop tap, the Close button, or the Android back button.
 */
export function WalletSheet({
  address,
  open,
  onClose,
  onCopy,
  onPortfolio,
  onDisconnect,
}: {
  address: string
  open: boolean
  onClose: () => void
  onCopy: () => void
  onPortfolio: () => void
  onDisconnect: () => void
}) {
  const insets = useSafeAreaInsets()
  const y = useRef(new Animated.Value(0)).current
  useEffect(() => {
    if (open) {
      y.setValue(0)
      Animated.spring(y, { toValue: 1, useNativeDriver: true, speed: 16, bounciness: 6 }).start()
    }
  }, [open, y])

  const run = (fn: () => void) => () => {
    tap()
    onClose()
    fn()
  }

  return (
    <Modal visible={open} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <Animated.View
        style={[
          s.sheet,
          { paddingBottom: insets.bottom + 16, transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [320, 0] }) }] },
        ]}
      >
        <View style={s.handle} />
        <View style={s.head}>
          <View style={s.avatar}>
            <Ionicons name="wallet" size={20} color={C.onLime} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.title}>{shortAddr(address)}</Text>
            <Text style={s.sub}>Connected wallet · Mobile Wallet Adapter</Text>
          </View>
          <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close">
            <Ionicons name="close" size={22} color={C.sub} />
          </Pressable>
        </View>

        <Item icon="copy-outline" label="Copy address" onPress={run(onCopy)} />
        <Item icon="pie-chart-outline" label="My portfolio" onPress={run(onPortfolio)} />
        <Item icon="log-out-outline" label="Disconnect" danger onPress={run(onDisconnect)} />

        <Pressable onPress={onClose} style={s.close}>
          <Text style={s.closeText}>Close</Text>
        </Pressable>
      </Animated.View>
    </Modal>
  )
}

function Item({ icon, label, onPress, danger }: { icon: IconName; label: string; onPress: () => void; danger?: boolean }) {
  const color = danger ? C.danger : C.lime
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.item, pressed && { opacity: 0.7 }]}>
      <View style={[s.itemIcon, { backgroundColor: `${color}1F` }]}>
        <Ionicons name={icon} size={18} color={color} />
      </View>
      <Text style={[s.itemText, danger && { color: C.danger }]}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={C.sub} />
    </Pressable>
  )
}

const s = StyleSheet.create({
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#000000AA' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: C.card,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 18,
    paddingTop: 10,
    gap: 8,
  },
  handle: { alignSelf: 'center', width: 42, height: 4, borderRadius: 2, backgroundColor: C.border, marginBottom: 6 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 6 },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' },
  title: { color: C.text, fontWeight: '900', fontSize: 18 },
  sub: { color: C.sub, fontSize: 12 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.cardAlt, borderRadius: 16, padding: 12, borderWidth: 1, borderColor: C.border },
  itemIcon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  itemText: { color: C.text, fontWeight: '800', fontSize: 15, flex: 1 },
  close: { alignItems: 'center', paddingVertical: 12, marginTop: 2 },
  closeText: { color: C.sub, fontWeight: '800' },
})
