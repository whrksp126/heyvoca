import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import usePress from '../../components/usePress'
import { useOverlay } from '../../overlay'
import { useHome, useShop, invalidateQuery } from '../../api'
import { openWeekGift } from '../../api/home'
import { getItems } from '../../api/items'
import { feel } from '../../lib/feel'
import FarmScene from './FarmScene'
import gem from '../../assets/hv/profile/ic_gem.webp'
import Backdrop from '../home/Backdrop'
import { Slab, outlined, INK } from '../home/HomeParts'
import { u, UNIT_STYLE, padTop, padBot } from '../home/scale'
import { RoundBtn, IcBack, BROWN } from '../common/TopBar'
import flameCheck from '../../assets/hv/streak/flame_check.webp'
import flame from '../../assets/hv/streak/flame.webp'
import shield from '../../assets/hv/streak/shield.webp'
import giftPurple from '../../assets/hv/streak/gift_purple.webp'
import giftPink from '../../assets/hv/streak/gift_pink.webp'
import giftToday from '../../assets/hv/streak/gift_today.webp'
import hint from '../../assets/hv/shop/it_hint.webp'
import combo from '../../assets/hv/shop/it_combo.webp'
import BuySheet from '../shop/BuySheet'
import RewardFly from '../common/RewardFly'
import { shareImage } from '@hvdom/shareImage'

const ORANGE = 'var(--c-F5832F,#F5832F)'
const DOW = ['일', '월', '화', '수', '목', '금', '토']
/** 칸의 요일 — 주기는 사람마다 다른 날 시작하므로 날짜에서 읽는다 */
const dow = (day) => { const [y, m, d] = String(day?.date || '').split('-').map(Number); return d ? DOW[new Date(y, m - 1, d).getDay()] : '' }

const Img = ({ src, w, style, className = '' }) => (
  <img src={src} alt="" draggable={false} className={`pointer-events-none select-none object-contain ${className}`} style={{ width: u(w), ...style }} />
)

const IcShare = () => (
  <svg viewBox="0 0 24 24" style={{ width: u(17), height: u(17) }} aria-hidden fill="none" stroke={BROWN} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3 L12 14" /><path d="M7.8 7 L12 3 L16.2 7" /><path d="M8 10.5 H6.5 A1.5 1.5 0 0 0 5 12 V19.5 A1.5 1.5 0 0 0 6.5 21 H17.5 A1.5 1.5 0 0 0 19 19.5 V12 A1.5 1.5 0 0 0 17.5 10.5 H16" />
  </svg>
)
/** 보호권 칩 — [방패] N [+] */
function ShieldChip({ count, onPlus }) {
  const { pressed, handlers } = usePress(onPlus, { minMs: 90 })
  return (
    <div className="flex items-center rounded-full" style={{ height: u(25), padding: `0 ${u(3)} 0 ${u(6)}`, gap: u(8), background: 'var(--c-FFFDF8,#FFFDF8)', boxShadow: `0 ${u(2)} ${u(6)} rgba(120,90,60,.14)` }}>
      <Img src={shield} w={17} />
      <span style={{ fontSize: u(15), color: INK, minWidth: u(10), textAlign: 'center' }}>{count}</span>
      <button type="button" aria-label="보호권 더 받기" {...handlers}
        className="flex items-center justify-center rounded-full transition-transform duration-[80ms]"
        style={{ width: u(19), height: u(19), background: 'var(--c-5E9BD6,#5E9BD6)', boxShadow: `inset 0 ${u(-1.5)} 0 var(--c-4A82BE,#4A82BE)`, transform: pressed ? 'scale(.85)' : 'none' }}>
        <svg viewBox="0 0 12 12" style={{ width: u(10), height: u(10) }} aria-hidden><path d="M6 1.5 V10.5 M1.5 6 H10.5" stroke="var(--c-FFFFFF,#FFFFFF)" strokeWidth="2.4" strokeLinecap="round" /></svg>
      </button>
    </div>
  )
}

/** 선물 보상 종류별 그림(상점 아이템 그림)·이름 */
const REWARD = {
  gem: { img: gem, name: '보석' },
  shield: { img: shield, name: '연속 학습 보호권' },
  hint: { img: hint, name: '힌트 돋보기' },
  combo: { img: combo, name: '콤보 방패' },
}
const rewardOf = (reward) => REWARD[reward?.kind] || REWARD.gem

/** 선물을 열고 { reward, total } 을 돌려준다. 힌트·콤보 보유 수는 응답에 없어 아이템 조회로 맞춘다(실패하면 total 없음). */
export async function openGiftReward(day) {
  const r = await openWeekGift(day)
  const kind = r.reward?.kind
  if (kind === 'hint' || kind === 'combo') {
    const items = await getItems().catch(() => null)
    return { reward: r.reward, total: items?.[kind] }
  }
  return { reward: r.reward, total: kind === 'shield' ? r.shields : r.gems }
}

/** 하루 칸 — 학습(불꽃 체크) / 보호(방패) / 오늘(요일 글자 주황 동그라미) / 빈 날·앞날(흐린 불꽃)
 *  선물 날(3·5·7일째): 앞날·오늘=선물 상자 / 학습했으면 빛나며 통통(누르면 열림) / 열었으면 불꽃 + 받은 것 / 놓쳤으면 흐린 상자 */
function DayCell({ label, day, idx, onOpen }) {
  const { state, today, gift } = day
  const done = state === 'studied' || state === 'protected'
  const ready = gift?.state === 'ready'
  const canOpen = ready && !!onOpen
  const { pressed, handlers } = usePress(canOpen ? () => onOpen(idx) : undefined, { minMs: 80 })
  let body
  if (gift && gift.state !== 'opened') {
    const src = gift.big ? giftToday : idx === 2 ? giftPurple : giftPink
    body = (
      <span className="relative flex items-end justify-center" style={{ width: u(44), height: u(44) }}>
        {ready && <span aria-hidden className="absolute rounded-full" style={{ inset: u(-10), background: 'radial-gradient(circle, rgba(255,232,150,1) 0%, rgba(255,232,150,.6) 45%, rgba(255,236,170,0) 70%)' }} />}
        <motion.img src={src} alt="" draggable={false} className="pointer-events-none relative select-none object-contain"
          style={{ width: u(gift.big ? 44 : 38), ...(gift.state === 'missed' ? { filter: 'grayscale(1)', opacity: 0.4 } : {}) }}
          animate={ready ? { y: [0, -5, 0], rotate: [0, -6, 6, 0] } : {}} transition={{ duration: 1.1, repeat: Infinity, repeatDelay: 0.4 }} />
        {done && !ready && <Img src={flame} w={16} className="absolute" style={{ right: u(-3), bottom: u(-2) }} />}
      </span>
    )
  } else {
    body = (
      <span className="relative flex items-end justify-center" style={{ width: u(44), height: u(44) }}>
        {state === 'protected'
          ? <Img src={shield} w={30} />
          : <Img src={flameCheck} w={34} style={done ? undefined : { filter: 'grayscale(1)', opacity: 0.32 }} />}
        {gift?.state === 'opened' && (
          <span className="absolute flex items-center rounded-full" style={{ bottom: u(-8), height: u(17), padding: `0 ${u(5)} 0 ${u(2)}`, gap: u(1), background: 'var(--c-FFFDF8,#FFFDF8)', border: `${u(1.2)} solid var(--c-E6D5BC,#E6D5BC)`, fontSize: u(11), color: INK }}>
            <Img src={rewardOf(gift.reward).img} w={12} />{gift.reward?.amount}
          </span>
        )}
      </span>
    )
  }
  return (
    <button type="button" aria-label={ready ? `${label}요일 선물 열기` : `${label}요일`} {...handlers} disabled={!canOpen}
      className="flex flex-col items-center transition-transform duration-[80ms]" style={{ gap: u(6), width: u(47), transform: pressed ? 'scale(.9)' : 'none', cursor: canOpen ? 'pointer' : 'default' }}>
      {/* 오늘은 요일 글자에만 표시(주황 동그라미 + 흰 글자) — 불꽃·선물 자리는 그대로 */}
      <span className="flex items-center justify-center rounded-full" style={{ fontSize: u(15), width: u(26), height: u(26), color: today ? '#fff' : 'var(--c-A2826B,#A2826B)', background: today ? ORANGE : 'transparent' }}>{label}</span>
      {body}
    </button>
  )
}

/** 선물 열기 — 상자가 흔들리다 터지고 받은 것이 튀어나온다 */
export const giftImg = (idx) => (idx === 6 ? giftToday : idx === 2 ? giftPurple : giftPink)
export function GiftOpen({ idx, reward, total, onClose }) {
  const [open, setOpen] = useState(false)
  const [take, setTake] = useState(false) // 받기를 누르면 받은 것이 왼쪽 위 칸으로 날아 들어간다
  // 보유 수를 모르면(힌트·콤보 조회 실패) 틀린 총량을 보이지 않게 날아가는 연출 없이 닫는다
  const onTake = () => { if (!open || take) return; if (total == null) onClose(); else setTake(true) }
  useEffect(() => {
    feel.modalOpen()
    const t = setTimeout(() => { setOpen(true); feel.giftOpen() }, 950)
    return () => clearTimeout(t)
  }, [])
  const src = giftImg(idx)
  const { img, name } = rewardOf(reward)
  const isGem = img === gem
  const isShield = reward?.kind === 'shield'
  return (
    <motion.div className="fixed inset-0 z-[60] flex flex-col items-center justify-center" style={{ ...UNIT_STYLE, background: 'rgba(48,32,24,.8)' }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={open ? onTake : undefined}>
      {take && <RewardFly start n={reward.amount} before={Math.max(0, total - reward.amount)} icon={img} label={name} top="42%" onDone={onClose} />}
      <div className="relative flex items-center justify-center" style={{ width: u(220), height: u(220) }}>
        {open && !take && (
          <motion.span aria-hidden className="absolute rounded-full" style={{ inset: 0, background: 'radial-gradient(circle, rgba(255,236,160,.95) 0%, rgba(255,236,160,.35) 45%, rgba(255,236,160,0) 70%)' }}
            initial={{ scale: 0.3 }} animate={{ scale: 1.15, rotate: 30 }} transition={{ duration: 0.5 }} />
        )}
        <AnimatePresence mode="wait">
          {!open ? (
            <motion.img key="box" src={src} alt="" draggable={false} className="pointer-events-none relative select-none" style={{ width: u(120) }}
              initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: [1, 1, 1.08, 1], opacity: 1, rotate: [0, -10, 10, -12, 12, -6, 0] }}
              exit={{ scale: 1.6, opacity: 0, transition: { duration: 0.18 } }} transition={{ duration: 0.9 }} />
          ) : take ? null : (
            <motion.div key="got" className="relative flex flex-col items-center" initial={{ scale: 0.2, y: 30 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.4, opacity: 0, transition: { duration: 0.14 } }} transition={{ type: 'spring', damping: 10, stiffness: 260 }}>
              <Img src={img} w={isGem ? 86 : 92} />
              {!isShield && reward?.amount > 1 && <span className="absolute font-hv" style={{ right: u(-18), bottom: u(-4), fontSize: u(30), ...outlined('var(--c-C9663F,#C9663F)', 5) }}>×{reward.amount}</span>}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <AnimatePresence>
        {open && !take && (
          <motion.div className="flex flex-col items-center" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.14 } }} transition={{ delay: 0.25 }}>
            <p className="font-hv" style={{ fontSize: u(25), ...outlined('var(--c-C9663F,#C9663F)', 5) }}>{`${name} ${reward?.amount}개!`}</p>
            <p className="hv-body" style={{ marginTop: u(6), fontSize: u(14), color: 'var(--c-FFF4E2,#FFF4E2)' }}>{idx === 6 ? '7일을 모두 채웠어요!' : `${idx + 1}일째 연속 학습 선물이에요`}</p>
            <div style={{ marginTop: u(22) }}>
              <Slab label="받기" face="var(--c-FB8F6E,#FB8F6E)" edge="var(--c-D46B4E,#D46B4E)" base="var(--c-E67A5B,#E67A5B)" depth={6} radius={20} onPress={onTake} style={{ width: u(180), height: u(52) }}>
                <span className="flex h-full items-center justify-center" style={{ fontSize: u(21), ...outlined('var(--c-C85F43,#C85F43)', 5) }}>받기</span>
              </Slab>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

/** 이번 7일 칸(시작한 날부터) — 연속 학습 화면과 학습 결과(물 주기)에서 같은 모양으로 쓴다. onOpen 이 없으면 보기만 한다. */
export function WeekRow({ days, onOpen, popToday = false }) {
  return (
    <div className="flex">
      {days.map((d, i) => (
        <motion.div key={i} initial={popToday && d.today ? { scale: 0.3, opacity: 0 } : false} animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 1.45, type: 'spring', damping: 9, stiffness: 300 }}>
          <DayCell idx={i} label={dow(d)} day={d} onOpen={onOpen} />
        </motion.div>
      ))}
    </div>
  )
}

export const todayDone = (farm) => farm?.days?.[farm?.today_idx]?.state === 'studied'

/** 농장 아래 안내 한 줄(할 말이 없으면 빈 글) — 연속 학습 화면과 학습 결과가 같이 쓴다 */
export function farmLine(farm) {
  const stage = farm?.stage ?? 0
  if (!todayDone(farm)) return stage ? '오늘 학습을 한 번 마치면 당근이 더 자라요' : '오늘 학습을 한 번 마치고 씨앗을 심어요'
  if (stage >= 7) return '7일을 채워 당근을 수확했어요!'
  return stage === 1 ? '씨앗을 심었어요!' : ''
}

/** 농장 아래 'N일 연속' + 안내 한 줄 */
export function StreakCount({ days, farm, popKey, line }) {
  const text = line || farmLine(farm)
  return (
    <>
      <div className="flex items-end" style={{ gap: u(3) }}>
        <motion.span key={popKey ?? 'n'} initial={popKey ? { scale: 1.6, y: u(-6) } : false} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', damping: 8, stiffness: 320 }}
          style={{ display: 'inline-block', fontSize: u(52), lineHeight: 0.9, color: ORANGE }}>{days}</motion.span>
        <span style={{ fontSize: u(22), lineHeight: 1.1, color: INK }}>일 연속</span>
      </div>
      {text ? <span style={{ marginTop: u(8), fontSize: u(17), color: INK }}>{text}</span> : null}
    </>
  )
}

export default function StreakSheet({ streak: initial, close }) {
  const ov = useOverlay()
  const shieldItem = useShop().data?.items?.find((it) => it.key === 'shield')
  // 보호권 + → 상점과 같은 구매 확인 시트
  const buyShield = () => ov.openSheet(({ close: c }) => (
    <BuySheet item={{ kind: 'item', id: 'shield', name: shieldItem?.name || '연속 학습 보호권', price: shieldItem?.price ?? 100, img: shield }} close={c} />
  ), { title: '보호권 구매', bare: true })
  // 열린 뒤 홈 데이터가 들어오거나 갱신되면 그 값을 쓴다
  const streak = useHome().data?.streak || initial
  // 공유 그림 — 농장·연속 일수·최고 기록 영역. 찍는 동안에만 바탕을 깐다(없으면 투명하게 찍힌다)
  const shot = useRef(null)
  const sharing = useRef(false)
  const [shooting, setShooting] = useState(false)
  const [tip, setTip] = useState(false) // 수확 상자 설명 말풍선
  const farm = streak?.farm
  const days = farm?.days || Array.from({ length: 7 }, () => ({ state: 'future', today: false, gift: null }))
  const [opening, setOpening] = useState(null) // { idx, reward }
  const openGift = async (idx) => {
    try {
      setOpening({ idx, ...(await openGiftReward(idx)) })
    } catch (e) {
      ov.toast(e?.message || '선물을 열지 못했어요')
    }
  }
  const closeGift = () => {
    setOpening(null)
    invalidateQuery(['v2', 'home']); invalidateQuery(['v2', 'me']); invalidateQuery(['v2', 'shop'])
  }

  const shareText = async (text) => {
    try {
      if (navigator.share) await navigator.share({ text })
      else { await navigator.clipboard?.writeText(text); ov.toast('복사했어요') }
    } catch { /* 취소 */ }
  }
  const share = async () => {
    if (sharing.current) return
    sharing.current = true
    setTip(false)
    const text = `헤이보카에서 ${streak?.days ?? 0}일 연속 학습 중!`
    const sent = await shareImage(shot.current, {
      message: text,
      filename: 'heyvoca-streak',
      before: () => { setShooting(true); return new Promise((ok) => { setTimeout(ok, 120) }) },
      after: () => setShooting(false),
    })
    if (!sent) await shareText(text)
    sharing.current = false
  }

  return (
    <div className="relative h-full w-full overflow-hidden font-hv" style={{ ...UNIT_STYLE, background: 'var(--hv-page)', color: INK }}>
      <Backdrop />
      <div className="absolute inset-0 overflow-y-auto"><div className="relative flex min-h-[100dvh] flex-col items-center"
        style={{ paddingTop: `${padTop(70)}`, paddingBottom: `${padBot(40)}` }}>

        {/* 머리글 */}
        <div className="relative w-full" style={{ maxWidth: u(560), padding: `0 ${u(23)}` }}>
          <div className="relative flex items-center justify-between">
            <RoundBtn label="뒤로" onPress={close}><IcBack /></RoundBtn>
            <h1 className="absolute left-1/2 -translate-x-1/2" style={{ fontSize: u(21), color: INK }}>연속 학습</h1>
            <RoundBtn label="공유" onPress={share}><IcShare /></RoundBtn>
          </div>
          <div className="flex justify-end" style={{ marginTop: u(14) }}>
            <ShieldChip count={streak?.shields ?? 0} onPlus={buyShield} />
          </div>
        </div>

        <div className="flex-1" style={{ minHeight: u(30) }} />

        {/* 공유 그림으로 찍는 영역 */}
        <div ref={shot} className="relative flex flex-col items-center overflow-hidden"
          style={{ width: u(390), padding: `${u(12)} 0 ${u(14)}`, background: shooting ? 'var(--hv-page)' : 'transparent' }}>
          {shooting && <Backdrop />}
          {/* 농장 — 하루에 한 단계씩 7일 자라고, 하루라도 비면 다음 학습 날부터 새로 심는다 */}
          <motion.div className="relative" style={{ width: u(390) }}
            initial={{ scale: 0.94, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.3, delay: 0.1 }}>
            <FarmScene farm={farm} infoOpen={tip} onInfo={shooting ? undefined : () => setTip((v) => !v)} />
          </motion.div>

          {/* 연속 일수 */}
          <div className="relative flex flex-col items-center" style={{ marginTop: u(4) }}>
            <StreakCount days={streak?.days ?? 0} farm={farm} />
          </div>

          {/* 최고 기록 */}
          <div className="relative flex items-center justify-center rounded-full"
            style={{ marginTop: u(12), width: u(166), height: u(31), background: 'var(--c-FFFDF8,#FFFDF8)', boxShadow: `0 ${u(2)} ${u(7)} rgba(120,90,60,.13)`, fontSize: u(16), color: INK }}>
            최고 기록 {streak?.best ?? 0}일
          </div>
        </div>

        <div className="flex flex-col items-center">
          {/* 이번 7일 */}
          <div style={{ marginTop: u(8) }}><WeekRow days={days} onOpen={openGift} /></div>
          {/* 계속하기 */}
          <div style={{ marginTop: u(28) }}>
            <Slab label="계속하기" face="var(--c-FB8F6E,#FB8F6E)" edge="var(--c-D46B4E,#D46B4E)" base="var(--c-E67A5B,#E67A5B)" depth={6} radius={22} onPress={close} style={{ width: u(224), height: u(56) }}>
              <span className="flex h-full items-center justify-center" style={{ fontSize: u(23), ...outlined('var(--c-C85F43,#C85F43)', 5) }}>계속하기</span>
            </Slab>
          </div>
        </div>

        <div style={{ flex: 0.55, minHeight: u(20) }} />
      </div></div>
      {/* 말풍선 바깥(화면 어디든)을 누르면 닫힌다 */}
      {tip && <button type="button" aria-label="설명 닫기" className="absolute inset-0 z-[40]" onClick={() => setTip(false)} />}
      <AnimatePresence>{opening && <GiftOpen idx={opening.idx} reward={opening.reward} total={opening.total} onClose={closeGift} />}</AnimatePresence>
    </div>
  )
}
