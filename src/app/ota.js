// 화면 묶음 업데이트(OTA) — 앱을 켤 때 로딩 화면에서 새 버전을 확인하고, 있으면 받아서 바로 그 버전으로 다시 연다.
import { useSyncExternalStore } from 'react'
import { AppState, NativeModules, Platform } from 'react-native'
import { backendUrl } from '../webutils/common'
import CookieManager from '@react-native-cookies/cookies'

const Ota = NativeModules.HeyOta
const CHECK_MS = 6000 // 확인이 이보다 늦으면 기다리지 않고 들어간다(그래도 뒤에서 마저 받아 둔다)
const INSTALL_MS = 40000 // 받는 데 이보다 오래 걸리면 들어가고, 받은 것은 다음에 쓴다
const GAP = 10 * 60 * 1000

let phase = Ota?.enabled ? 'check' : 'done' // check | install | done
const subs = new Set()
const set = (p) => { if (phase === p) return; phase = p; subs.forEach((f) => f()) }
/** 시작 화면이 기다리는 동안의 상태 */
export const useOtaPhase = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => phase)
/** 방금 새 버전으로 다시 연 것인지 — 회사 로고를 두 번 보여 주지 않는다 */
export const justReloaded = !!Ota?.reloaded

let last = 0
let job = null
/** 새 묶음을 확인하고 받는다 → 새 것을 받았으면 true */
function fetchNew(onFound) {
  if (job) return job
  job = (async () => {
    try {
      const q = `platform=${Platform.OS}&version=${Ota.version}&build=${Ota.build}&id=${Ota.id}`
      const r = await fetch(`${backendUrl}/ota/check?${q}`)
      if (!r.ok) return false
      const d = (await r.json())?.data
      last = Date.now()
      if (d?.action === 'reset') { Ota.reset(); return !!Ota.id }
      if (d?.action !== 'update') return false
      onFound?.()
      const got = await Ota.install(JSON.stringify(d.manifest), backendUrl)
      return got === 'installed' || got === 'have'
    } catch { return false } finally { job = null }
  })()
  return job
}
const wait = (ms) => new Promise((ok) => { setTimeout(() => ok('late'), ms) })
const canReload = typeof Ota?.reload === 'function' // 1.2.0(35)까지는 없다 — 그 앱은 다음에 켤 때 적용된다

async function boot() {
  let found = null
  const seen = new Promise((ok) => { found = () => ok('found') })
  const all = fetchNew(() => { if (canReload && phase === 'check') set('install'); found() })
  const first = await Promise.race([all, seen, wait(CHECK_MS)])
  const got = first === 'found' && canReload ? await Promise.race([all, wait(INSTALL_MS)]) : first
  // 방금 새 버전으로 다시 열었는데 또 새 것이라고 하면(서버·기기 어긋남) 끝없이 돌지 않게 그냥 들어간다
  if (got === true && canReload && !justReloaded) { await reopen(); return }
  set('done')
}

/** 다시 켜기 — 방금 바뀐 로그인 쿠키를 먼저 저장소에 적고(Android 는 늦게 적는다) 연다 */
async function reopen() {
  if (Platform.OS === 'android') { try { await CookieManager.flush() } catch { /* 그대로 진행 */ } }
  Ota.reload()
}

export function startOta() {
  if (!Ota?.enabled) return () => {}
  boot()
  // 화면이 뜨고 5초 버티면 이 묶음은 멀쩡한 것으로 친다
  const t = setTimeout(() => Ota.confirm(), 5000)
  // 돌아왔을 때는 받아 두기만 한다 — 쓰는 도중에 화면을 바꾸지 않고, 다음에 켤 때 로딩 화면에서 적용한다
  const s = AppState.addEventListener('change', (v) => { if (v === 'active' && phase === 'done' && Date.now() - last > GAP) fetchNew() })
  return () => { clearTimeout(t); s.remove() }
}
