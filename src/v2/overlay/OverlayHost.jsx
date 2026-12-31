import { AnimatePresence, motion } from 'framer-motion'
import { modalPop } from '../lib/feel/motion'
import { OverlayDepth } from '../lib/back'
import { useContext } from 'react'
import { PresenceCtx } from '../../dom/presence'

// 퇴장 — 들어온 길을 거꾸로 되짚어 나간다. 나가는 동안은 누를 수 없다.
const useLeaving = () => useContext(PresenceCtx)?.present === false
const OUT = { duration: 0.22, ease: [0.4, 0, 1, 1] }

const render = (content, close) => (typeof content === 'function' ? content({ close }) : content)

/** 어두운 바탕 — 누르면 닫힌다. 위에 다른 시트가 덮이면 투명해진다 */
const Dim = ({ covered, color, onClose }) => (
  <motion.div className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: OUT }} transition={{ duration: 0.18 }}>
    <div className="absolute inset-0" style={{ background: covered ? 'rgba(60,40,25,0)' : color, transition: 'background-color 200ms' }} onPointerDown={onClose} />
  </motion.div>
)

function Modal({ item, onClose, covered = false }) {
  const { title } = item.options
  const leaving = useLeaving()
  return (
    <div className="absolute inset-0 flex items-center justify-center px-[9%]" pe={covered || leaving ? 'none' : 'box-none'} style={{ pointerEvents: 'none' }}>
      <Dim covered={covered} color="rgba(60,40,25,.45)" onClose={() => { if (item.options.dismissible !== false) onClose() }} />
      <motion.div {...modalPop} exit={{ scale: 0.75, opacity: 0, transition: { duration: 0.15, ease: 'easeIn' } }} style={{ visibility: covered ? 'hidden' : undefined }}
        className="relative w-full max-w-[320px] rounded-[20px] border-2 border-hv-line bg-hv-sheet px-5 pb-5 pt-4 shadow-[0_5px_0_#F0C9DD]">
        {title && <h2 className="mb-3 px-9 text-center font-hv text-[22px] leading-tight text-hv-ink">{title}</h2>}
        <div className="text-[15px] leading-[1.45] text-hv-ink">{render(item.content, onClose)}</div>
      </motion.div>
    </div>
  )
}

// 바텀시트 — 딤 + 아래에서 올라오기만 하고, 판·머리글은 내용(SheetFrame)이 직접 그린다.
function Sheet({ item, onClose, covered = false }) {
  const leaving = useLeaving()
  return (
    <div className="absolute inset-0 flex items-end justify-center" pe={covered || leaving ? 'none' : 'box-none'} style={{ pointerEvents: 'none' }}>
      <Dim covered={covered} color="rgba(60,40,25,.45)" onClose={() => { if (item.options.dismissible !== false) onClose() }} />
      <motion.div className="w-full" initial={{ y: '100%' }} animate={{ y: covered ? '105%' : 0 }} exit={{ y: '105%', transition: OUT }} transition={{ type: 'spring', damping: 30, stiffness: 380 }}>
        {render(item.content, onClose)}
      </motion.div>
    </div>
  )
}

// 풀시트 — 기본은 오른쪽에서 밀려 들어오고, from='bottom' 이면 아래에서 올라온다. 화면 전체를 내용에 맡긴다.
function Full({ item, onClose }) {
  const leaving = useLeaving()
  const away = item.options.from === 'bottom' ? { y: '100%' } : { x: '100%' }
  return (
    <motion.div pe={leaving ? 'none' : undefined} initial={item.options.instant ? false : away} animate={{ x: 0, y: 0 }} exit={{ ...away, transition: { duration: 0.24, ease: [0.4, 0, 0.7, 0.2] } }} transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }} className="absolute inset-0 overflow-hidden hv-root" style={{ background: 'var(--hv-page)' }}>
      {render(item.content, onClose)}
    </motion.div>
  )
}

const LAYER = { modal: Modal, sheet: Sheet, full: Full }

/** 스택을 그리는 곳 — 아래 항목부터 순서대로 쌓이므로 모달 위 모달은 딤이 한 겹 더 깔린다. */
export default function OverlayHost({ stack, toasts, onClose }) {
  return (
    <>
      {/* 늘 붙어 있어야 마지막 한 장도 퇴장 움직임을 보여 준다 */}
        <div className="absolute inset-0 z-[80]" pe="box-none" style={{ pointerEvents: 'none' }}>
          <AnimatePresence>
          {stack.map((item, i) => {
            const Layer = LAYER[item.kind]
            // 시트·모달 위에 다른 시트·모달이 올라오면 아래 것은 잠시 내려 숨긴다(두 장이 겹쳐 보이지 않게) — 위 것을 닫으면 다시 올라온다
            const next = stack[i + 1]
            const covered = item.kind !== 'full' && !!next && next.kind !== 'full'
            return <OverlayDepth.Provider key={item.id} value={i + 1}><Layer item={item} covered={covered} onClose={() => onClose(item.id)} /></OverlayDepth.Provider>
          })}
          </AnimatePresence>
        </div>
      {/* 토스트 — 앱 전체에서 이 한 가지 모양만 쓴다(코코아색 판, 크림 글자). 자리는 방금 누른 곳 바로 위. */}
      <AnimatePresence>
        {toasts.map((t, i) => (
          <motion.div key={t.id} exit={{ opacity: 0, transition: { duration: 0.18 } }} className="pointer-events-none absolute inset-x-0 z-[95] flex justify-center px-6"
            style={{ top: t.top - (toasts.length - 1 - i) * 52, transform: 'translateY(-100%)' }}>
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.92 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.18 } }}
              transition={{ type: 'spring', damping: 22, stiffness: 420 }}
              className="max-w-[88vw] break-keep rounded-[14px] px-5 py-[11px] text-center font-hv text-[16px] leading-snug text-[var(--c-FFF8EE,#FFF8EE)]"
              style={{ background: 'rgba(78, 52, 40, 0.94)', boxShadow: '0 4px 14px rgba(60, 35, 20, 0.25)' }}>
              {t.message}
            </motion.div>
          </motion.div>
        ))}
      </AnimatePresence>
    </>
  )
}
