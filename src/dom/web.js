// 웹 전역(window·document·navigator …) 자리 — babel-dom 이 v2 코드의 전역 이름을 여기로 잇는다.
// 진짜 global 은 건드리지 않는다(라이브러리가 '웹 환경'으로 착각하지 않게).
import { AppState, Share, unstable_batchedUpdates as batch } from 'react-native'
import { current, setTheme, getTheme } from './env'
import { localStorage, sessionStorage } from './storage'
import { APP_USER_AGENT } from '../utils/appMeta'

export { localStorage, sessionStorage }

// 옛 구조(legacy root)는 타이머 안의 setState 를 하나씩 따로 그린다 — 웹(React 18)처럼 묶어서 그리게 한다
const gSetTimeout = setTimeout, gSetInterval = setInterval
const batched = (f) => (...a) => batch(() => { f(...a) })
const setTimeout_ = (f, ms, ...a) => gSetTimeout(batched(f), ms, ...a)
const setInterval_ = (f, ms, ...a) => gSetInterval(batched(f), ms, ...a)
export { setTimeout_ as setTimeout, setInterval_ as setInterval }

export class Event { constructor(type, init) { this.type = type; Object.assign(this, init); this.defaultPrevented = false; this.cancelable = true } preventDefault() { this.defaultPrevented = true } stopPropagation() { this._stop = true } stopImmediatePropagation() { this._stop = true } }
export class PopStateEvent extends Event {}

function target() {
  const map = new Map()
  return {
    addEventListener(t, f, opt) { const cap = opt === true || !!opt?.capture; if (!map.has(t)) map.set(t, []); const l = map.get(t); if (!l.some((x) => x.f === f && x.cap === cap)) l.push({ f, cap }) },
    removeEventListener(t, f, opt) { const cap = opt === true || !!opt?.capture; const l = map.get(t); if (!l) return; const i = l.findIndex((x) => x.f === f && x.cap === cap); if (i >= 0) l.splice(i, 1) },
    dispatchEvent(e) {
      const l = map.get(e.type); if (!l) return true
      batch(() => { for (const x of [...l.filter((y) => y.cap), ...l.filter((y) => !y.cap)]) { if (e._stop) break; try { x.f(e) } catch (err) { console.error(err) } } })
      return !e.defaultPrevented
    },
  }
}

export class URLSearchParams {
  constructor(s = '') { this.m = {}; String(s).replace(/^\?/, '').split('&').filter(Boolean).forEach((p) => { const i = p.indexOf('='); this.m[decodeURIComponent(i < 0 ? p : p.slice(0, i))] = i < 0 ? '' : decodeURIComponent(p.slice(i + 1).replace(/\+/g, ' ')) }) }
  get(k) { return this.m[k] ?? null }
  has(k) { return k in this.m }
  set(k, v) { this.m[k] = String(v) }
  delete(k) { delete this.m[k] }
  toString() { return Object.entries(this.m).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&') }
}

// ── 주소·기록(memory) — 브라우저와 같은 규칙: back/go 는 다음 틱에 popstate ──
const split = (u) => { const [p, q] = String(u).split('?'); return { pathname: p || '/', search: q ? `?${q}` : '' } }
const stack = [{ url: '/', state: null }]
let idx = 0
const routeSubs = new Set()
const changed = () => batch(() => routeSubs.forEach((f) => f()))
export const onRoute = (f) => { routeSubs.add(f); return () => routeSubs.delete(f) }
const abs = (u) => { if (!u) return stack[idx].url; if (u[0] === '?') return split(stack[idx].url).pathname + u; return u }
const history = {
  get state() { return stack[idx].state },
  get length() { return stack.length },
  pushState(state, _, url) { stack.splice(idx + 1); stack.push({ url: abs(url), state }); idx += 1; if (url) changed() },
  replaceState(state, _, url) { stack[idx] = { url: abs(url), state }; if (url) changed() },
  go(n) { setTimeout(() => { const to = Math.max(0, Math.min(stack.length - 1, idx + n)); if (to === idx) return; idx = to; window.dispatchEvent(new PopStateEvent('popstate', { state: stack[idx].state })); changed() }, 0) },
  back() { history.go(-1) },
}
const location = {
  get pathname() { return split(stack[idx].url).pathname },
  get search() { return split(stack[idx].url).search },
  get href() { return stack[idx].url },
  set href(u) { location.replace(u) },
  replace(u) { stack.splice(0, stack.length, { url: u, state: null }); idx = 0; changed() },
  reload() {},
}

// ── 앱(네이티브) 메시지 — 웹뷰 브릿지 자리. 같은 앱 안에서 바로 부르고 회신은 window 'message' 로 온다 ──
let onNative = () => {}
export const bridgeRef = { current: { postMessage: (data) => window.dispatchEvent(new Event('message', { data })), injectJavaScript: () => {} } }
export const setNativeHandler = (f) => { onNative = f }

// (…펼치기로 합치면 getter 가 그 순간 값으로 굳는다)
const live = (obj) => Object.defineProperties(target(), Object.getOwnPropertyDescriptors(obj))
export const window = live({
  get innerWidth() { return current.w },
  get innerHeight() { return current.h },
  history, location, localStorage, sessionStorage,
  ReactNativeWebView: { postMessage: (s) => onNative(s) },
  __hvNativeAudio: 1,
  setTimeout: setTimeout_, clearTimeout: (t) => clearTimeout(t), setInterval: setInterval_, clearInterval: (t) => clearInterval(t),
  requestAnimationFrame: (f) => requestAnimationFrame(f), cancelAnimationFrame: (t) => cancelAnimationFrame(t),
  scrollTo() {}, matchMedia: undefined, speechSynthesis: undefined, onBackPressed: null,
})

const dataset = {}
Object.defineProperty(dataset, 'hvTheme', { get: getTheme, set: setTheme, enumerable: true })
export const document = live({
  get hidden() { return AppState.currentState === 'background' },
  get visibilityState() { return document.hidden ? 'hidden' : 'visible' },
  documentElement: { dataset, style: { setProperty() {}, removeProperty() {}, getPropertyValue: () => '' } },
  body: null, activeElement: null, getElementById: () => null, querySelector: () => null,
})
let wasHidden = false
AppState.addEventListener('change', (s) => {
  const hid = s === 'background'
  if (hid !== wasHidden) { wasHidden = hid; document.dispatchEvent(new Event('visibilitychange')) }
  if (s === 'active') window.dispatchEvent(new Event('focus'))
})

export const navigator = { userAgent: APP_USER_AGENT, platform: '', maxTouchPoints: 1, share: ({ text }) => Share.share({ message: text }) }
export const key = (k, extra) => window.dispatchEvent(new Event('keydown', { key: k, target: {}, ...extra }))
