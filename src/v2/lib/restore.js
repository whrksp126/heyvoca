// 하던 화면 기억 — 앱을 나갔다 온 사이 OS 가 앱을 정리했으면 그 화면으로, 직접 닫았거나 재부팅했으면 홈에서 시작한다.
//   구분: Android 는 savedInstanceState, iOS 는 장면 상태 복원(네이티브 HeyLaunch.restored)
import { NativeModules } from 'react-native'
import { peekSnap } from '../pages/learn/learnSnap'

const KEY = 'hv2:lastScreen'
const OPEN = { 설정: 'settings', 프로필: 'profile', '단어 사전': 'dict', 상점: 'shop', '보카 통계': 'stats', '연속 학습': 'streak' }
let path = '/v2'
const save = (p) => { try { localStorage.setItem(KEY, p) } catch { /* noop */ } }
export function rememberRoute(loc) { path = loc.pathname === '/v2/study' ? loc.pathname + loc.search : '/v2'; save(path) }
export function rememberOverlay(stack) {
  if (path !== '/v2') return
  const full = stack.find((o) => o.kind === 'full')
  const k = full && OPEN[full.options?.title]
  save(k ? `/v2?open=${k}` : '/v2')
}

const studyPath = (s) => `/v2/study?mode=${s.mode === 'new' ? 'plant' : s.mode}`
/** 앱을 켰을 때 처음 갈 주소와, 홈에서 '이어 하기'를 물어볼 학습 */
export function startScreen() {
  const snap = peekSnap()
  if (NativeModules.HeyLaunch?.restored) {
    const last = localStorage.getItem(KEY) || '/v2'
    if (!last.startsWith('/v2/study')) return { to: last, resume: null }
    return snap ? { to: studyPath(snap), resume: null } : { to: '/v2', resume: null }
  }
  return { to: '/v2', resume: snap ? studyPath(snap) : null }
}
