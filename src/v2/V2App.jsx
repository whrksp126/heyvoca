import IdleSaver from './pages/common/IdleSaver'
import { useEffect, useRef } from 'react'
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { setDefaultStatusBarStyle } from '../webutils/statusBarManager'
import Home from './pages/Home'
import Study from './pages/learn/LearnScreen'
import { OverlayProvider, useOverlay } from './overlay'
import { runBackHandler } from './lib/back'
import { bgm } from './lib/feel'
import { useSettings } from './api/settings'
import { rememberRoute } from './lib/restore'
import { trackRoute } from './lib/analytics'

/**
 * 뒤로가기 다리 — 앱이 부르는 window.onBackPressed 를 v2 단계(lib/back.js)로 처리한다.
 * 홈에서는 '한 번 더 누르면 앱이 종료돼요' 토스트(v2 토스트) → 2초 안에 다시 누르면 종료.
 */
function BackBridge() {
  const ov = useOverlay()
  const loc = useLocation()
  const navigate = useNavigate()
  const st = useRef({ ov, loc, navigate, exitAt: 0 })
  st.current.ov = ov; st.current.loc = loc; st.current.navigate = navigate
  useEffect(() => {
    const prev = window.onBackPressed
    const handler = (opts = {}) => {
      if (window.__hvNotices?.length) { if (opts?.direction !== 'horizontal') window.__hvNotices[window.__hvNotices.length - 1](); return }
      const { ov: o, loc: l, navigate: nav } = st.current
      const horizontal = opts?.direction === 'horizontal'
      const depth = o.depth()
      if (depth > 0) {
        if (runBackHandler(depth)) return
        o.closeTop()
        return
      }
      if (runBackHandler(0)) return
      if (l.pathname === '/v2' || l.pathname === '/v2/') {
        if (horizontal) return // iOS 가장자리 스와이프로는 앱을 끄지 않는다
        const now = Date.now()
        if (now - st.current.exitAt < 2000) {
          st.current.exitAt = 0
          try { window.ReactNativeWebView?.postMessage(JSON.stringify({ type: 'closeApp' })) } catch { /* noop */ }
          return
        }
        st.current.exitAt = now
        o.toast('한 번 더 누르면 앱이 종료돼요', { anchor: 'bottom' })
        return
      }
      nav('/v2', { replace: true })
    }
    window.onBackPressed = handler
    return () => { if (window.onBackPressed === handler) window.onBackPressed = prev }
  }, [])
  return null
}

/** 화면 테마 — 설정값을 <html data-hv-theme> 로. 다음 실행 첫 화면(설정 받기 전)도 같은 색이 되게 기억해 둔다. */
const THEMES = ['cream', 'blossom', 'mint', 'sky', 'night']
try { const t = localStorage.getItem('hv2_theme'); if (THEMES.includes(t)) document.documentElement.dataset.hvTheme = t } catch { /* noop */ }
/** 앱(네이티브) 상태 표시줄·바탕 — 밤 농장은 어두운 바탕이라 흰 글자, 나머지는 진한 글자 */
function applyNativeTheme(v) {
  const dark = v === 'night'
  setDefaultStatusBarStyle(dark ? 'light-content' : 'dark-content')
  const rn = typeof window !== 'undefined' && window.ReactNativeWebView
  if (!rn) return
  try { rn.postMessage(JSON.stringify({ type: 'setNativeTheme', props: { theme: dark ? 'dark' : 'light' } })) } catch { /* noop */ }
}
function ThemeSync() {
  const t = useSettings().data?.theme
  useEffect(() => {
    if (!t) return
    const v = THEMES.includes(t) ? t : 'cream'
    document.documentElement.dataset.hvTheme = v
    try { localStorage.setItem('hv2_theme', v) } catch { /* noop */ }
    applyNativeTheme(v)
  }, [t])
  return null
}

/** v2 앱 루트 — 기존 Provider/Context 와 무관한 별도 트리. 라우트 /v2/* (하단 탭 없음) */
export default function V2App() {
  const location = useLocation()
  // 상태 표시줄·바탕 — 저장해 둔 테마로 바로 맞춘다
  useEffect(() => applyNativeTheme(document.documentElement.dataset.hvTheme), [])

  // 배경음 — 들어오자마자. 설정의 '배경음'을 끄면 스스로 멈추고, 앱이 뒤로 가면 앱 재생기가 멈췄다가 돌아오면 잇는다
  useEffect(() => { bgm.start(); return () => bgm.stop() }, [])

  // 지금 화면을 적어 둔다 — OS 가 앱을 정리했다가 다시 켠 경우 하던 화면으로 돌아가게(lib/restore.js)
  useEffect(() => { rememberRoute(location); trackRoute(location.pathname) }, [location])

  return (
    <div className="hv-root hv-app-root h-full w-full overflow-hidden font-hv">
      <OverlayProvider>
        <BackBridge />
        <ThemeSync />
        <IdleSaver />
        <Routes>
          <Route path="/v2" element={<Home />} />
          <Route path="/v2/study" element={<Study />} />
          <Route path="/v2/*" element={<Navigate to="/v2" replace />} />
        </Routes>
      </OverlayProvider>
    </div>
  )
}
