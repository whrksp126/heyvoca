import { useEffect, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import sheet from '../../assets/hv/entry/loading_walk.webp'

/** 로딩 토끼 걷기 — 6프레임 스프라이트 띠(한 바퀴 0.66초) */
export default function Walk({ style }) {
  const still = useReducedMotion()
  const [f, setF] = useState(0)
  useEffect(() => {
    if (still) return undefined
    const t = setInterval(() => setF((x) => (x + 1) % 6), 110)
    return () => clearInterval(t)
  }, [still])
  return <div aria-hidden className="pointer-events-none relative" style={{ aspectRatio: '278 / 440', backgroundImage: `url(${sheet})`, backgroundSize: '600% 100%', backgroundPosition: `${f * 20}% 0%`, backgroundRepeat: 'no-repeat', ...style }} />
}
