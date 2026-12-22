// localStorage·sessionStorage 자리 — 시작할 때 AsyncStorage 에서 한 번 올려 두고, 읽기는 메모리에서 바로 한다.
import AsyncStorage from '@react-native-async-storage/async-storage'

const PRE = 'ls:'
function make(prefix) {
  const m = new Map()
  return {
    _m: m,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { const s = String(v); m.set(k, s); if (prefix) AsyncStorage.setItem(prefix + k, s).catch(() => {}) },
    removeItem: (k) => { m.delete(k); if (prefix) AsyncStorage.removeItem(prefix + k).catch(() => {}) },
    clear: () => { const ks = [...m.keys()]; m.clear(); if (prefix) AsyncStorage.multiRemove(ks.map((k) => prefix + k)).catch(() => {}) },
    get length() { return m.size },
    key: (i) => [...m.keys()][i] ?? null,
  }
}
export const localStorage = make(PRE)
export const sessionStorage = make(null)

let job = null
export function hydrateStorage() {
  if (!job) {
    job = AsyncStorage.getAllKeys()
      .then((ks) => AsyncStorage.multiGet(ks.filter((k) => k.startsWith(PRE))))
      .then((rows) => rows.forEach(([k, v]) => { const n = k.slice(PRE.length); if (v !== null && !localStorage._m.has(n)) localStorage._m.set(n, v) }))
      .catch(() => {})
  }
  return job
}
