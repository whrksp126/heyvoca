/* global localStorage */
import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useOverlay } from '../../overlay'
import { useBookOptions } from '../../api/study'
import LearnScreen from '../learn/LearnScreen'
import { feel } from '../../lib/feel'
import { SheetFrame, Choice } from '../common/Sheet'
import { INK, Slab, outlined } from '../home/HomeParts'
import { u } from '../home/scale'

const SUB = 'var(--c-8C7466,#8C7466)'
const KEY = 'hv2:bookStudy' // 지난번 고른 값 — 다음에 바로 시작할 수 있게
const SCOPES = [['all', '전체'], ['learned', '배운 단어'], ['new', '새 단어'], ['weak', '취약 단어']]
const PRESETS = [10, 20]
const MAX = 100
const TYPES = [['mc', '뜻 고르기'], ['spell', '철자 쓰기'], ['match', '카드 맞추기']]
const DEFAULT = { scope: 'all', count: 10, custom: false, types: ['mc', 'spell', 'match'] }

function loadPref() {
  try {
    const p = { ...DEFAULT, ...JSON.parse(localStorage.getItem(KEY) || '{}') }
    const types = TYPES.map(([k]) => k).filter((k) => p.types?.includes(k))
    const count = Number.isInteger(p.count) && p.count >= 1 && p.count <= MAX ? p.count : 10
    return { custom: !!p.custom || !PRESETS.includes(count), scope: SCOPES.some(([k]) => k === p.scope) ? p.scope : 'all', count, types: types.length ? types : DEFAULT.types }
  } catch { return DEFAULT }
}

const Head = ({ children, note }) => (
  <div className="flex items-center justify-between" style={{ marginTop: u(16), marginBottom: u(9) }}>
    <span style={{ fontSize: u(16) }}>{children}</span>
    {note && <span className="hv-body" style={{ fontSize: u(12.5), color: SUB }}>{note}</span>}
  </div>
)

const Cell = ({ on, onPress, disabled, label, sub }) => (
  <Choice selected={on} onPress={onPress} disabled={disabled} style={{ height: u(sub != null ? 56 : 46), flexDirection: 'column', justifyContent: 'center' }}>
    <span className="whitespace-nowrap" style={{ fontSize: u(15), color: INK }}>{label}</span>
    {sub != null && <span className="hv-body whitespace-nowrap" style={{ marginTop: u(2), fontSize: u(12), color: SUB }}>{sub}</span>}
  </Choice>
)

/** − · + — 누르면 1씩, 꾹 누르고 있으면 점점 빠르게 */
function HoldBtn({ label, plus, off, onStep }) {
  const [down, setDown] = useState(false)
  const timer = useRef(null)
  const step = useRef(onStep)
  step.current = onStep
  const stop = () => { clearTimeout(timer.current); timer.current = null; setDown(false) }
  useEffect(() => () => clearTimeout(timer.current), [])
  // onStep 이 더 갈 곳이 없으면 false — 거기서 멈춘다
  const start = () => {
    clearTimeout(timer.current)
    setDown(true)
    if (step.current() === false) return
    let gap = 160
    let felt = Date.now()
    const again = () => {
      // 아주 빨라지면 소리·진동은 60ms 에 한 번만 — 매번 내면 웅웅거리는 한 덩어리로 들린다
      const loud = Date.now() - felt >= 60
      if (loud) felt = Date.now()
      if (step.current(!loud) === false) return
      gap = Math.max(36, gap * 0.88)
      timer.current = setTimeout(again, gap)
    }
    timer.current = setTimeout(again, 380)
  }
  return (
    <button type="button" aria-label={label} onPressIn={start} onPressOut={stop} className="flex shrink-0 select-none items-center justify-center rounded-full"
      style={{ width: u(34), height: u(34), background: 'var(--c-F3E6D2,#F3E6D2)', border: `${u(1.5)} solid var(--c-E2CFB2,#E2CFB2)`, opacity: off ? 0.4 : 1, transform: down ? 'scale(.92)' : 'none' }}>
      <svg viewBox="0 0 12 12" aria-hidden style={{ width: u(13), height: u(13) }}><path d={plus ? 'M6 1.5 V10.5 M1.5 6 H10.5' : 'M1.5 6 H10.5'} stroke="var(--c-7A5240,#7A5240)" strokeWidth="2.2" strokeLinecap="round" /></svg>
    </button>
  )
}

/** 이 단어장 학습하기 — 어떤 단어 · 단어 수 · 문제 유형. 고른 값은 다음에도 그대로 */
export function BookStudySheet({ book, close }) {
  const ov = useOverlay()
  const [pref, setPref] = useState(loadPref)
  const { data: opt, error: err } = useBookOptions(book.id) // { max, counts }

  const c = opt?.counts
  // 지난번에 고른 범위에 단어가 없으면 전체로
  const scope = c && !c[pref.scope] ? 'all' : pref.scope
  const have = c ? c[scope] : 0
  const n = Math.min(pref.count, have)
  const top = Math.min(MAX, have)
  // 직접 맞춘 수는 10·20 을 지나가도 직접 맞춘 것으로 둔다
  const custom = pref.custom
  const [bump, setBump] = useState(0)
  // 꾹 누르는 동안 빠르게 불리므로 지금 값은 ref 로
  const nRef = useRef(n)
  nRef.current = n
  const step = (d, quiet) => {
    const next = Math.max(1, Math.min(top, nRef.current + d))
    if (!top || next === nRef.current) { if (top) set({ custom: true }); feel.denied(); return false }
    const end = next === top || next === 1
    nRef.current = next
    feel.dial(d > 0, { ten: next % 10 === 0, end, quiet })
    set({ count: next, custom: true })
    setBump((b) => b + 1)
    return !end
  }
  const set = (patch) => setPref((p) => ({ ...p, ...patch }))
  // 빠르게 연달아 눌러도 앞의 선택이 되돌아가지 않게 ref 로 들고 있는다
  const typesRef = useRef(pref.types)
  const toggle = (k) => {
    const next = TYPES.map(([t]) => t).filter((t) => (t === k ? !typesRef.current.includes(t) : typesRef.current.includes(t)))
    if (!next.length) { ov.toast('문제 유형은 하나 이상 골라 주세요'); return }
    typesRef.current = next
    set({ types: next })
  }
  const start = () => {
    try { localStorage.setItem(KEY, JSON.stringify({ ...pref, scope })) } catch { /* noop */ }
    const study = { id: book.id, scope, count: pref.count, types: pref.types }
    // 단어장 위에 학습 화면을 얹는다 — 끝내거나 그만두면 바로 그 단어장이 보인다
    close()
    ov.openFullSheet(({ close: c }) => <LearnScreen book={study} close={c} />, { title: '단어장 학습', bare: true })
  }
  const on = n > 0

  return (
    <SheetFrame title="이 단어장 학습하기" close={close} footer={(
      <Slab label="학습 시작" face={on ? 'var(--c-FD9F76,#FD9F76)' : 'var(--c-EAE1D5,#EAE1D5)'} edge={on ? 'var(--c-D17552,#D17552)' : 'var(--c-D3C5B3,#D3C5B3)'} base={on ? 'var(--c-E98660,#E98660)' : 'var(--c-DDD0BF,#DDD0BF)'} depth={on ? 5 : 3} radius={18} onPress={on ? start : undefined} style={{ width: '100%', height: u(56) }}>
        <span key={on ? 'on' : 'off'} className="flex h-full items-center justify-center" style={{ fontSize: u(21), ...(on ? outlined('var(--c-C9663F,#C9663F)', 4.5) : { color: 'var(--c-B3A497,#B3A497)' }) }}>
          {on ? `${n}단어 학습 시작` : err ? '불러오지 못했어요' : c ? '학습할 단어가 없어요' : '불러오는 중…'}
        </span>
      </Slab>
    )}>
      <p className="hv-body truncate text-center" style={{ fontSize: u(13.5), color: SUB }}>{book.title}</p>

      <Head>어떤 단어</Head>
      <div className="grid grid-cols-4" style={{ gap: u(8) }}>
        {SCOPES.map(([k, label]) => <Cell key={k} on={scope === k} disabled={!!c && !c[k]} onPress={() => set({ scope: k })} label={label} sub={c ? `${c[k]}개` : '–'} />)}
      </div>

      <Head>단어 수</Head>
      <div className="flex" style={{ gap: u(8) }}>
        {PRESETS.map((k) => <div key={k} className="flex flex-col" style={{ width: u(76) }}><Cell on={!custom && pref.count === k} onPress={() => set({ count: k, custom: false })} label={`${k}개`} /></div>)}
        <div className="flex flex-1 items-center justify-between" style={{ height: u(46), padding: `0 ${u(6)}`, borderRadius: u(14), background: custom ? 'var(--c-FFF4E2,#FFF4E2)' : 'var(--c-FFFDF8,#FFFDF8)', border: `${u(2)} solid ${custom ? 'var(--c-F29A4A,#F29A4A)' : 'var(--c-E6D8C2,#E6D8C2)'}` }}>
          <HoldBtn label="단어 수 줄이기" off={n <= 1} onStep={(quiet) => step(-1, quiet)} />
          <motion.span key={bump} initial={bump ? { scale: n % 10 === 0 ? 1.28 : 1.12 } : false} animate={{ scale: 1 }} transition={{ duration: 0.14, ease: 'easeOut' }}>
            <span className="tabular-nums" style={{ fontSize: u(18), color: INK }}>{n}개</span>
          </motion.span>
          <HoldBtn label="단어 수 늘리기" plus off={n >= top} onStep={(quiet) => step(1, quiet)} />
        </div>
      </div>

      <Head note="여러 개 고를 수 있어요">문제 유형</Head>
      <div className="grid grid-cols-3" style={{ gap: u(8) }}>
        {TYPES.map(([k, label]) => <Cell key={k} on={pref.types.includes(k)} onPress={() => toggle(k)} label={label} />)}
      </div>
    </SheetFrame>
  )
}

export const openBookStudy = (ov, book) => ov.openSheet(({ close }) => <BookStudySheet book={book} close={close} />, { title: '이 단어장 학습하기', bare: true })
