import { useEffect, useRef, useState } from 'react'
import { mount } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { rectOf } from '../../../dom/measure'
import { INK, Sparkle, outlined } from '../home/HomeParts'
import { u, padTop } from '../home/scale'
import { feel } from '../../lib/feel'
import allBook from '../../assets/hv/home/book.webp'

/*
 * 단어장 획득 연출 — 결과 화면의 보석 연출과 같은 흐름.
 *   산 단어장이 가운데 톡 나타남 → 왼쪽 위 '내 단어' 칸이 미끄러져 나옴 → 단어장에서 단어들이 날아 들어가며 숫자가 오름
 *   → 마지막으로 단어장까지 쏙 들어감 → 걷힘. 화면을 누르면 바로 끝난다.
 */
const CARD_MAX = 10
const TONE = [['var(--c-FFF6DE,#FFF6DE)', 'var(--c-EBCB86,#EBCB86)'], ['var(--c-E7F6EE,#E7F6EE)', 'var(--c-A9D6BC,#A9D6BC)'], ['var(--c-FDEAEC,#FDEAEC)', 'var(--c-EDB3BA,#EDB3BA)'], ['var(--c-F1ECFB,#F1ECFB)', 'var(--c-C6B6E8,#C6B6E8)']]
const T = { box: 620, fly: 1050, step: 95, dur: 560 }

function BookGet({ img, name, words = [], plus = 0, before = 0, onDone }) {
  const [open, setOpen] = useState(true)
  const [phase, setPhase] = useState('show') // show → box → fly → in → out
  const [shown, setShown] = useState(before)
  const [vec, setVec] = useState({ x: 0, y: 0 })
  const book = useRef(null)
  const box = useRef(null)
  const timers = useRef([])
  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms))
  const k = plus > 0 ? Math.min(plus, CARD_MAX) : 0
  const end = () => { timers.current.forEach(clearTimeout); setOpen(false) }

  useEffect(() => {
    feel.levelup()
    later(() => { setPhase('box'); feel.pop() }, T.box)
    later(async () => {
      const [a, b] = await Promise.all([rectOf(book.current), rectOf(box.current)])
      if (a && b) setVec({ x: b.left + b.width / 2 - (a.left + a.width / 2), y: b.top + b.height / 2 - (a.top + a.height / 2) })
      setPhase('fly')
      for (let i = 0; i < k; i += 1) later(() => { feel.gemFly(); setShown(before + Math.round((plus * (i + 1)) / k)) }, T.dur + i * T.step)
      const inAt = k ? T.dur + (k - 1) * T.step + 180 : 200
      later(() => setPhase('in'), inAt)
      later(() => { feel.reward() }, inAt + 430)
      later(end, inAt + 1500)
    }, T.fly)
    const stack = (window.__hvNotices = window.__hvNotices || [])
    stack.push(end)
    return () => { timers.current.forEach(clearTimeout); const i = stack.indexOf(end); if (i >= 0) stack.splice(i, 1) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const gone = phase === 'in'
  return (
    <AnimatePresence onExitComplete={onDone}>
      {open && (
        <motion.div key="bg" className="absolute inset-0 flex flex-col items-center justify-center overflow-hidden font-hv" onClick={end}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.24 } }} transition={{ duration: 0.2 }} style={{ background: 'rgba(38,26,16,.74)' }}>

          {/* 왼쪽 위 — 내 단어 칸 */}
          <motion.div className="absolute z-[6] flex items-center" initial={{ x: '-140%' }} animate={{ x: phase === 'show' ? '-140%' : 0 }} transition={{ type: 'spring', damping: 20, stiffness: 260 }}
            style={{ left: u(16), top: `${padTop(50)}`, height: u(46), padding: `0 ${u(16)} 0 ${u(8)}`, gap: u(7), borderRadius: u(23), background: 'var(--c-FFFDF8,#FFFDF8)', border: `${u(2)} solid var(--c-EBCB86,#EBCB86)`, boxShadow: `0 ${u(3)} 0 var(--c-F3DDA9,#F3DDA9)` }}>
            <span ref={box} className="flex items-center justify-center" style={{ width: u(30), height: u(30) }}>
              <motion.img key={`${shown}-${gone}`} src={allBook} alt="" style={{ width: u(28) }} initial={{ scale: shown === before && !gone ? 1 : 1.5 }} animate={{ scale: 1 }} transition={{ type: 'spring', damping: 9, stiffness: 420, delay: gone ? 0.42 : 0 }} />
            </span>
            <span className="hv-body" style={{ fontSize: u(13), fontWeight: 700, color: 'var(--c-8C7466,#8C7466)' }}>내 단어</span>
            <span className="tabular-nums" style={{ minWidth: u(30), fontSize: u(21), color: INK }}>{shown.toLocaleString('ko-KR')}</span>
          </motion.div>

          {/* 가운데 — 산 단어장 */}
          <div className="relative flex items-center justify-center" style={{ width: u(300), height: u(230) }}>
            <motion.div aria-hidden className="absolute rounded-full" style={{ width: u(300), height: u(300), left: 0, top: u(-35), background: 'radial-gradient(circle, rgba(255,246,214,.62) 0%, rgba(255,226,150,.26) 38%, rgba(255,220,140,0) 68%)' }}
              initial={{ scale: 0.4, opacity: 0 }} animate={gone ? { scale: 0.6, opacity: 0 } : { scale: 1, opacity: 1 }} transition={{ duration: 0.4 }} />
            {[[36, 28, 24, 0.2], [246, 48, 18, 0.32], [56, 176, 16, 0.4], [236, 168, 22, 0.28]].map(([x, y, s, d], i) => (
              <motion.span key={i} aria-hidden className="absolute" style={{ left: u(x), top: u(y) }} initial={{ scale: 0, opacity: 0 }} animate={gone ? { scale: 0, opacity: 0 } : { scale: 1, opacity: 1 }} transition={{ type: 'spring', damping: 9, stiffness: 260, delay: gone ? 0 : d }}><Sparkle size={u(s)} /></motion.span>
            ))}
            <motion.div initial={{ x: 0, y: 0 }} animate={gone ? { x: vec.x, y: vec.y } : { x: 0, y: 0 }} transition={gone ? { duration: 0.46, ease: [0.5, 0, 0.75, 0.6] } : { duration: 0 }}>
              <motion.div initial={{ scale: 0.2, rotate: -14 }} animate={gone ? { scale: 0.18, rotate: 0, opacity: [1, 1, 0] } : { scale: [0.2, 1.22, 0.95, 1], rotate: [-14, 5, -2, 0] }} transition={{ duration: gone ? 0.46 : 0.5 }}>
                <span ref={book} className="flex items-center justify-center" style={{ width: u(150), height: u(150) }}><img src={img} alt="" draggable={false} className="object-contain" style={{ width: u(140), height: u(140) }} /></span>
              </motion.div>
            </motion.div>
            {/* 단어들 — 단어장에서 튀어나와 '내 단어' 칸으로 */}
            {(phase === 'fly' || gone) && Array.from({ length: k }, (_, i) => {
              const side = ((i % 5) - 2) * 34
              const tone = TONE[i % TONE.length]
              return (
                <motion.div key={i} aria-hidden className="absolute flex items-center justify-center" style={{ left: 0, right: 0, top: u(98), height: u(32) }}
                  initial={{ x: 0, y: 0, scale: 0.3, opacity: 0 }} animate={{ x: [0, side, vec.x], y: [0, -70 - (i % 3) * 16, vec.y], scale: [0.3, 1, 0.35], opacity: [0, 1, 1, 0] }}
                  transition={{ duration: T.dur / 1000, delay: (i * T.step) / 1000, times: [0, 0.4, 1], ease: 'easeInOut', opacity: { duration: T.dur / 1000, delay: (i * T.step) / 1000, times: [0, 0.2, 0.9, 1] } }}>
                  <span className="whitespace-nowrap" style={{ padding: `${u(4)} ${u(11)}`, borderRadius: u(10), background: tone[0], border: `${u(1.8)} solid ${tone[1]}`, fontSize: u(16), color: INK }}>{words[i] || '새 단어'}</span>
                </motion.div>
              )
            })}
          </div>
          <motion.p className="text-center break-keep" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.22 }} style={{ padding: `0 ${u(30)}`, fontSize: u(23), lineHeight: 1.3, ...outlined('var(--c-D98A2B,#D98A2B)', 5) }}>{name}</motion.p>
          <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.34 }} style={{ marginTop: u(8), fontSize: u(17), color: '#FFE9B8' }}>
            {plus > 0 ? `새 단어 ${plus}개를 얻었어요!` : '내 단어장에 들어왔어요!'}
          </motion.p>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** 연출을 띄운다. 끝나면(눌러 건너뛰어도) resolve */
export const playBookGet = (props) => new Promise((resolve) => {
  const off = mount(<BookGet {...props} onDone={() => { resolve(); setTimeout(() => off(), 0) }} />)
})
