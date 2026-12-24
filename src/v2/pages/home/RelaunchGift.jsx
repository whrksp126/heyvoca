import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useOverlay } from '../../overlay'
import { getRelaunch, claimRelaunch } from '../../api/relaunch'
import { SheetFrame } from '../common/Sheet'
import RewardFly from '../common/RewardFly'
import { Spin } from '../common/Spin'
import { Slab, outlined, INK } from './HomeParts'
import { u, UNIT_STYLE } from './scale'
import heyHello from '../../assets/hv/dict/hey_hello.webp'
import gem from '../../assets/hv/profile/ic_gem.webp'
import shovelArt from '../../assets/hv/shop/it_shovel.webp'
import nutrientArt from '../../assets/hv/shop/it_nutrient.webp'

/* global localStorage */
const SUB = 'var(--c-8C7466,#8C7466)'
const GEM_INK = 'var(--c-2F6FB0,#2F6FB0)'
const NOTICE_KEY = 'hv2:relaunchNotice'
// 아이템 1개 = 보석 몇 개 (서버 jobs/relaunch_reward 의 환산과 같다)
const RATE = { shovel: 1, nutrient: 2 }

const Art = ({ src, h, style }) => (
  <img src={src} alt="" draggable={false} className="pointer-events-none shrink-0 select-none object-contain" style={{ height: u(h), width: 'auto', ...style }} />
)

const Title = ({ children, sub }) => (
  <>
    <h2 style={{ fontSize: u(23), lineHeight: 1.3, color: INK }}>{children}</h2>
    {sub && <p className="hv-body break-keep" style={{ marginTop: u(4), fontSize: u(14), lineHeight: 1.45, color: SUB, fontWeight: 600 }}>{sub}</p>}
  </>
)

function MainButton({ label, busy, onPress }) {
  return (
    <Slab label={label} face="var(--c-FD9F76,#FD9F76)" edge="var(--c-D17552,#D17552)" base="var(--c-E98660,#E98660)" depth={5} radius={18} onPress={onPress} style={{ width: '100%', height: u(56) }}>
      <span className="flex h-full items-center justify-center" style={{ fontSize: u(21), ...outlined('var(--c-C9663F,#C9663F)', 4) }}>{busy ? <Spin /> : label}</span>
    </Slab>
  )
}

/** 1. 새단장 안내 — 처음 한 번 */
function NoticeSheet({ close }) {
  return (
    <SheetFrame footer={<MainButton label="시작하기" onPress={close} />}>
      <div className="flex flex-col items-center text-center" style={{ paddingTop: u(8) }}>
        <Art src={heyHello} h={124} />
        <div style={{ marginTop: u(10) }}><Title sub="더 나은 단어 학습을 위해 새단장했어요!">새로워진 헤이보카</Title></div>
      </div>
    </SheetFrame>
  )
}

/** 2. 새단장 기념 보석 — 받기를 누르면 아이템 환산분까지 한 번에 받고(서버는 한 번에 지급), 연출만 둘로 나눈다 */
function GiftSheet({ data, close, onClaimed }) {
  const ov = useOverlay()
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const claim = async () => {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    try {
      const r = await claimRelaunch()
      close()
      onClaimed(r)
    } catch {
      lock.current = false
      setBusy(false)
      ov.toast('선물을 받지 못했어요. 다시 눌러 주세요')
    }
  }
  return (
    <SheetFrame footer={<MainButton label="받기" busy={busy} onPress={claim} />}>
      <div className="flex flex-col items-center text-center" style={{ paddingTop: u(10) }}>
        <Title sub="함께해 주셔서 고마워요">새단장 기념 선물</Title>
        <span className="relative flex items-center justify-center" style={{ marginTop: u(18), width: u(120), height: u(104) }}>
          <span aria-hidden className="absolute rounded-full" style={{ inset: u(-14), background: 'radial-gradient(circle, rgba(255,236,170,1) 0%, rgba(255,236,170,.5) 45%, rgba(255,236,170,0) 70%)' }} />
          <Art src={gem} h={86} style={{ position: 'relative' }} />
        </span>
        <span style={{ marginTop: u(6), fontSize: u(38), lineHeight: 1.1, color: GEM_INK }}>{data.gift_gem}</span>
      </div>
    </SheetFrame>
  )
}

function ConvertRow({ art, name, n, rate }) {
  const Side = ({ children, count, label, ink }) => (
    <div className="flex flex-col items-center" style={{ width: u(100) }}>
      <span className="flex items-center justify-center" style={{ height: u(52) }}>{children}</span>
      <span style={{ marginTop: u(3), fontSize: u(18.5), color: ink || INK }}>{count.toLocaleString()}개</span>
      <span className="hv-body" style={{ fontSize: u(12), color: SUB, fontWeight: 700 }}>{label}</span>
    </div>
  )
  return (
    <div className="flex items-center" style={{ padding: `${u(11)} ${u(12)}`, borderRadius: u(18), background: 'var(--c-FFFDF8,#FFFDF8)', border: `${u(2)} solid var(--c-E6D8C2,#E6D8C2)` }}>
      <Side count={n} label={name}><Art src={art} h={50} /></Side>
      <div className="flex min-w-0 flex-1 flex-col items-center" style={{ gap: u(2) }}>
        <span style={{ fontSize: u(24), lineHeight: 1, color: 'var(--c-E0A27A,#E0A27A)' }}>→</span>
        <span className="hv-body whitespace-nowrap rounded-full" style={{ padding: `${u(3)} ${u(9)}`, fontSize: u(12), color: 'var(--c-B07A4F,#B07A4F)', background: 'var(--c-FFF1DF,#FFF1DF)', fontWeight: 700 }}>1개 = 보석 {rate}개</span>
      </div>
      <Side count={n * rate} label="보석" ink={GEM_INK}><Art src={gem} h={44} /></Side>
    </div>
  )
}

/** 3. 가지고 있던 아이템을 보석으로 — 지급은 이미 끝났고, 받기를 누르면 연출만 */
function ConvertSheet({ data, close, onDone }) {
  const rows = [
    ['shovel', shovelArt, '새심기 삽', data.shovel],
    ['nutrient', nutrientArt, '영양 회복제', data.nutrient],
  ].filter((r) => r[3] > 0)
  return (
    <SheetFrame footer={<MainButton label={`보석 ${data.convert_gem.toLocaleString()}개 받기`} onPress={() => { close(); onDone() }} />}>
      <div className="flex flex-col items-center text-center" style={{ paddingTop: u(6) }}>
        <Title sub="이제 쓰지 않는 아이템이에요">아이템을 보석으로 바꿔 드려요</Title>
      </div>
      <div className="flex flex-col" style={{ marginTop: u(16), gap: u(10) }}>
        {rows.map(([k, art, name, n]) => <ConvertRow key={k} art={art} name={name} n={n} rate={RATE[k]} />)}
      </div>
    </SheetFrame>
  )
}

const noticed = () => { try { return localStorage.getItem(NOTICE_KEY) === '1' } catch { return false } }

/**
 * 기존 사용자 새단장 선물.
 * 홈에 처음 들어오면 안내 시트(한 번) → 홈 로고 옆에 선물 상자 → 누르면 기념 보석 시트 → 받기(보석이 날아감)
 * → 바꿀 아이템이 있었으면 환산 시트 → 받기(두 번째 연출). '나중에'는 없다. 받기 전에 앱을 닫으면 상자가 다시 뜬다.
 * 돌려주는 값: { badge: 상자를 보여 줄지, open: 상자를 눌렀을 때, layer: 홈에 그릴 연출 }
 */
export function useRelaunchGift(skip) {
  const ov = useOverlay()
  const [data, setData] = useState(null)
  const [fly, setFly] = useState(null) // { before, n, next }
  useEffect(() => {
    if (skip) return undefined
    let alive = true; let t = null
    getRelaunch().then((d) => {
      if (!alive || !d?.show) return
      setData(d)
      if (noticed()) return
      // 알림 권장 시트(약 1.1초 뒤)보다 늦게 띄워 안내가 위에 보이게 한다
      t = setTimeout(() => {
        try { localStorage.setItem(NOTICE_KEY, '1') } catch { /* noop */ }
        ov.openSheet(({ close }) => <NoticeSheet close={close} />, { title: '새로워진 헤이보카', bare: true })
      }, 1400)
    }).catch(() => { /* 다음 홈 진입 때 다시 */ })
    return () => { alive = false; if (t) clearTimeout(t) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const openConvert = (d) => ov.openSheet(({ close }) => (
    <ConvertSheet data={d} close={close} onDone={() => setFly({ before: d.gems_after - d.convert_gem, n: d.convert_gem })} />
  ), { title: '아이템 바꾸기', bare: true, dismissible: false })

  const open = () => {
    if (!data) return
    ov.openSheet(({ close }) => (
      <GiftSheet data={data} close={close} onClaimed={(r) => {
        const d = { ...data, gems_after: r.gems }
        setData(null)
        const gift = data.gift_gem > 0 ? data.gift_gem : data.total
        const rest = data.gift_gem > 0 && data.convert_gem > 0
        setFly({ before: Math.max(0, r.gems - data.total), n: gift, next: rest ? () => openConvert(d) : null })
      }} />
    ), { title: '새단장 기념 선물', bare: true })
  }

  const layer = (
    <AnimatePresence>
      {fly && (
        <motion.div key={`${fly.before}-${fly.n}`} className="fixed inset-0 z-[60]" style={{ ...UNIT_STYLE, background: 'rgba(48,32,24,.8)' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <RewardFly start before={fly.before} n={fly.n} top="42%" onDone={() => { const nx = fly.next; setFly(null); if (nx) setTimeout(nx, 350) }} />
        </motion.div>
      )}
    </AnimatePresence>
  )
  return { badge: !!data, open, layer }
}
