import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import usePress from '../../components/usePress'
import { u } from '../home/scale'
import bed from '../../assets/hv/streak/bed.webp'
import sign from '../../assets/hv/streak/sign.webp'
import crate from '../../assets/hv/streak/crate.webp'
import bunnyWater from '../../assets/hv/streak/bunny_water.webp'
import carrot from '../../assets/hv/streak/carrot.webp'
import c1 from '../../assets/hv/streak/crop1.webp'
import c2 from '../../assets/hv/streak/crop2.webp'
import c3 from '../../assets/hv/streak/crop3.webp'
import c4 from '../../assets/hv/streak/crop4.webp'
import c5 from '../../assets/hv/streak/crop5.webp'
import c6 from '../../assets/hv/streak/crop6.webp'
import c7 from '../../assets/hv/streak/crop7.webp'
import canIdle from '../../assets/hv/streak/can_idle.webp'
import canPour from '../../assets/hv/streak/can_pour.webp'
import splash1 from '../../assets/hv/streak/splash1.webp'
import splash2 from '../../assets/hv/streak/splash2.webp'
import growBurst from '../../assets/hv/streak/grow_burst.webp'

// 농작물 단계 그림 — 원본이 같은 배율로 잘려 있어(px) CROP_K 를 곱하면 단계끼리 크기가 맞는다
const CROPS = [null, [c1, 215, 92], [c2, 208, 119], [c3, 206, 146], [c4, 208, 177], [c5, 217, 225], [c6, 215, 261], [c7, 255, 283]]
const CROP_K = 0.3
const SIGN_INK = 'var(--c-6A4430,#6A4430)'

const Img = ({ src, style, className = '' }) => (
  <img src={src} alt="" draggable={false} className={`pointer-events-none absolute select-none ${className}`} style={style} />
)

/** 이번 주 농작물 한 포기(0단계는 빈 흙) — 바닥 가운데(x, soil)를 기준으로 선다 */
function Crop({ stage, x, soil, pop }) {
  const c = CROPS[Math.min(7, stage)]
  if (!c) return null
  const [src, w, h] = c
  return (
    <motion.img key={stage} src={src} alt="" draggable={false} className="pointer-events-none absolute select-none"
      style={{ left: u(x - (w * CROP_K) / 2), top: u(soil - h * CROP_K), width: u(w * CROP_K), transformOrigin: '50% 100%' }}
      initial={pop ? { scale: 0.4, opacity: 0 } : false} animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', damping: 9, stiffness: 260 }} />
  )
}

/** 반짝이 — 다 자랐거나 방금 자란 순간 */
const Twinkle = ({ x, y, d = 0, s = 14 }) => (
  <motion.svg viewBox="0 0 20 20" aria-hidden className="pointer-events-none absolute" style={{ left: u(x), top: u(y), width: u(s), height: u(s) }}
    initial={{ scale: 0, opacity: 0 }} animate={{ scale: [0, 1.2, 1, 0], opacity: [0, 1, 1, 0], rotate: [0, 20, 40] }}
    transition={{ duration: 1.1, delay: d, repeat: Infinity, repeatDelay: 1.2 }}>
    <path d="M10 0 C11 7 13 9 20 10 C13 11 11 13 10 20 C9 13 7 11 0 10 C7 9 9 7 10 0 Z" fill="var(--c-FFD75E,#FFD75E)" stroke="var(--c-E0A93B,#E0A93B)" strokeWidth="1" />
  </motion.svg>
)

export { CROPS }

/* ---------------- 물 주기(물뿌리개·물방울·물튀김) ---------------- */

/** 프레임을 일정 간격으로 바꿔 보여 주는 스프라이트(같은 자리, 바닥 가운데 기준) */
function Flip({ frames, ms = 140, style }) {
  const [i, setI] = useState(0)
  useEffect(() => { const t = setInterval(() => setI((v) => (v + 1) % frames.length), ms); return () => clearInterval(t) }, [frames.length, ms])
  return frames.map((f, k) => (
    <img key={k} src={f.src} alt="" draggable={false} className="pointer-events-none absolute select-none"
      style={{ ...style, width: u(f.w), left: `calc(50% - ${u(f.w / 2)})`, bottom: 0, opacity: k === i ? 1 : 0 }} />
  ))
}

/** 물 주기 장면의 때(ms) — 소리·숫자(Result 의 FarmWater)도 같이 쓴다. pull·land 는 7일째 수확할 때만 */
export const WATER_AT = { pour: 640, grow: 1550, out: 2400, pull: 2750, land: 3600 }

// 물방울 — 주둥이 구멍들(x, y)에서 나와 왼쪽으로 살짝 뻗었다가 흙으로 떨어진다. to: 떨어지는 자리(주둥이 기준 가로)
const NOZZLE = { x: 24, y: 57 }
const DROPS = [[-4, -4, -20], [0, 4, 4], [-3, 2, -8], [1, 7, 14], [-4, -1, -26], [0, 6, 10], [-2, 3, -2], [-4, -3, -14], [1, 8, 20], [-3, 0, -5]]
  .map(([x, y, to], i) => ({ x, y, to, delay: ((i * 7) % 10) * 0.052, size: 8 + (i % 3) }))
function Drop({ x, y, to, delay, size, fall }) {
  const x0 = NOZZLE.x + x, y0 = NOZZLE.y + y
  const t = { duration: 0.52, delay, repeat: Infinity }
  return (
    <motion.span className="absolute" style={{ left: u(-size / 2), top: 0, width: u(size), height: u(size * 1.35) }} initial={{ x: u(x0), y: u(y0), scale: 0.4, opacity: 0 }}
      animate={{ x: [u(x0), u(x0 - 7 + to * 0.35), u(x0 + to)], y: [u(y0), u(y0 + 14), u(NOZZLE.y + fall)], scale: [0.4, 1, 1], opacity: [0, 1, 1, 0] }}
      transition={{ ...t, times: [0, 0.32, 1], ease: ['easeOut', 'easeIn'], opacity: { ...t, times: [0, 0.12, 0.88, 1], ease: 'linear' } }}>
      <svg viewBox="0 0 20 27" style={{ width: u(size), height: u(size * 1.35) }}>
        <path d="M10 1.8 C13 8 18 12.5 18 17.4 A8 8 0 0 1 2 17.4 C2 12.5 7 8 10 1.8 Z" fill="var(--c-BFE3FB,#BFE3FB)" stroke="var(--c-2F86BE,#2F86BE)" strokeWidth="2.6" strokeLinejoin="round" />
      </svg>
    </motion.span>
  )
}

/* ---------------- 수확 상자 ---------------- */

const CRATE = { l: 292, t: 124, w: 92 }
const CARROT_W = 21
// 당근 자리(상자 안) — 앞줄 넷을 먼저 채우고 그 뒤로 셋. 그림이 기울어 있어 r 만큼 돌리면 잎이 위로 선다
const SLOTS = [[29, 33, -26], [43, 33, -31], [15, 33, -34], [57, 33, -22], [36, 27, -25], [22, 27, -30], [50, 27, -32]]
const PLANK = 'inset(58.2% 0 0 0)' // 앞판 윗변 — 이 아래만 한 번 더 덮어 당근이 상자 '안'에 있게 한다
const PULL = { x: 178 - CRATE.l - CARROT_W / 2, y: 82 - CRATE.t } // 밭에서 뽑히는 자리(상자 기준)

/** 수확 상자 — total 개를 담고 있다. incoming: 마지막 하나가 밭에서 뽑혀 날아와 앞판 뒤로 쏙 들어간다 */
function Crate({ total, incoming }) {
  const had = Math.min(SLOTS.length, incoming ? total - 1 : total)
  const [x, y, r] = SLOTS[Math.min(SLOTS.length, total) - 1] || SLOTS[0]
  const d = (WATER_AT.land - WATER_AT.pull) / 1000
  const back = SLOTS.slice(0, had).map((s, i) => [...s, i]).sort((p, q) => p[1] - q[1])
  const [count, setCount] = useState(incoming ? total - 1 : total)
  useEffect(() => {
    if (!incoming) { setCount(total); return undefined }
    const t = setTimeout(() => setCount(total), WATER_AT.land - WATER_AT.pull)
    return () => clearTimeout(t)
  }, [incoming, total])
  return (
    <motion.div className="absolute" style={{ left: u(CRATE.l), top: u(CRATE.t), width: u(CRATE.w), height: u(84), transformOrigin: '50% 100%' }}
      initial={false} animate={incoming ? { scaleY: [1, 0.93, 1.03, 1], scaleX: [1, 1.04, 0.99, 1] } : { scaleY: 1, scaleX: 1 }} transition={{ duration: 0.36, delay: incoming ? d - 0.04 : 0 }}>
      <Img src={crate} style={{ left: 0, top: 0, width: u(CRATE.w) }} />
      {back.map(([cx, cy, cr, i]) => <Img key={i} src={carrot} style={{ left: u(cx), top: u(cy), width: u(CARROT_W), transform: `rotate(${cr}deg)` }} />)}
      {incoming && (
        // 밭에서 쑥 뽑혀(위로) → 상자 위로 넘어와 → 자기 자리로 떨어진다. 앞판은 이 위에 다시 그린다
        <motion.div className="absolute" style={{ left: u(x), top: u(y), width: u(CARROT_W), height: u(CARROT_W * 1.156) }}
          initial={{ x: u(PULL.x - x), y: u(PULL.y - y), scale: 2.5 }}
          animate={{ x: [u(PULL.x - x), u(PULL.x - x), u((PULL.x - x) * 0.4), u(0), u(0)], y: [u(PULL.y - y), u(PULL.y - y - 34), u(-92), u(-46), u(0)], scale: [2.5, 2.5, 1.9, 1.1, 1] }}
          transition={{ duration: d, times: [0, 0.3, 0.6, 0.84, 1], ease: ['easeOut', 'easeInOut', 'easeIn', 'easeIn'] }}>
          <Img src={carrot} style={{ left: 0, top: 0, width: u(CARROT_W), transform: `rotate(${r}deg)` }} />
        </motion.div>
      )}
      <Img src={crate} style={{ left: 0, top: 0, width: u(CRATE.w), clipPath: PLANK }} />
      {count > 0 && (
        <span className="absolute flex items-center justify-center font-hv" style={{ left: u(18), top: u(8), width: u(38), height: u(16), fontSize: u(11), lineHeight: 1, color: SIGN_INK }}>{count}개</span>
      )}
    </motion.div>
  )
}

/** 상자의 숫자가 무슨 뜻인지 — 정보 아이콘과 말풍선. 바깥을 눌러 닫는 건 화면(StreakSheet)이 맡는다 */
function CrateInfo({ open, onPress }) {
  const { pressed, handlers } = usePress(onPress, { minMs: 90 })
  return (
    <>
      <button type="button" aria-label="수확 상자 설명" {...handlers} className="absolute flex select-none touch-manipulation items-center justify-center"
        style={{ left: u(CRATE.l + 56), top: u(CRATE.t + 1), width: u(30), height: u(30), transform: pressed ? 'scale(.85)' : 'none' }}>
        <span className="flex items-center justify-center rounded-full" style={{ width: u(16), height: u(16), background: 'var(--c-FFFDF8,#FFFDF8)' }}>
          {/* Phosphor Info 모양 — 크기가 화면 단위라 dom svg 로 그린다 */}
          <svg viewBox="0 0 256 256" aria-hidden fill="none" stroke={SIGN_INK} strokeWidth="20" strokeLinecap="round" strokeLinejoin="round" style={{ width: u(16), height: u(16) }}>
            <circle cx="128" cy="128" r="96" /><path d="M120 120 H128 V176 H136" /><circle cx="128" cy="82" r="13" fill={SIGN_INK} stroke="none" />
          </svg>
        </span>
      </button>
      {open && (
        <motion.div className="pointer-events-none absolute" style={{ right: u(8), bottom: u(215 - CRATE.t + 2), width: u(176) }}
          initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.15 }}>
          <div className="hv-body break-keep text-center" style={{ padding: `${u(8)} ${u(11)}`, borderRadius: u(12), background: 'var(--c-FFFDF8,#FFFDF8)', border: `${u(1.5)} solid var(--c-E6D5BC,#E6D5BC)`, fontSize: u(12.5), lineHeight: 1.45, fontWeight: 700, color: SIGN_INK }}>
            7일 연속을 채울 때마다<br />한 개씩 수확해 상자에 모아요
          </div>
          {/* 말꼬리 — 아이콘을 가리킨다 */}
          <span className="absolute" style={{ right: u(18), bottom: u(-5), width: u(10), height: u(10), background: 'var(--c-FFFDF8,#FFFDF8)', borderRight: `${u(1.5)} solid var(--c-E6D5BC,#E6D5BC)`, borderBottom: `${u(1.5)} solid var(--c-E6D5BC,#E6D5BC)`, transform: 'rotate(45deg)' }} />
        </motion.div>
      )}
    </>
  )
}

/** 표지판 글 */
function signLines(stage, done) {
  if (done) return ['7일 완성', '당근 수확!']
  return stage ? ['연속 학습', '당근'] : ['연속 학습 당근', '씨앗을 심어요']
}

/**
 * 연속 학습 농장(390×215u) — 연속 학습 화면과 학습 결과(물 주기)가 이 장면 하나를 같이 쓴다.
 * 가운데 밭(하루에 한 단계 자라는 농작물 + 토끼), 왼쪽 표지판, 오른쪽 수확 상자(7일을 채울 때마다 당근 하나).
 * farm = /v2/home streak.farm { stage(0~7), harvest_total }
 * onInfo·infoOpen: 수확 상자 설명 아이콘(연속 학습 화면에서만, 공유 그림을 찍을 땐 뺀다)
 * before: 물 주기 연출 — 이 모습에서 시작해 물을 주면 farm 의 모습으로 끝난다(7일째면 뽑아서 상자에 담는다)
 */
export default function FarmScene({ farm, before = null, onInfo, infoOpen = false }) {
  const stage = farm?.stage ?? 0
  const total = farm?.harvest_total ?? farm?.harvest?.length ?? 0
  const water = !!before
  const from = before?.stage ?? stage
  // 0 물뿌리개 등장 → 1 붓기 → 2 자람 → 3 물뿌리개 퇴장 → 4 수확(7일째) → 5 끝
  const [step, setStep] = useState(water ? 0 : 5)
  useEffect(() => {
    if (!water) return undefined
    const seq = [[WATER_AT.pour, 1], [WATER_AT.grow, 2], [WATER_AT.out, 3], ...(stage >= 7 ? [[WATER_AT.pull, 4], [WATER_AT.land, 5]] : [])]
    const ts = seq.map(([ms, n]) => setTimeout(() => setStep(n), ms))
    return () => ts.forEach(clearTimeout)
  }, [water, stage])

  const BED = { l: 70, t: 70, w: 250 }
  const soil = BED.t + 36
  const cropX = BED.l + 108
  const pouring = step === 1 || step === 2
  const harvested = stage >= 7 && step >= 4
  const grown = step >= 2 ? stage : from
  const shown = harvested ? 0 : grown
  const grewNow = water && step >= 2 && stage > from
  const [line1, line2] = signLines(shown, harvested)
  const incoming = water && harvested

  return (
    <div className="relative mx-auto" style={{ width: u(390), height: u(215) }}>
      <Img src={bed} style={{ left: u(BED.l), top: u(BED.t), width: u(BED.w) }} />
      {shown === 0 && (
        <span aria-hidden className="absolute" style={{ left: u(cropX - 22), top: u(soil - 10), width: u(44), height: u(14), borderRadius: '50%', border: `${u(2)} dashed rgba(106,68,48,.35)` }} />
      )}
      <AnimatePresence>
        {grewNow && step < 4 && (
          <motion.img key="burst" src={growBurst} alt="" draggable={false} className="pointer-events-none absolute select-none"
            style={{ left: u(cropX - 60), top: u(soil - 98), width: u(120) }}
            initial={{ scale: 0.3, opacity: 0, rotate: -20 }} animate={{ scale: [0.3, 1.15, 1.3], opacity: [0, 1, 0], rotate: 15 }}
            transition={{ duration: 0.9, ease: 'easeOut' }} />
        )}
      </AnimatePresence>
      {shown > 0 && (
        <motion.div key={shown} className="absolute" style={{ left: 0, top: 0, width: '100%', height: '100%', transformOrigin: `${u(cropX)} ${u(soil)}` }}
          initial={grewNow ? { scaleY: 0.55, scaleX: 1.25 } : false} animate={{ scaleY: grewNow ? [0.55, 1.18, 0.94, 1] : 1, scaleX: grewNow ? [1.25, 0.88, 1.04, 1] : 1 }}
          transition={{ duration: 0.55, ease: 'easeOut' }}>
          <Crop stage={shown} x={cropX} soil={soil} />
        </motion.div>
      )}
      {shown >= 7 && <><Twinkle x={cropX - 52} y={soil - 80} /><Twinkle x={cropX + 34} y={soil - 64} d={0.5} s={11} /></>}
      {pouring && (
        <div className="absolute" style={{ left: u(cropX - 40), top: u(soil - 26), width: u(80), height: u(30) }}>
          <Flip frames={[{ src: splash1, w: 46 }, { src: splash2, w: 62 }]} ms={150} />
        </div>
      )}

      <motion.img src={bunnyWater} alt="" draggable={false} className="pointer-events-none absolute select-none"
        style={{ left: u(BED.l + 150), top: u(soil - 72), width: u(76), transformOrigin: '20% 80%' }}
        animate={{ y: [0, -2, 0] }} transition={{ duration: 2.6, repeat: Infinity }} />

      <Img src={sign} style={{ left: u(6), top: u(120), width: u(122) }} />
      <span className="absolute flex flex-col items-center justify-center text-center font-hv" style={{ left: u(38), width: u(82), top: u(133), height: u(28), fontSize: u(10), lineHeight: 1.2, color: SIGN_INK }}>
        <span>{line1}</span><span style={{ fontSize: u(11) }}>{line2}</span>
      </span>

      <Crate total={step >= 4 || !water ? total : before.harvest_total ?? 0} incoming={incoming} />
      {onInfo && <CrateInfo open={infoOpen} onPress={onInfo} />}

      {/* 물뿌리개 — 오른쪽 위에서 한 번 날아와 멈춘 뒤 기울여 붓고 돌아간다. 물방울은 같은 상자 안 주둥이에서 나온다 */}
      {water && step < 4 && (
        <motion.div className="absolute" style={{ left: u(cropX - 22), top: u(soil - 156), width: u(108), height: u(87) }}
          initial={{ x: u(140), y: u(-90), rotate: 18, opacity: 0 }}
          animate={step === 3 ? { x: u(150), y: u(-100), rotate: 20, opacity: 0 } : { x: 0, y: 0, rotate: 0, opacity: 1 }}
          transition={step === 3 ? { duration: 0.32, ease: 'easeIn' } : { duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
          <motion.span aria-hidden className="absolute" style={{ left: 0, top: 0, width: 0, height: 0 }} initial={{ opacity: 0 }} animate={{ opacity: pouring ? 1 : 0 }} transition={{ duration: 0.14 }}>
            {step > 0 && DROPS.map((d, i) => <Drop key={i} {...d} fall={156 - 57 - 4} />)}
          </motion.span>
          <motion.div className="absolute inset-0" style={{ transformOrigin: '60% 60%' }} initial={{ rotate: 0 }} animate={{ rotate: pouring ? [0, -9, -6] : 0 }} transition={{ duration: 0.3 }}>
            {/* 두 그림을 미리 올려 두고 보이는 것만 바꾼다 — 갈아 끼우면 새 그림을 푸는 동안 잠깐 사라진다 */}
            <img src={canIdle} alt="" draggable={false} className="pointer-events-none absolute left-0 top-0 select-none" style={{ width: u(100), opacity: pouring ? 0 : 1 }} />
            <img src={canPour} alt="" draggable={false} className="pointer-events-none absolute left-0 top-0 select-none" style={{ width: u(108), opacity: pouring ? 1 : 0 }} />
          </motion.div>
        </motion.div>
      )}
    </div>
  )
}
