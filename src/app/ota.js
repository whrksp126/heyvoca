// 화면 묶음 업데이트(OTA) — 앱을 켤 때 로딩 화면에서 새 버전을 확인하고, 있으면 받아서 바로 그 버전으로 다시 연다.
import { useSyncExternalStore } from 'react'
import { AppState, NativeModules, Platform } from 'react-native'
import { backendUrl } from '../webutils/common'
import { MOCK_ON } from '../v2/api/mock'
import CookieManager from '@react-native-cookies/cookies'

const Ota = NativeModules.HeyOta
const CHECK_MS = 15000 // 응답이 이보다 늦으면 끊고 다시 묻는다
const RETRY_MS = 2500
const GAP = 10 * 60 * 1000

const ON = !!Ota?.enabled && !MOCK_ON // 더미 확인용 빌드는 업데이트를 받지 않는다
let phase = ON ? 'check' : 'done' // check | net(연결을 기다리며 다시 시도) | install | done
const subs = new Set()
const set = (p) => { if (phase === p) return; phase = p; subs.forEach((f) => f()) }
/** 시작 화면이 기다리는 동안의 상태 */
export const useOtaPhase = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => phase)
/** 방금 새 버전으로 다시 연 것인지 — 회사 로고를 두 번 보여 주지 않는다 */
export const justReloaded = !!Ota?.reloaded

let last = 0
let job = null
const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms) })
const canReload = typeof Ota?.reload === 'function' // 1.2.0(35)까지는 없다 — 그 앱은 다음에 켤 때 적용된다

/** 새 버전이 있는지 묻는다 → { action, manifest }. 연결이 안 되거나 서버가 잠깐 아프면 던진다(다시 시도할 일) */
async function ask() {
  const q = `platform=${Platform.OS}&version=${Ota.version}&build=${Ota.build}&id=${Ota.id}`
  const cut = new AbortController()
  const t = setTimeout(() => cut.abort(), CHECK_MS)
  try {
    const r = await fetch(`${backendUrl}/ota/check?${q}`, { signal: cut.signal })
    if (r.status >= 500 || r.status === 429) throw new Error(`http ${r.status}`)
    const d = r.ok ? (await r.json())?.data : null
    last = Date.now()
    return d || { action: 'none' }
  } finally { clearTimeout(t) }
}
/** 받는다 → 새 버전으로 바꿀 수 있으면 true. 끊겨도 받은 파일은 남아 다음 시도에서 이어 받는다 */
const install = async (d) => { const got = await Ota.install(JSON.stringify(d.manifest), backendUrl); return got === 'installed' || got === 'have' }
// 다시 받아도 나아지지 않는 고장(파일이 깨져 올라감·저장 공간 없음 등) — 이것 때문에 앱을 영영 못 열게 하지는 않는다
const broken = (e) => /^(sha |http 4|no bundle|rename|path|id$|manifest|url)|ENOSPC|space|공간/i.test(String(e?.message || ''))

/** 로딩 화면에서 — 확인하고, 새 것이 있으면 다 받아 바꾼 뒤에만 들어간다. 느리거나 끊기면 될 때까지 다시 시도한다 */
async function boot() {
  for (let bad = 0; ;) {
    try {
      const d = await ask()
      if (d.action === 'reset') { Ota.reset(); if (Ota.id && canReload && !justReloaded) { await reopen(); return } break }
      if (d.action !== 'update') break
      if (!canReload) { install(d).catch(() => {}); break }
      // 방금 새 버전으로 다시 열었는데 또 새 것이라고 하면(서버·기기 어긋남) 끝없이 돌지 않게 그냥 들어간다
      if (justReloaded) { install(d).catch(() => {}); break }
      set('install')
      if (await install(d)) { await reopen(); return }
      break
    } catch (e) {
      if (broken(e) && ++bad >= 3) break
      if (phase !== 'install') set('net')
      await wait(RETRY_MS)
    }
  }
  set('done')
}

/** 쓰는 도중에는 받아 두기만 한다 */
function fetchLater() {
  if (job) return
  job = ask().then((d) => (d.action === 'update' ? install(d) : false)).catch(() => false).finally(() => { job = null })
}

/** 다시 켜기 — 방금 바뀐 로그인 쿠키를 먼저 저장소에 적고(Android 는 늦게 적는다) 연다 */
async function reopen() {
  if (Platform.OS === 'android') { try { await CookieManager.flush() } catch { /* 그대로 진행 */ } }
  Ota.reload()
}

export function startOta() {
  if (!ON) return () => {}
  boot()
  // 화면이 뜨고 5초 버티면 이 묶음은 멀쩡한 것으로 친다
  const t = setTimeout(() => Ota.confirm(), 5000)
  // 돌아왔을 때는 받아 두기만 한다 — 쓰는 도중에 화면을 바꾸지 않고, 다음에 켤 때 로딩 화면에서 적용한다
  const s = AppState.addEventListener('change', (v) => { if (v === 'active' && phase === 'done' && Date.now() - last > GAP) fetchLater() })
  return () => { clearTimeout(t); s.remove() }
}
