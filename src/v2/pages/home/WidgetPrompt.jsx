/* global localStorage */
import { useEffect, useRef, useState } from 'react'
import { Platform } from 'react-native'
import { motion } from 'framer-motion'
import { useOverlay } from '../../overlay'
import { widgetStatus, pinWidget } from '../../lib/widget'
import { feel } from '../../lib/feel'
import { SheetFrame } from '../common/Sheet'
import { todayDone } from '../streak/StreakSheet'
import { Slab, outlined, INK } from './HomeParts'
import { u } from './scale'
import hey from '../../assets/hv/widget/hey_done.webp'
import bg from '../../assets/hv/widget/bg_done.webp'
import flame from '../../assets/hv/streak/flame_check.webp'
import empty from '../../assets/hv/widget/flame_empty.webp'
import gift from '../../assets/hv/streak/gift_today.webp'
import lockPreview from '../../assets/hv/widget/preview_lock.webp'

const KEY = 'hv2_widget_prompt' // { n 권한 횟수, d 마지막으로 권한 날 }
const SUB = 'var(--c-8C7466,#8C7466)'
const IOS = Platform.OS === 'ios'
const OLD_IOS = IOS && parseInt(Platform.Version, 10) < 18 // iOS 18 부터 '+' 가 '편집' 메뉴로 바뀌었다

/** 작은 위젯 모습 그대로 — w 는 폭(기준 158) */
export function WidgetCard({ days, w = 158 }) {
  const k = (n) => u((n * w) / 158)
  return (
    <div className="relative overflow-hidden" style={{ width: k(158), height: k(158), borderRadius: k(25), background: '#E8B665' }}>
      <div className="absolute overflow-hidden" style={{ left: 0, top: 0, width: k(158), height: k(151), borderRadius: k(25), background: '#FCE4A2' }}>
        <img src={bg} alt="" draggable={false} className="absolute" style={{ right: 0, bottom: 0, width: k(262), height: k(175) }} />
        <img src={hey} alt="" draggable={false} className="absolute" style={{ right: k(6), bottom: 0, width: k(87), height: k(111) }} />
        <div className="absolute flex items-center" style={{ left: k(11), top: k(8), gap: k(5) }}>
          <img src={flame} alt="" draggable={false} style={{ width: k(24), height: k(28) }} />
          <span style={{ fontSize: k(27), lineHeight: 1.1, ...outlined('#EE8A3C', (5.4 * w) / 158) }}>{days}일</span>
        </div>
        <div className="absolute" style={{ left: 0, top: 0, width: k(158), height: k(151), borderRadius: k(25), border: `${k(2)} solid #E8B665` }} />
      </div>
    </div>
  )
}

/** 중간 위젯 모습 그대로 — w 는 폭(기준 338). 오늘까지 학습한 7일 칸 */
export function WideCard({ days, w = 338 }) {
  const k = (n) => u((n * w) / 338)
  const today = (Math.max(1, days) - 1) % 7
  const dow = new Date().getDay()
  return (
    <div className="relative overflow-hidden" style={{ width: k(338), height: k(158), borderRadius: k(25), background: '#E8B665' }}>
      <div className="absolute overflow-hidden" style={{ left: 0, top: 0, width: k(338), height: k(151), borderRadius: k(25), background: '#FCE4A2' }}>
        <img src={bg} alt="" draggable={false} className="absolute" style={{ left: 0, top: k(-58), width: k(338), height: k(225.3) }} />
        <img src={hey} alt="" draggable={false} className="absolute" style={{ right: k(9), bottom: 0, width: k(100.6), height: k(128) }} />
        <span className="absolute" style={{ left: k(16), top: k(19), fontSize: k(38), lineHeight: 1.1, ...outlined('#EE8A3C', (7.6 * w) / 338) }}>{days}일</span>
        <div className="absolute flex" style={{ left: k(13), top: k(74), padding: `${k(5)} ${k(6)} ${k(6)}`, gap: k(1), borderRadius: k(14), background: 'rgba(255,253,248,.9)' }}>
          {Array.from({ length: 7 }, (_, i) => (
            <div key={i} className="flex flex-col items-center" style={{ width: k(24), gap: k(3) }}>
              <div className="flex items-center justify-center" style={{ width: k(17), height: k(17), borderRadius: k(9), background: i === today ? '#F5832F' : 'transparent' }}>
                <span style={{ fontSize: k(12), lineHeight: 1.2, color: i === today ? '#FFFFFF' : '#8C7466' }}>{'일월화수목금토'[(dow + i - today + 7) % 7]}</span>
              </div>
              <div className="flex items-center justify-center" style={{ height: k(25) }}>
                <img src={i <= today ? flame : i === 6 ? gift : empty} alt="" draggable={false} style={{ width: k(21), height: k(i <= today ? 24.6 : i === 6 ? 21.4 : 25) }} />
              </div>
            </div>
          ))}
        </div>
        <div className="absolute" style={{ left: 0, top: 0, width: k(338), height: k(151), borderRadius: k(25), border: `${k(2)} solid #E8B665` }} />
      </div>
    </div>
  )
}

/** 고른 크기의 위젯 — h 는 높이 */
const Preview = ({ size, days, h }) => (size === 'medium' ? <WideCard days={days} w={(h * 338) / 158} /> : <WidgetCard days={days} w={h} />)

const HOME_STEPS = IOS
  ? ['홈 화면의 빈 곳을 길게 눌러요', OLD_IOS ? "왼쪽 위 '+'를 눌러요" : "'편집'에서 '위젯 추가'를 눌러요", "'헤이보카'를 골라요"]
  : ['홈 화면의 빈 곳을 길게 눌러요', "'위젯'을 눌러요", "'헤이보카'를 끌어다 놓아요"]
const LOCK_STEPS = ['잠금 화면을 길게 눌러요', "'사용자화'를 눌러요", "'위젯 추가'에서 '헤이보카'를 골라요"]

const Tap = ({ left, top }) => (
  <motion.div className="absolute rounded-full" style={{ left, top, width: u(38), height: u(38), background: 'rgba(253,159,118,.85)' }}
    animate={{ scale: [1, 0.68, 1] }} transition={{ duration: 1.1, repeat: Infinity }} />
)
const Pill = ({ children, style }) => (
  <div className="hv-body absolute flex items-center justify-center" style={{ height: u(26), padding: `0 ${u(11)}`, borderRadius: u(13), background: '#FFFFFF', fontSize: u(12.5), fontWeight: 700, color: '#5B3A30', ...style }}>{children}</div>
)

/** 작은 전화기 안에서 순서를 되풀이해 보여 준다 */
function Demo({ step, lock, days, size }) {
  const W = 206; const H = 236
  return (
    <div className="relative overflow-hidden" style={{ width: u(W), height: u(H), borderRadius: u(32), border: `${u(6)} solid #B98D6B`, background: lock ? '#7C7BA3' : '#E3F4EC' }}>
      {lock ? (
        <>
          <span className="absolute text-center" style={{ left: 0, top: u(38), width: u(W - 12), fontSize: u(48), lineHeight: 1.1, color: '#FFFFFF' }}>9:41</span>
          {step === 0 && <Tap left={u(78)} top={u(142)} />}
          {step === 1 && <><Pill style={{ left: u(56), bottom: u(18) }}>사용자화</Pill><Tap left={u(112)} top={u(190)} /></>}
          {step === 2 && (
            <motion.img key="lock" src={lockPreview} alt="" draggable={false} className="absolute" style={{ left: u(7), top: u(104), width: u(180), height: u(60) }}
              initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', damping: 11, stiffness: 260 }} />
          )}
        </>
      ) : step < 2 ? (
        <>
          <div className="absolute flex flex-wrap" style={{ left: u(17), top: u(46), width: u(166), gap: u(10) }}>
            {Array.from({ length: 12 }, (_, i) => (
              <motion.div key={i} style={{ width: u(33), height: u(33), borderRadius: u(9), background: '#FFFFFF' }}
                animate={{ rotate: step === 1 ? [-3, 3, -3] : 0 }} transition={{ duration: 0.34, repeat: step === 1 ? Infinity : 0 }} />
            ))}
          </div>
          {step === 1 && <Pill style={IOS ? { left: u(12), top: u(10) } : { left: u(70), bottom: u(20) }}>{OLD_IOS ? '+' : IOS ? '편집' : '위젯'}</Pill>}
          {step === 0 ? <Tap left={u(78)} top={u(180)} /> : <Tap left={IOS ? u(44) : u(108)} top={IOS ? u(24) : u(190)} />}
        </>
      ) : (
        <div className="absolute flex justify-center" style={{ left: 0, top: u(38), width: u(W - 12) }}>
          <motion.div key="card" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', damping: 11, stiffness: 260 }}>
            <Preview size={size} days={days} h={size === 'medium' ? 82 : 148} />
          </motion.div>
        </div>
      )}
    </div>
  )
}

function Guide({ lock, days, size }) {
  const steps = lock ? LOCK_STEPS : HOME_STEPS
  const [step, setStep] = useState(0)
  useEffect(() => { const t = setInterval(() => setStep((s) => (s + 1) % 3), 2200); return () => clearInterval(t) }, [])
  return (
    <div className="flex flex-col items-center text-center" style={{ paddingTop: u(14) }}>
      <h2 style={{ fontSize: u(21), lineHeight: 1.3, color: INK }}>{steps[step]}</h2>
      <div className="flex" style={{ gap: u(6), marginTop: u(8), marginBottom: u(12) }}>
        {steps.map((t, i) => <div key={t} className="rounded-full" style={{ width: u(i === step ? 20 : 7), height: u(7), background: i === step ? 'var(--c-F29A4A,#F29A4A)' : 'var(--c-E2D4BE,#E2D4BE)' }} />)}
      </div>
      <Demo step={step} lock={lock} days={days} size={size} />
    </div>
  )
}

const Main = ({ children, onPress }) => (
  <Slab label={children} face="var(--c-FD9F76,#FD9F76)" edge="var(--c-D17552,#D17552)" base="var(--c-E98660,#E98660)" depth={5} radius={18} onPress={onPress} style={{ width: '100%', height: u(56) }}>
    <span className="flex h-full items-center justify-center" style={{ fontSize: u(21), ...outlined('var(--c-C9663F,#C9663F)', 4) }}>{children}</span>
  </Slab>
)

/**
 * 위젯 추가 과정 한 장. start: ask(홈에서 권유) · pin(설정에서 고름) · guide(홈 화면 방법) · lock(잠금 화면 방법)
 * '데려오기'를 누르면 Android 는 시스템 추가 창을 띄우고, iPhone 은 앱이 대신 놓을 수 없어 방법을 되풀이해 보여 준다.
 * 시트가 떠 있는 동안 위젯이 놓이면(다녀와도) 알아채고 '이제 매일 만나요!'로 바뀐다.
 */
export function WidgetFlow({ close, start = 'ask', days = 1, size = 'small' }) {
  const [view, setView] = useState(start)
  const [canLock, setCanLock] = useState(false)
  const base = useRef(null)
  const pinning = useRef(false)

  useEffect(() => {
    let alive = true
    const check = async () => {
      const s = await widgetStatus()
      if (!alive || !s) return
      setCanLock(!!s.lockable && !s.lock)
      if (!base.current) { base.current = s; return }
      if (s.home > base.current.home || s.lock > base.current.lock) { base.current = s; feel.celebrate(); setView('added') }
    }
    check()
    const t = setInterval(check, 1000)
    return () => { alive = false; clearInterval(t) }
  }, [])

  const bring = async () => {
    if (pinning.current) return
    pinning.current = true
    const ok = await pinWidget(size)
    pinning.current = false
    if (!ok) setView('guide')
  }

  const v = {
    ask: { title: '헤이를 홈 화면에\n데려올까요?', main: ['데려오기', bring], sub: ['나중에', () => setView('no')] },
    pin: { title: '헤이를 홈 화면에\n데려올까요?', main: ['데려오기', bring], sub: ['나중에', close] },
    guide: { main: ['알겠어요', close] },
    lock: { main: ['알겠어요', close] },
    added: { title: '이제 매일 만나요!', main: ['좋아요', close], sub: canLock ? ['잠금 화면에도 데려오기', () => setView('lock')] : null },
    no: { title: '설정에서 언제든\n데려올 수 있어요', main: ['확인', close] },
  }[view]

  return (
    <SheetFrame maxHeight="90dvh" footer={(
      <div className="flex flex-col items-center" style={{ gap: u(6) }}>
        <Main onPress={v.main[1]}>{v.main[0]}</Main>
        {v.sub && <button type="button" onClick={v.sub[1]} className="hv-body" style={{ padding: `${u(8)} ${u(16)}`, fontSize: u(14), color: SUB, fontWeight: 600 }}>{v.sub[0]}</button>}
      </div>
    )}>
      {view === 'guide' || view === 'lock' ? <Guide key={view} lock={view === 'lock'} days={days} size={size} /> : (
        <div className="flex flex-col items-center text-center" style={{ paddingTop: u(14), paddingBottom: u(10) }}>
          <h2 className="whitespace-pre-line" style={{ fontSize: u(23), lineHeight: 1.3, color: INK }}>{v.title}</h2>
          <motion.div key={view} style={{ marginTop: u(16) }} initial={{ scale: view === 'added' ? 0.4 : 1, opacity: view === 'added' ? 0 : 1 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', damping: 11, stiffness: 240 }}>
            <Preview size={size} days={days} h={size === 'medium' ? 142 : view === 'no' ? 140 : 196} />
          </motion.div>
        </div>
      )}
    </SheetFrame>
  )
}

/** 권해도 되는 때인가 — 처음 한 번, 거절했으면 7일을 채운 날 딱 한 번 더. 그 뒤로는 설정에서만 */
export function shouldInvite(seen, farm) {
  const day = farm?.days?.[farm?.today_idx]?.date
  if (!day || !todayDone(farm)) return false
  if (!seen?.n) return true
  return seen.n === 1 && seen.d !== day && farm.stage >= 7
}

/** 홈 — 오늘 학습으로 불꽃이 켜진 뒤 위젯을 권한다. 다른 안내(hold)가 있거나 이미 놓았으면 하지 않는다 */
export function useWidgetPrompt(streak, hold) {
  const ov = useOverlay()
  const farm = streak?.farm
  const lit = todayDone(farm)
  useEffect(() => {
    if (hold || !lit) return undefined
    let seen = null
    try {
      if (!localStorage.getItem('hv2_notif_prompted')) return undefined // 알림 권유가 먼저 — 한 번에 둘을 묻지 않는다
      seen = JSON.parse(localStorage.getItem(KEY) || 'null')
    } catch { /* 처음으로 본다 */ }
    if (!shouldInvite(seen, farm)) return undefined
    let alive = true; let t = null
    const show = async () => {
      if (!alive) return
      if (ov.depth() > 0) { t = setTimeout(show, 600); return }
      const s = await widgetStatus()
      if (!alive || !s || s.home > 0 || ov.depth() > 0) return
      try { localStorage.setItem(KEY, JSON.stringify({ n: (seen?.n || 0) + 1, d: farm.days[farm.today_idx].date })) } catch { /* noop */ }
      ov.openSheet(({ close }) => <WidgetFlow close={close} days={streak.days || 1} />, { title: '위젯', bare: true })
    }
    t = setTimeout(show, 2600) // 불꽃이 켜지는 연출이 끝난 뒤
    return () => { alive = false; if (t) clearTimeout(t) }
  }, [hold, lit]) // eslint-disable-line react-hooks/exhaustive-deps
}
