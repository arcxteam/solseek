import type { Ionicons } from '@expo/vector-icons'
import type { RiskLevel, Severity } from './types'

type IconName = keyof typeof Ionicons.glyphMap
export type Gradient = readonly [string, string, ...string[]]

/**
 * SolSeek palette: two brand colors, DARK PURPLE + LIME GREEN, plus ORANGE-RED as the only extra
 * (sell, warnings, risk). Surfaces are purple-tinted near-black.
 * (Key names `blue` / `cyan` are kept so older components compile; they now hold purple/lime tints.)
 */
export const C = {
  bg: '#0A0614',
  card: '#140C24',
  cardAlt: '#1E1236',
  border: '#33204F',
  text: '#F4F0FF',
  sub: '#9A8DB5',
  lime: '#B8FF2C',
  purple: '#7C3AED', // vivid purple for accents
  purpleDeep: '#3B0A6E', // dark purple for big surfaces
  blue: '#A78BFA', // light purple (info, links)
  cyan: '#D4FF5C',
  orange: '#FF6A1F',
  // semantic aliases
  accent: '#B8FF2C',
  accent2: '#7C3AED',
  accent3: '#A78BFA',
  ok: '#9BFF3A',
  warn: '#FF9F1C',
  danger: '#FF3D3D',
  onLime: '#0A0F02',
}

export const G = {
  brand: ['#3B0A6E', '#7C3AED', '#B8FF2C'] as const, // dark purple → purple → lime
  lime: ['#D4FF5C', '#9BFF3A'] as const,
  blue: ['#7C3AED', '#A78BFA'] as const, // kept name; purple tint
  purple: ['#5B21B6', '#7C3AED'] as const,
  buy: ['#D4FF5C', '#9BFF3A'] as const,
  sell: ['#FF3D3D', '#FF7A1F'] as const,
  card: ['#1E1236', '#0F081C'] as const,
  seeker: ['#3B0A6E', '#140C24'] as const,
}

export const LEVEL: Record<RiskLevel, { label: string; color: string; emoji: string; advice: string; gradient: Gradient }> = {
  low: { label: 'Low risk', color: C.ok, emoji: '🟢', advice: 'No major red flags found. Still size your trade sensibly.', gradient: ['#B8FF2C', '#9BFF3A'] },
  caution: { label: 'Caution', color: C.warn, emoji: '🟡', advice: 'Some warning signs. Trade small and set an alert.', gradient: ['#FF9F1C', '#FFC266'] },
  high: { label: 'High risk', color: C.orange, emoji: '🟠', advice: 'Several red flags. Only money you can lose.', gradient: ['#FF6A1F', '#FF9F1C'] },
  avoid: { label: 'Avoid', color: C.danger, emoji: '🔴', advice: 'Serious red flags. Most people should not buy this.', gradient: ['#FF3D3D', '#7C3AED'] },
}

export const SEV: Record<Severity, { color: string; icon: IconName }> = {
  critical: { color: C.danger, icon: 'close-circle' },
  high: { color: C.orange, icon: 'warning' },
  medium: { color: C.warn, icon: 'alert-circle' },
  low: { color: C.sub, icon: 'ellipse-outline' },
  info: { color: C.blue, icon: 'information-circle' },
  good: { color: C.ok, icon: 'checkmark-circle' },
}

export const R = { sm: 10, md: 16, lg: 24 }
