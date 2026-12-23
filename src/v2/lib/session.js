// 로그인 상태·로그인 처리·알림 토큰 — 웹 context/UserContext.jsx 에서 v2 가 쓰는 부분
import { Platform } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import CookieManager from '@react-native-cookies/cookies'
import { backendUrl, fetchDataAsync, getCookie, refreshAccessToken, refreshOffline, setCookie } from '../../webutils/common'
import postMessageManager from '../../webutils/postMessageManager'
import { MOCK_ON } from '../api/mock'
import { trackLogin, trackSignUpIfNew } from './analytics'

const send = (m) => window.ReactNativeWebView.postMessage(JSON.stringify(m))

/** 웹뷰 시절 로그인 이어받기 — iOS 는 웹뷰 쿠키 저장소가 따로라 한 번 옮긴다(Android 는 같은 저장소) */
async function adoptWebCookies() {
  if (Platform.OS !== 'ios' || (await AsyncStorage.getItem('hv_cookie_moved'))) return
  try {
    const now = await CookieManager.get(backendUrl)
    if (!now?.refresh_token) {
      const old = (await CookieManager.get(backendUrl, true))?.refresh_token
      if (old) await CookieManager.set(backendUrl, old)
    }
  } catch { /* 못 옮기면 다시 로그인하면 된다 */ }
  await AsyncStorage.setItem('hv_cookie_moved', '1')
}

/** 'in' 로그인됨 · 'out' 로그인 필요 · 'offline' 서버에 닿지 않음 */
export async function checkSession() {
  if (MOCK_ON) return 'in'
  try {
    await adoptWebCookies()
    if (!getCookie('userAccessToken') && !(await refreshAccessToken())) return refreshOffline ? 'offline' : 'out'
    const r = await fetchDataAsync(`${backendUrl}/auth/get_user_info`, 'GET', {})
    if (r === null) return refreshOffline ? 'offline' : 'out'
    if (r?.code !== 200) return r?.status >= 500 ? 'offline' : 'out'
    afterLogin(r.data)
    trackSignUpIfNew(r.data)
    return 'in'
  } catch { return 'offline' }
}

function afterLogin(user) {
  const id = user?.id ?? user?.user_id
  if (id) send({ type: 'setAnalyticsUserId', userId: String(id) })
  registerPush()
}

export async function loginGoogle({ googleId, email, name }) {
  if (!googleId || !email || !name) return false
  const r = await fetchDataAsync(`${backendUrl}/auth/login`, 'POST', { google_id: googleId, email, name })
  if (!r?.access_token) return false
  await setCookie('userAccessToken', r.access_token)
  trackLogin('google')
  return true
}
export async function loginApple({ identityToken, fullName, email, authorizationCode }) {
  if (!identityToken) return false
  const r = await fetchDataAsync(`${backendUrl}/auth/apple/oauth/app`, 'POST', { identityToken, fullName, email, authorizationCode })
  if (r?.code !== 200 || !r.accessToken) return false
  await setCookie('userAccessToken', r.accessToken)
  trackLogin('apple')
  return true
}

export const savePushToken = (token) => (token ? fetchDataAsync(`${backendUrl}/fcm/save_token`, 'POST', { fcm_token: token }).catch(() => {}) : null)
/** 이미 알림을 허용한 사용자만 조용히 토큰을 등록한다(권한 창은 띄우지 않는다) */
let off = null
function registerPush() {
  off?.()
  off = postMessageManager.waitFor('notification_permission_status', (m) => { off?.(); off = null; if (m?.granted) savePushToken(m.token) })
  send({ type: 'checkNotificationPermission' })
}
