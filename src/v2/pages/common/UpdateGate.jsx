// 스토어 업데이트 안내 — 앱을 켤 때와 다시 앞으로 올 때 /version/get_version 을 확인한다(실패하면 조용히 넘어간다).
// 최소 버전보다 낮으면 닫을 수 없는 전체 화면, 스토어에 새 버전이 있을 뿐이면 하루 한 번 가벼운 알림.
/* global localStorage */
import { useEffect, useRef, useState } from 'react'
import { AppState, BackHandler, Linking, Platform } from 'react-native'
import { APP_VERSION, getAppRequestHeaders } from '../../../utils/appMeta'
import { backendUrl } from '../../../webutils/common'
import { MOCK_ON } from '../../api/mock'
import { updateKind } from '../../lib/appVersion'
import Backdrop from '../home/Backdrop'
import { Slab } from '../home/HomeParts'
import { u } from '../home/scale'
import { showNotice } from './notice'
import hero from '../../assets/hv/entry/login_hero.webp'
import '../../styles/tokens.css'

const SEEN = 'hv2_update_seen' // 가벼운 알림을 마지막으로 본 날
const TIMEOUT_MS = 10000

const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}` }
const openStore = (url) => { if (url) Linking.openURL(url).catch(() => {}) }

async function fetchVersion() {
  const cut = new AbortController()
  const t = setTimeout(() => cut.abort(), TIMEOUT_MS)
  try {
    const r = await fetch(`${backendUrl}/version/get_version`, { headers: getAppRequestHeaders(), signal: cut.signal })
    return r.ok ? (await r.json())?.data || null : null
  } catch {
    return null
  } finally {
    clearTimeout(t)
  }
}

function ForceUpdate({ url }) {
  // 뒤로가기로 뒤 화면이 움직이지 않게 — 앱을 나간다
  useEffect(() => {
    const s = BackHandler.addEventListener('hardwareBackPress', () => { BackHandler.exitApp(); return true })
    return () => s.remove()
  }, [])
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center font-hv hv-root" style={{ background: 'var(--hv-page)' }}>
      <Backdrop />
      <div className="relative flex flex-col items-center" style={{ padding: `0 ${u(32)}` }}>
        <img src={hero} alt="" style={{ width: u(150), height: u(264), objectFit: 'contain' }} />
        <h1 className="break-keep text-center" style={{ marginTop: u(20), fontSize: u(24), lineHeight: 1.35, color: 'var(--c-5B3A30,#5B3A30)' }}>업데이트가 필요해요</h1>
        <p className="hv-body break-keep text-center" style={{ marginTop: u(10), fontSize: u(15), lineHeight: 1.55, color: 'var(--c-8C7466,#8C7466)', whiteSpace: 'pre-line' }}>{'더 나은 단어 학습을 위해 헤이보카가 새로 단장했어요.\n업데이트해야 계속 사용할 수 있어요.'}</p>
        <Slab label="업데이트" face="var(--c-FD9F76,#FD9F76)" edge="var(--c-D17552,#D17552)" base="var(--c-E98660,#E98660)" depth={5} radius={16}
          onPress={() => openStore(url)} style={{ marginTop: u(28), width: u(280), height: u(56) }}>
          <span className="flex h-full items-center justify-center" style={{ fontSize: u(19), color: '#fff', textShadow: `0 ${u(1.5)} 0 var(--c-C9663F,#C9663F)` }}>업데이트</span>
        </Slab>
      </div>
    </div>
  )
}

export default function UpdateGate() {
  const [forced, setForced] = useState(null) // { url }
  const asking = useRef(false)

  useEffect(() => {
    if (MOCK_ON) return undefined // 더미 확인용 빌드는 안내를 띄우지 않는다
    let alive = true
    let busy = false
    const check = async () => {
      if (busy) return
      busy = true
      const data = await fetchVersion()
      busy = false
      if (!alive || !data) return
      const kind = updateKind(APP_VERSION, data, Platform.OS)
      const url = data.store_url?.[Platform.OS]
      setForced(kind === 'force' ? { url } : null)
      // 학습 중에는 끼어들지 않는다 — 다음에 돌아올 때 알린다
      if (kind !== 'optional' || asking.current || window.location.pathname === '/v2/study') return
      if (localStorage.getItem(SEEN) === today()) return
      asking.current = true
      const ok = await showNotice({ title: '새 버전이 나왔어요', body: '업데이트하고 더 편하게 단어를 익혀 보세요.', ok: '업데이트', cancel: '나중에' })
      asking.current = false
      localStorage.setItem(SEEN, today()) // 답한 뒤에 적는다 — 보기 전에 화면이 다시 열리면 다시 알린다
      if (ok) openStore(url)
    }
    check()
    const sub = AppState.addEventListener('change', (next) => { if (next === 'active') check() })
    return () => { alive = false; sub.remove() }
  }, [])

  return forced ? <ForceUpdate url={forced.url} /> : null
}
