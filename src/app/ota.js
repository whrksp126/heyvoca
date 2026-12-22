import { AppState, NativeModules, Platform } from 'react-native'
import { backendUrl } from '../webutils/common'

const Ota = NativeModules.HeyOta
const GAP = 30 * 60 * 1000
let last = 0
let busy = false

/** 새 화면 묶음이 있으면 조용히 받아 둔다 — 쓰는 중에 바꾸지 않고, 다음에 앱을 켤 때 적용된다 */
async function check() {
  if (busy || Date.now() - last < GAP) return
  busy = true
  try {
    const q = `platform=${Platform.OS}&version=${Ota.version}&build=${Ota.build}&id=${Ota.id}`
    const r = await fetch(`${backendUrl}/ota/check?${q}`)
    if (!r.ok) return
    const d = (await r.json())?.data
    last = Date.now()
    if (d?.action === 'reset') Ota.reset()
    else if (d?.action === 'update') await Ota.install(JSON.stringify(d.manifest), backendUrl)
  } catch { /* 다음 기회에 다시 */ } finally { busy = false }
}

export function startOta() {
  if (!Ota?.enabled) return () => {}
  // 화면이 뜨고 5초 버티면 이 묶음은 멀쩡한 것으로 친다
  const t = setTimeout(() => { Ota.confirm(); check() }, 5000)
  const s = AppState.addEventListener('change', (v) => { if (v === 'active') check() })
  return () => { clearTimeout(t); s.remove() }
}
