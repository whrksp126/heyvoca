import { useEffect } from 'react'
import { AppState } from 'react-native'
import { useOverlay } from '../../overlay'
import { getSupport } from '../../api/support'
import { MOCK_ON } from '../../api/mock'
import { SheetFrame } from '../common/Sheet'
import { INK, Slab, outlined } from '../home/HomeParts'
import { u } from '../home/scale'
import { isReplySeen, markReplySeen } from './SupportPage'
import mailbox from '../../assets/hv/deco/mailbox.webp'

/** 답변이 왔다는 것과 보는 곳만 짧게 알린다 — 답변 글은 내 문의에서 읽는다 */
function ReplyNotice({ close }) {
  return (
    <SheetFrame close={close} footer={(
      <Slab label="확인" face="var(--c-FD9F76,#FD9F76)" edge="var(--c-D17552,#D17552)" base="var(--c-E98660,#E98660)" depth={5} radius={18} onPress={close} style={{ width: '100%', height: u(54) }}>
        <span className="flex h-full items-center justify-center" style={{ fontSize: u(20), ...outlined('var(--c-C9663F,#C9663F)', 4.5) }}>확인</span>
      </Slab>
    )}>
      <div className="flex flex-col items-center text-center" style={{ paddingTop: u(18), paddingBottom: u(10) }}>
        <img src={mailbox} alt="" draggable={false} className="object-contain" style={{ width: u(76), height: u(92) }} />
        <h2 className="break-keep" style={{ marginTop: u(14), fontSize: u(22), lineHeight: 1.3, color: INK }}>문의하신 내용에 답변이 왔어요</h2>
        <p className="hv-body break-keep" style={{ marginTop: u(8), fontSize: u(15), lineHeight: 1.5, color: 'var(--c-8C7466,#8C7466)' }}>설정 → 고객지원 → 내 문의에서 볼 수 있어요</p>
      </div>
    </SheetFrame>
  )
}

/**
 * 홈 — 아직 안 읽은 문의 답변이 있으면 시트로 알린다(알림을 꺼 둔 사람도 볼 수 있게).
 * 답변 알림을 눌러 들어온 경우도 앱이 앞으로 나올 때 같은 길로 뜬다. 다른 안내(hold)가 있으면 끝난 뒤에.
 */
export function useSupportReply(hold) {
  const ov = useOverlay()
  useEffect(() => {
    if (hold || MOCK_ON) return undefined
    let alive = true
    let t = null
    let busy = false
    const check = async () => {
      if (busy) return
      busy = true
      let q = null
      try { q = ((await getSupport())?.inquiries || []).find((x) => x.reply && !isReplySeen(x)) } catch { /* 다음에 다시 */ }
      if (!alive || !q) { busy = false; return }
      const show = () => {
        if (!alive) return
        if (ov.depth() > 0) { t = setTimeout(show, 600); return }
        busy = false
        if (isReplySeen(q)) return // 기다리는 사이 내 문의에서 직접 읽었다
        markReplySeen(q)
        ov.openSheet(({ close }) => <ReplyNotice close={close} />, { title: '문의 답변', bare: true })
      }
      t = setTimeout(show, 900)
    }
    check()
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') check() })
    return () => { alive = false; clearTimeout(t); sub.remove() }
  }, [hold]) // eslint-disable-line react-hooks/exhaustive-deps
}
