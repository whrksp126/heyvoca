// 웹 utils/common 자리 — 서버 호출(토큰·401 갱신)과 발음(TTS). 소리는 앱 재생기(HeyAudio)로 바로 낸다.
import Config from 'react-native-config'
import { NativeModules, Platform } from 'react-native'
import { SUPPORTED_TTS_LANGS } from './lang'
import { getAppRequestHeaders } from '../utils/appMeta'
import { getCookieFromAsyncStorage, saveCookieToAsyncStorage } from '../utils/asyncStorage'

const { HeyAudio } = NativeModules
export const backendUrl = Config.APP_ENV === 'local' && Platform.OS === 'android' && Config.ANDROID_BACK_URL ? Config.ANDROID_BACK_URL : Config.BACK_URL
export const nodeEnv = Config.APP_ENV

export const stripHtmlTags = (html) => (html == null ? '' : String(html).replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim())

// ── 로그인 토큰 — access 는 기기 저장소, refresh 는 OS 쿠키 저장소(HttpOnly, fetch 가 알아서 싣는다) ──
const jar = {}
export async function hydrateToken() { jar.userAccessToken = (await getCookieFromAsyncStorage('userAccessToken')) || null }
export const getCookie = (name) => jar[name] || null
export function setCookie(name, value, days = 365) {
  jar[name] = days < 0 ? null : value
  return saveCookieToAsyncStorage(name, value, new Date(Date.now() + days * 86400000).toUTCString())
}

let refreshing = null
/** 동시에 여러 요청이 401 을 받아도 갱신은 한 번만(refresh 회전이라 두 번 부르면 뒤엣것이 실패한다) */
/** 마지막 토큰 갱신이 서버에 닿지 못해 실패했나(로그아웃으로 보면 안 된다) */
export let refreshOffline = false
export function refreshAccessToken() {
  if (!refreshing) {
    refreshing = (async () => {
      try {
        const r = await fetch(`${backendUrl}/auth/refresh`, { method: 'POST', credentials: 'include', headers: getAppRequestHeaders() })
        refreshOffline = !r.ok && r.status !== 401 && r.status !== 403 // 서버 오류·요청 과다(429)는 로그아웃이 아니다
        if (!r.ok) return false
        const d = await r.json()
        setCookie('userAccessToken', d.access_token)
        return true
      } catch { refreshOffline = true; return false } finally { setTimeout(() => { refreshing = null }, 0) }
    })()
  }
  return refreshing
}

export async function fetchDataAsync(url, method, data, form = false, retried = false) {
  const headers = { Authorization: `Bearer ${getCookie('userAccessToken')}`, ...getAppRequestHeaders() }
  if (!form) headers['Content-Type'] = 'application/json'
  const opt = { method, headers, credentials: 'include' }
  let to = url
  if (method !== 'GET' && form) {
    const fd = new FormData()
    fd.append('json_data', JSON.stringify(data.json_data))
    data.form_data.forEach(({ key, value }) => fd.append(key, value))
    opt.body = fd
  } else if (method !== 'GET') opt.body = JSON.stringify(data)
  if (method === 'GET' || method === 'DELETE') {
    const q = Object.keys(data || {}).map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(String(data[k]))}`).join('&')
    if (q) to += `?${q}`
  }
  const res = await fetch(to, opt)
  if (res.ok) {
    const ct = res.headers.get('Content-Type') || ''
    if (ct.includes('application/json')) return res.json()
    if (ct.includes('text/')) return res.text()
    return res.blob()
  }
  if (res.status === 401) {
    if (!retried && (await refreshAccessToken())) return fetchDataAsync(url, method, data, form, true)
    return null
  }
  return res
}

// ── 발음 ── /tts/resolve → 음성 파일 → 앱 재생기
export const ttsVoiceFor = () => ''
const b64 = new Map() // key → base64 mp3(최근 120개)
const inflight = new Map()
const waiting = []
let active = 0
const MAX = 4
const keyOf = (t, lang) => `${lang}::${t}`
const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i += 1) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return `t${(h >>> 0).toString(36)}${s.length}` }
const pump = () => { while (active < MAX && waiting.length) waiting.shift().start() }

async function load(t, lang, key) {
  const d = await fetchDataAsync(`${backendUrl}/tts/resolve`, 'GET', { text: t, language: lang })
  if (!d?.url) return null
  const r = await fetch(d.url)
  if (!r.ok) return null
  const blob = await r.blob()
  const s = await new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(String(f.result).split(',')[1] || ''); f.onerror = no; f.readAsDataURL(blob) })
  if (b64.size >= 120) b64.delete(b64.keys().next().value)
  b64.set(key, s)
  return s
}
export function prefetchTextSound(text, lang, opts) {
  const t = (text ?? '').trim()
  if (!t || !SUPPORTED_TTS_LANGS.includes(lang)) return Promise.resolve(null)
  const key = keyOf(t, lang)
  if (b64.has(key)) return Promise.resolve(b64.get(key))
  const cur = inflight.get(key)
  if (cur) { if (opts?.priority) cur.start(); return cur.p }
  const item = { on: false }
  item.p = new Promise((resolve) => {
    item.start = () => {
      if (item.on) return
      item.on = true; active += 1
      load(t, lang, key).catch(() => null).then(resolve).finally(() => { active -= 1; inflight.delete(key); pump() })
    }
  })
  inflight.set(key, item)
  if (opts?.priority || active < MAX) item.start()
  else waiting.push(item)
  return item.p
}

let req = 0
/** 재생이 끝나면(또는 끊기면) 풀린다. onMeta 는 실제 길이(초) */
export async function getTextSound(text, lang, onMeta, rate = 1) {
  req += 1
  const id = req
  HeyAudio?.ttsStop()
  const t = (text ?? '').trim()
  const data = b64.get(keyOf(t, lang)) || (await prefetchTextSound(t, lang, { priority: true }))
  if (!data || id !== req || !HeyAudio) return
  try {
    const r = await HeyAudio.tts(`tts${id}`, hash(keyOf(t, lang)), data, rate > 0 ? rate : 1)
    if (r?.duration > 0) onMeta?.(r.duration)
    await HeyAudio.ttsEnd(`tts${id}`)
  } catch { /* 소리 없이 넘어간다 */ }
}
export function stopCurrentSound() { req += 1; HeyAudio?.ttsStop() }
