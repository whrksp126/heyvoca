// 로딩 화면에서 v2 화면들이 쓸 데이터·화면 코드를 미리 받아 둔다 — 버튼을 누르면 바로 보이게.
import { prefetchQuery } from './query'
import { v2Fetch } from './client'
import { getHome } from './home'
import { getMe } from './me'
import { getShop } from './shop'
import { getProfile } from './profile'
import { getSettings } from './settings'

const LIMIT_MS = 6000

// 로딩 화면에 '지금 실제로 무엇을 받는지' 보여 주기 위한 진행 상태(꾸민 문구 없이 실제 작업 이름)
const pending = new Map()
let seq = 0
function track(label, p) {
  const id = ++seq
  pending.set(id, label)
  return Promise.resolve(p).finally(() => pending.delete(id))
}
/** 지금 받는 중인 것들의 이름 */
export const loadStatus = () => [...pending.values()]

/** 모두 끝나거나 상한(6초)이 지나면 풀린다. 실패는 무시(화면이 열릴 때 다시 불러온다). */
export function prefetchV2(platform = 'android') {
  const jobs = [
    track('홈 화면 정보', prefetchQuery(['v2', 'home'], getHome)),
    track('내 계정 정보', prefetchQuery(['v2', 'me'], getMe)),
    track('상점 목록', prefetchQuery(['v2', 'shop'], getShop)),
    track('보카 통계', prefetchQuery(['v2', 'stats'], () => v2Fetch('/stats'))),
    track('프로필', prefetchQuery(['v2', 'profile'], getProfile)),
    track('설정', prefetchQuery(['v2', 'settings'], getSettings)),
    track('단어 사전', prefetchQuery(['v2', 'dict-home'], () => v2Fetch('/dict/home'))),
    track('내 단어장 목록', prefetchQuery(['v2', 'books'], () => v2Fetch('/books'))),
    track('보석 상품', prefetchQuery(['v2', 'shop-gems', platform], () => v2Fetch('/shop/gems', 'GET', { platform }))),
  ]
  return Promise.race([Promise.allSettled(jobs), new Promise((r) => setTimeout(r, LIMIT_MS))])
}
