/* global localStorage */
import { useEffect } from 'react'
import { AppState } from 'react-native'
import { useOverlay } from '../../overlay'
import { getSupport } from '../../api/support'
import { MOCK_ON } from '../../api/mock'
import { InquirySheet, isReplySeen, markReplySeen } from './SupportPage'

/**
 * 홈 — 아직 안 읽은 문의 답변이 있으면 시트로 바로 보여 준다(알림을 꺼 둔 사람도 볼 수 있게).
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
        ov.openSheet(({ close }) => <InquirySheet q={q} close={close} title="문의하신 내용에 답변이 왔어요" />, { title: '내 문의', bare: true })
      }
      t = setTimeout(show, 900)
    }
    check()
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') check() })
    return () => { alive = false; clearTimeout(t); sub.remove() }
  }, [hold]) // eslint-disable-line react-hooks/exhaustive-deps
}
