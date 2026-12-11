import * as Haptics from 'expo-haptics'
import { prefsStore } from './prefs'
import type { RiskLevel } from './types'

const on = () => prefsStore.get().haptics

export const tap = () => (on() ? Haptics.selectionAsync().catch(() => {}) : undefined)

/** A phone you can feel: a warning buzz for risky tokens, a soft success tick for clean ones. */
export const verdictHaptic = (level: RiskLevel) =>
  on()
    ? Haptics.notificationAsync(
        level === 'avoid' || level === 'high' ? Haptics.NotificationFeedbackType.Warning : Haptics.NotificationFeedbackType.Success,
      ).catch(() => {})
    : undefined

export const success = () => (on() ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}) : undefined)
export const failure = () => (on() ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {}) : undefined)
