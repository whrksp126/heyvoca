// 홈 화면 위젯 — 웹이 위젯에 보여 줄 내용을 앱(네이티브)에 보낸다. 앱이 { kind, data } 를 저장해 위젯을 다시 그린다.
// 지금은 연속 기록 하나다. 위젯이 늘면 같은 자리에 kind 를 더하고 설정 '홈 화면 위젯'에 고르기를 붙인다.
export const WIDGET_KINDS = [
  { id: 'streak', name: '연속 기록', sub: '연속 일수와 오늘 학습했는지를 보여 줘요', ready: true },
]
const KEY = 'hv2_widget_kind'

export function getWidgetKind() {
  try { const k = localStorage.getItem(KEY); return WIDGET_KINDS.some((w) => w.id === k && w.ready) ? k : 'streak' } catch { return 'streak' }
}
export function setWidgetKind(k) { try { localStorage.setItem(KEY, k) } catch { /* noop */ } }

/** 홈 데이터(h)로 위젯 내용을 만들어 보낸다 — 앱 밖(브라우저)에서는 아무것도 안 한다 */
export function pushWidget(h) {
  const rn = typeof window !== 'undefined' && window.ReactNativeWebView
  if (!rn || !h) return
  const kind = getWidgetKind()
  const data = kind === 'streak' ? { days: h.streak?.days ?? 0, studied_today: !!h.streak?.studied_today } : {}
  try { rn.postMessage(JSON.stringify({ type: 'widgetUpdate', props: { kind, data } })) } catch { /* noop */ }
}
