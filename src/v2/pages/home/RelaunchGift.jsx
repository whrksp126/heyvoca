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
import giftArt from '../../assets/hv/streak/gift_purple.webp'
import hintArt from '../../assets/hv/shop/it_hint.webp'
import shovelArt from '../../assets/hv/shop/it_shovel.webp'
import nutrientArt from '../../assets/hv/shop/it_nutrient.webp'

const SUB = 'var(--c-8C7466,#8C7466)'
const CHANGES = [
  [gem, '새 단어를 배우면 보석을 받아요'],
  [giftArt, '연속 학습을 하면 선물을 드려요'],
  [hintArt, '상점이 새로워졌어요'],
]

const Art = ({ src, w = 34 }) => (
  <img src={src} alt="" draggable={false} className="pointer-events-none shrink-0 select-none object-contain" style={{ width: u(w), height: u(w) }} />
)

const Row = ({ icon, label, children }) => (
  <div className="flex items-center" style={{ gap: u(10), padding: `${u(9)} ${u(12)}`, borderRadius: u(14), background: 'var(--c-FFFDF8,#FFFDF8)', border: `${u(2)} solid var(--c-E6D8C2,#E6D8C2)` }}>
    <Art src={icon} />
    <span className="hv-body min-w-0 flex-1 break-keep" style={{ fontSize: u(14.5), lineHeight: 1.35, color: INK, fontWeight: 700 }}>{label}</span>
    {children}
  </div>
)

const Gems = ({ n }) => (
  <span className="flex shrink-0 items-center" style={{ gap: u(3) }}>
    <Art src={gem} w={20} />
    <span style={{ fontSize: u(18), color: 'var(--c-2F6FB0,#2F6FB0)' }}>+{n}</span>
  </span>
)

/** 첫 장: 바뀐 점 → 둘째 장: 바꾼 아이템과 선물 → 받기 */
function RelaunchSheet({ data, close, onClaimed }) {
  const ov = useOverlay()
  const [step, setStep] = useState(0)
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
  const traded = [
    [shovelArt, '새심기 삽', data.shovel],
    [nutrientArt, '영양 회복제', data.nutrient],
  ].filter(([, , n]) => n > 0)
  const label = step === 0 ? '다음' : '받기'

  return (
    <SheetFrame
      footer={(
        <div className="flex flex-col items-center" style={{ gap: u(6) }}>
          <Slab label={label} face="var(--c-FD9F76,#FD9F76)" edge="var(--c-D17552,#D17552)" base="var(--c-E98660,#E98660)" depth={5} radius={18} onPress={step === 0 ? () => setStep(1) : claim} style={{ width: '100%', height: u(56) }}>
            <span className="flex h-full items-center justify-center" style={{ fontSize: u(21), ...outlined('var(--c-C9663F,#C9663F)', 4) }}>{busy ? <Spin /> : label}</span>
          </Slab>
          <button type="button" onClick={close} className="hv-body" style={{ padding: `${u(8)} ${u(16)}`, fontSize: u(14), color: SUB, fontWeight: 600 }}>나중에 받을게요</button>
        </div>
      )}>
      <div className="flex flex-col items-center text-center" style={{ paddingTop: u(10) }}>
        <img src={step === 0 ? heyHello : giftArt} alt="" draggable={false} className="pointer-events-none select-none object-contain" style={{ height: u(step === 0 ? 124 : 92), width: 'auto' }} />
        <h2 style={{ marginTop: u(10), fontSize: u(23), lineHeight: 1.3, color: INK }}>{step === 0 ? '새로워진 헤이보카' : '선물이 도착했어요'}</h2>
        <p className="hv-body break-keep" style={{ marginTop: u(4), fontSize: u(13.5), lineHeight: 1.45, color: SUB, fontWeight: 600 }}>
          {step === 0 ? '더 나은 단어 학습을 위해 헤이보카가 새로 단장했어요' : traded.length ? '가지고 있던 아이템은 보석으로 바꿔 드려요' : '새 단장을 기념해 보석을 드려요'}
        </p>
      </div>
      <div className="flex flex-col" style={{ marginTop: u(14), gap: u(8) }}>
        {step === 0 ? CHANGES.map(([icon, text]) => <Row key={text} icon={icon} label={text} />) : (
          <>
            {traded.map(([icon, name, n]) => (
              <Row key={name} icon={icon} label={`${name} ${n}개`}>
                <span className="flex shrink-0 items-center" style={{ gap: u(4) }}>
                  <span className="hv-body" style={{ fontSize: u(14), color: SUB, fontWeight: 700 }}>→ 보석</span>
                  <Art src={gem} w={20} />
                </span>
              </Row>
            ))}
            {traded.length > 0 && data.convert_gem > 0 && <Row icon={gem} label="아이템을 바꾼 보석"><Gems n={data.convert_gem} /></Row>}
            {data.gift_gem > 0 && <Row icon={giftArt} label="새 단장 선물"><Gems n={data.gift_gem} /></Row>}
            <div className="flex items-center justify-between" style={{ marginTop: u(2), padding: `${u(10)} ${u(14)}`, borderRadius: u(14), background: 'var(--c-FFF4E2,#FFF4E2)', border: `${u(2)} solid var(--c-F29A4A,#F29A4A)` }}>
              <span style={{ fontSize: u(17), color: INK }}>모두 합쳐</span>
              <Gems n={data.total} />
            </div>
          </>
        )}
      </div>
    </SheetFrame>
  )
}

/**
 * 홈에 들어올 때 받을 선물이 있으면 시트를 띄운다. 받지 않고 닫으면 다음에 홈에 들어올 때 다시 뜬다.
 * 돌려주는 값은 받은 뒤 보석이 날아가는 화면 — 홈에 그대로 그린다.
 */
export function useRelaunchGift(skip) {
  const ov = useOverlay()
  const [fly, setFly] = useState(null) // { before, n }
  useEffect(() => {
    if (skip) return undefined
    let alive = true; let t = null
    getRelaunch().then((data) => {
      if (!alive || !data?.show) return
      const onClaimed = (r) => { if (alive) setFly({ before: Math.max(0, r.gems - data.total), n: data.total }) }
      // 알림 권장 시트(약 1.1초 뒤)보다 늦게 띄워 선물이 위에 보이게 한다
      t = setTimeout(() => ov.openSheet(({ close }) => <RelaunchSheet data={data} close={close} onClaimed={onClaimed} />, { title: '새로워진 헤이보카', bare: true }), 1400)
    }).catch(() => { /* 다음 홈 진입 때 다시 */ })
    return () => { alive = false; if (t) clearTimeout(t) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <AnimatePresence>
      {fly && (
        <motion.div className="fixed inset-0 z-[60]" style={{ ...UNIT_STYLE, background: 'rgba(48,32,24,.8)' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <RewardFly start before={fly.before} n={fly.n} top="42%" onDone={() => setFly(null)} />
        </motion.div>
      )}
    </AnimatePresence>
  )
}
