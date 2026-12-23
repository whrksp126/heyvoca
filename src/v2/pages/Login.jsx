// 로그인 화면 — 그림은 LoginView, 여기서는 구글·애플 결과를 받아 서버에 로그인한다(웹 pages/Login.jsx).
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import postMessageManager from '../../webutils/postMessageManager'
import { getDevicePlatform } from '../../webutils/osFunction'
import LoginView, { LoginBusy } from './LoginView'
import { showNotice } from './common/notice'
import { loginApple, loginGoogle } from '../lib/session'
import { trackRoute } from '../lib/analytics'

const fail = (code) => showNotice(code === 'cancelled'
  ? { title: '로그인을 취소했어요', body: '언제든 다시 로그인할 수 있어요.' }
  : { title: '로그인하지 못했어요', body: '잠시 뒤 다시 시도해 주세요.' })

export default function Login() {
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const run = (job) => async (m) => {
      setBusy(true)
      let ok = false
      try { ok = await job(m) } catch { /* 아래에서 알린다 */ }
      if (ok) navigate('/', { replace: true })
      else { setBusy(false); fail('failed') }
    }
    postMessageManager.setupAppGoogleAuth(run(loginGoogle))
    postMessageManager.setupAppAppleAuth(run(loginApple))
    postMessageManager.setupAppOAuthError(({ code }) => { setBusy(false); fail(code) })
    return () => { postMessageManager.removeAppGoogleAuth(); postMessageManager.removeAppAppleAuth(); postMessageManager.removeAppOAuthError() }
  }, [navigate])
  useEffect(() => trackRoute('/login'), [])
  // 뒤로가기 — 알림 시트가 떠 있으면 닫고, 아니면 앱을 나간다
  useEffect(() => {
    const h = (o) => { if (window.__hvNotices?.length) window.__hvNotices[window.__hvNotices.length - 1](); else if (o?.direction !== 'horizontal') postMessageManager.sendMessageToReactNative('closeApp') }
    window.onBackPressed = h
    return () => { if (window.onBackPressed === h) window.onBackPressed = null }
  }, [])

  if (busy) return <LoginBusy />
  return (
    <LoginView showApple={getDevicePlatform() === 'ios'}
      onGoogle={() => postMessageManager.sendMessageToReactNative('launchGoogleAuth')}
      onApple={() => postMessageManager.sendMessageToReactNative('launchAppleAuth')} />
  )
}
