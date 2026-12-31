// GA(Firebase Analytics) — v2 화면의 이벤트는 모두 여기로. 이름은 예전 웹·앱과 같게(대시보드 연속성).
// 이메일·이름·단어 원문 같은 개인정보는 파라미터에 넣지 않는다. 이벤트를 바꾸면 어드민 gaCatalog.js 도 고친다.
/* global localStorage, __DEV__ */
import { Platform } from 'react-native'
import analytics from '@react-native-firebase/analytics'
import { MOCK_ON } from '../api/mock'

// 개발 빌드·더미 모드는 보내지 않는다(예전 웹이 localhost 를 뺀 것과 같다)
const off = () => __DEV__ || MOCK_ON

/** 분석은 실패해도 화면 동작에 영향을 주지 않는다 */
function run(job) {
  if (off()) return
  try { job(analytics()).catch(() => {}) } catch { /* noop */ }
}

export const trackEvent = (name, params = {}) => run((a) => a.logEvent(name, params))

if (!off()) run((a) => a.setUserProperty('platform', Platform.OS === 'ios' ? 'app_ios' : 'app_android'))

// ───────── 화면 조회 ─────────
const FULL = {
  상점: '/book-store', 프로필: '/mypage', '단어 사전': '/dictionary', 단어: '/dictionary', 단어장: '/vocabulary-sheets',
  '사진으로 찾기': '/ocr', 설정: '/settings', '보카 통계': '/stats', '연속 학습': '/streak', 고객지원: '/support', '단어장 학습': '/take-test',
}
const ROUTE = { '/v2': '/home', '/v2/study': '/take-test', '/login': '/login' }
let route = null
let full = null
let shown = null

function screen() {
  const name = full || route
  if (!name || name === shown) return
  shown = name
  run((a) => a.logScreenView({ screen_name: name, screen_class: name, page_path: name }))
}
export function trackRoute(pathname) { route = ROUTE[pathname] || route; screen() }
/** 열린 오버레이 중 맨 위의 전체 화면 시트가 지금 화면이다(아래 시트·팝업은 세지 않는다) */
export function trackOverlay(stack) {
  const top = [...stack].reverse().find((o) => o.kind === 'full' && FULL[o.options?.title])
  full = top ? FULL[top.options.title] : null
  screen()
}

// ───────── 가입·로그인 ─────────
let pendingMethod = null
export function trackLogin(method) {
  pendingMethod = method
  trackEvent('login', { method })
}
/** 로그인 직후 내 정보를 받았을 때 — 서버가 신규 여부를 주지 않아 '가입일이 오늘(KST)'로 판단, 계정당 한 번 */
export function trackSignUpIfNew(user) {
  const method = pendingMethod
  pendingMethod = null
  const id = user?.id ?? user?.user_id
  if (!method || !id || off()) return
  const today = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10)
  const key = `hv_signup_logged:${id}`
  if (user.created_date !== today || localStorage.getItem(key)) return
  localStorage.setItem(key, '1')
  trackEvent('sign_up', { method })
}

// ───────── 홈 CTA ─────────
export const trackHomeStudyTap = (mode) => trackEvent('home_study_tap', { mode })

// ───────── 학습 ─────────
const TEST_TYPE = { review: 'today', new: 'plant', sentence: 'sentence', book: 'book' }
export const trackStudyStart = (mode, wordCnt) => trackEvent('study_start', { test_type: TEST_TYPE[mode] || mode, word_cnt: wordCnt })

/** 학습 도중(phase=play) 포기하고 나갈 때 */
export const trackStudyAbandon = (mode, answeredCnt) => trackEvent('study_abandon', { test_type: TEST_TYPE[mode] || mode, answered_cnt: answeredCnt })

/** 결과가 서버에 저장된 뒤. answers = 문제별 채점 결과(아는지 확인에서 모른 것은 세지 않는다) */
export function trackStudyComplete(mode, answers, newWords, userId) {
  const graded = answers.filter((a) => a.items?.length && !(a.role === 'pretest' && a.items.some((x) => !x.ok)))
  const correct = graded.filter((a) => a.items.every((x) => x.ok)).length
  trackEvent('study_complete', {
    test_type: TEST_TYPE[mode] || mode, question_cnt: graded.length,
    correct_cnt: correct, incorrect_cnt: graded.length - correct,
  })
  if (newWords) trackEvent('new_word_complete', { word_cnt: newWords.learned.length, known_cnt: newWords.known.length })
  // 계정당 첫 학습 완료 — 가입 → 첫 학습 퍼널
  if (userId && !off()) {
    const key = `hv_first_study:${userId}`
    if (!localStorage.getItem(key)) {
      localStorage.setItem(key, '1')
      trackEvent('first_study_complete', { test_type: TEST_TYPE[mode] || mode })
    }
  }
}

// ───────── 상점(보석으로 사기) ─────────
export function trackShopBuy({ kind, id }, price) {
  if (kind === 'book') trackEvent('bookstore_add', { book_id: String(id) })
  if (kind === 'empty_book') trackEvent('vocabook_create')
  if (price > 0) trackEvent('spend_virtual_currency', { virtual_currency_name: 'gem', value: price, item_name: kind === 'item' ? String(id) : kind })
}

// ───────── 보석 결제(인앱) ─────────
const goods = (p) => ({ value: Number(p?.price) || 0, currency: 'KRW', items: [{ item_id: String(p?.product_id) }] })
export const trackCheckout = (p) => trackEvent('begin_checkout', goods(p))
export const trackPurchase = (p, data) => trackEvent('purchase', { ...goods(p), ...(data?.transaction_id ? { transaction_id: String(data.transaction_id) } : {}) })
export const trackPurchaseFail = (p, reason) => trackEvent('purchase_failed', { item_id: String(p?.product_id), reason: String(reason || 'unknown').slice(0, 90) })
