// eslint-disable-next-line @typescript-eslint/no-explicit-any
import * as MMKVModule from 'react-native-mmkv'

// The template ships react-native-mmkv v4 (createMMKV). Fall back to the v3 class API just in case.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const m: any = MMKVModule
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const storage: any = typeof m.createMMKV === 'function' ? m.createMMKV({ id: 'solseek' }) : new m.MMKV({ id: 'solseek' })

export function readJson<T>(key: string, fallback: T): T {
  try {
    const s = storage.getString(key)
    return s ? (JSON.parse(s) as T) : fallback
  } catch {
    return fallback
  }
}

export function writeJson(key: string, value: unknown) {
  storage.set(key, JSON.stringify(value))
}

export function removeKey(key: string) {
  if (typeof storage.remove === 'function') storage.remove(key)
  else storage.delete(key)
}

/** Tiny observable store on top of MMKV, usable from React (useSyncExternalStore) and from background tasks. */
export function createStore<T>(key: string, fallback: T) {
  let value = readJson<T>(key, fallback)
  const listeners = new Set<() => void>()
  return {
    get: () => value,
    set(next: T) {
      value = next
      writeJson(key, next)
      listeners.forEach((l) => l())
    },
    reload() {
      value = readJson<T>(key, fallback)
      listeners.forEach((l) => l())
    },
    subscribe(l: () => void) {
      listeners.add(l)
      return () => listeners.delete(l)
    },
  }
}
