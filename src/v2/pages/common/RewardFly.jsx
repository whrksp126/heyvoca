import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { rectOf } from '../../../dom/measure'
import { feel } from '../../lib/feel'
import { outlined } from '../home/HomeParts'
import { u, padTop } from '../home/scale'
import { CountChip } from './Sheet'
import { unitPx } from '../learn/fx'
import gemIcon from '../../assets/hv/profile/ic_gem.webp'

/*
 * 받은 보석·아이템이 날아 들어가는 연출(학습 결과·선물 받기 공용) — 화면을 꽉 채운 상자 안에 둔다.
 *   가운데 작은 보석들 → 왼쪽 위 보석 칸이 미끄러져 나옴 → 하나씩 날아 들어가며 숫자가 오름 → 칸이 다시 들어감
 */
const GEM_MAX = 12 // 날아가는 보석 개수 상한(받은 개수가 더 많아도 숫자는 정확히 오른다)

export default function RewardFly({ before, n, start, onDone, icon = gemIcon, label = '보석', top = '58%', chip = null }) {
  const k = Math.min(n, GEM_MAX)
  const [phase, setPhase] = useState('wait') // wait → show → box → fly → out
  const [shown, setShown] = useState(before)
  const [vecs, setVecs] = useState(null)
  const [spot, setSpot] = useState(null) // 화면에 있는 보석 칸의 자리
  const gemRefs = useRef([])
  const gemRef = useRef(null)
  const timers = useRef([])
  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms))
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  useEffect(() => {
    if (!start) return
    setPhase('show'); feel.reward()
    later(async () => { if (chip) setSpot(await rectOf(chip.current)); setPhase('box') }, 550)
    later(async () => {
      const [b, ...rs] = await Promise.all([rectOf(gemRef.current), ...gemRefs.current.slice(0, k).map(rectOf)])
      // 자리를 못 쟀으면 보석 칸이 놓이는 왼쪽 위로
      const bx = b ? b.left + b.width / 2 : unitPx() * 40, by = b ? b.top + b.height / 2 : unitPx() * 75
      setVecs(rs.map((a) => ({ dx: bx - (a ? a.left + a.width / 2 : window.innerWidth / 2), dy: by - (a ? a.top + a.height / 2 : window.innerHeight * 0.6) })))
      setPhase('fly')
      for (let i = 0; i < k; i++) later(() => { feel.gemFly(); setShown(before + Math.round((n * (i + 1)) / k)) }, 520 + i * 75)
      later(() => setPhase('out'), 520 + k * 75 + 600)
      later(onDone, 520 + k * 75 + 900)
    }, 950)
  }, [start]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!n) return null
  const art = (w) => <motion.img ref={gemRef} key={shown} src={icon} alt="" style={{ width: u(w), height: u(w), objectFit: 'contain' }} initial={{ scale: shown === before ? 1 : spot ? 1.25 : 1.55 }} animate={{ scale: 1 }} transition={{ type: 'spring', damping: 9, stiffness: 420 }} />
  const boxIn = phase === 'box' || phase === 'fly'
  return (
    <>
      {/* 화면에 보석 칸이 있으면 바로 그 자리에 같은 칸을 밝게 겹친다 */}
      {spot && (
        <div className="pointer-events-none absolute z-[6]" style={{ right: `${window.innerWidth - spot.right}px`, top: `${spot.top}px` }}>
          <CountChip n={shown} art={art(20)} />
        </div>
      )}
      {/* 없으면 왼쪽 위 — 내 보석 칸(왼쪽에서 나왔다가 다시 들어간다) */}
      {!spot && <motion.div className="absolute z-[6] flex items-center" initial={{ x: '-140%' }} animate={{ x: boxIn ? 0 : '-140%' }} transition={{ type: 'spring', damping: 20, stiffness: 260 }}
        style={{ left: u(16), top: `${padTop(50)}`, height: u(42), padding: `0 ${u(16)} 0 ${u(8)}`, gap: u(6), borderRadius: u(21), background: 'var(--c-FFFDF8,#FFFDF8)', border: `${u(2)} solid var(--c-A9CBEF,#A9CBEF)`, boxShadow: `0 ${u(3)} 0 var(--c-8DB4DF,#8DB4DF)` }}>
        {art(28)}
        <span className="font-hv" style={{ fontSize: u(21), color: 'var(--c-2F6FB0,#2F6FB0)', minWidth: u(30) }}>{shown}</span>
      </motion.div>}
      {/* 가운데 — 받은 보석들(작게) + 개수 */}
      <div className="pointer-events-none absolute inset-x-0 z-[5] flex flex-col items-center" style={{ top }}>
        <div className="flex flex-wrap justify-center" style={{ width: u(k > 6 ? 230 : 260), gap: `${u(4)} ${u(6)}` }}>
          {Array.from({ length: k }, (_, i) => (
            <motion.img key={i} ref={(el) => { gemRefs.current[i] = el }} src={icon} alt="" draggable={false} className="select-none"
              style={{ width: u(32), filter: `drop-shadow(0 0 ${u(5)} rgba(200,230,255,.9))` }}
              initial={{ scale: 0, opacity: 0 }}
              animate={phase === 'wait' ? { scale: 0, opacity: 0 }
                : phase === 'fly' || phase === 'out' ? { x: vecs?.[i]?.dx ?? 0, y: vecs?.[i]?.dy ?? 0, scale: [1, 1.15, 0.6], opacity: [1, 1, 0] }
                  : { scale: [0, 1.3, 1], opacity: 1, y: [8, -4, 0] }}
              transition={phase === 'fly' || phase === 'out' ? { duration: 0.55, delay: i * 0.075, ease: [0.5, 0, 0.75, 0.6], opacity: { duration: 0.55, delay: i * 0.075, times: [0, 0.95, 1] } } : { duration: 0.32, delay: i * 0.04 }} />
          ))}
        </div>
        <motion.span className="font-hv" initial={{ opacity: 0, scale: 0.5 }} animate={phase === 'show' || phase === 'box' ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.8 }}
          style={{ marginTop: u(6), fontSize: u(22), ...outlined('var(--c-3E86D0,#3E86D0)', 5) }}>{label} +{n}</motion.span>
      </div>
    </>
  )
}
