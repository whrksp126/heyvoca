// 앱을 켜면 처음 나오는 로딩 화면 — 웹 pages/Index.jsx 와 같은 순서·문구·시간.
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Platform } from 'react-native'
import Splash from './Splash'
import { loadStatus, prefetchV2 } from '../api/prefetch'
import { preloadFeelNative } from '../lib/feel/nativePreload'
import { checkSession } from '../lib/session'
import { startScreen } from '../lib/restore'
import { useOtaPhase } from '../../app/ota'

const GRACE = 420 // 다 받은 뒤 넘어가기 전 대기
const MIN_SHOW = 800 // 최소로 보여 주는 시간

export default function Start({ onPainted }) {
  const navigate = useNavigate()
  const [st, setSt] = useState('check') // check | offline | out | in
  const [sound, setSound] = useState(false)
  const [data, setData] = useState(false)
  const ota = useOtaPhase() // 새 버전 확인·받기 — 끝나야 들어간다
  const at = useRef(Date.now())
  const [, tick] = useState(0)

  useEffect(() => { const f = requestAnimationFrame(() => requestAnimationFrame(() => onPainted?.())); return () => cancelAnimationFrame(f) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const id = setInterval(() => tick((t) => t + 1), 250); return () => clearInterval(id) }, [])

  useEffect(() => {
    let alive = true, t = null
    const go = async () => {
      const r = await checkSession()
      if (!alive) return
      setSt(r)
      if (r === 'offline') t = setTimeout(go, 3000)
      if (r === 'in') prefetchV2(Platform.OS).finally(() => { if (alive) setData(true) })
    }
    go()
    return () => { alive = false; clearTimeout(t) }
  }, [])
  // 소리 — 홈에 들어가자마자 나게. 늦어도 6초 뒤엔 넘어간다
  useEffect(() => { const t = setTimeout(() => setSound(true), 6000); preloadFeelNative().finally(() => setSound(true)); return () => clearTimeout(t) }, [])

  useEffect(() => { if (st === 'out' && ota === 'done') navigate('/login', { replace: true }) }, [st, ota, navigate])
  const ready = st === 'in' && sound && data && ota === 'done'
  useEffect(() => {
    if (!ready) return undefined
    const t = setTimeout(() => {
      navigate(startScreen(), { replace: true })
    }, Math.max(GRACE, MIN_SHOW - (Date.now() - at.current)))
    return () => clearTimeout(t)
  }, [ready]) // eslint-disable-line react-hooks/exhaustive-deps

  const left = loadStatus()
  let message = '화면 준비 중'
  if (ota === 'install') message = '새 버전으로 업데이트하는 중'
  else if (ota === 'net' && st !== 'offline') message = '새 버전을 확인하려고 인터넷 연결을 기다리는 중'
  else if (st === 'check') message = '로그인 상태 확인 중'
  else if (st === 'offline') message = '인터넷 연결을 기다리는 중'
  else if (ota === 'check' && (st === 'out' || data)) message = '새 버전 확인 중'
  else if (st === 'out') message = '로그인 화면으로 가는 중'
  else if (ready) message = '준비 완료'
  else if (!sound) message = '소리 준비 중'
  else if (left.length) message = `${left[0]} 받는 중${left.length > 1 ? ` (남은 ${left.length}개)` : ''}`
  return <Splash message={message} />
}
