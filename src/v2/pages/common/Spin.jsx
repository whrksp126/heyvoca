import { motion } from 'framer-motion'
import { u } from '../home/scale'

/** 버튼 안에서 도는 고리 — 서버 답을 기다리는 동안 글자 자리에 */
export const Spin = ({ size = 24, color = 'var(--c-FFFFFF,#FFFFFF)', track = 'rgba(255,255,255,.35)' }) => (
  <motion.span aria-hidden className="block" style={{ width: u(size), height: u(size) }} animate={{ rotate: [0, 360] }} transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }}>
    <svg viewBox="0 0 24 24" style={{ width: u(size), height: u(size) }}>
      <circle cx="12" cy="12" r="9" fill="none" stroke={track} strokeWidth="4" />
      <path d="M12 3 A9 9 0 0 1 21 12" fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" />
    </svg>
  </motion.span>
)

/** 다 됐을 때 — 체크가 톡 튀어나온다 */
export const DoneCheck = ({ size = 28 }) => (
  <motion.span aria-hidden className="block" style={{ width: u(size), height: u(size) }} initial={{ scale: 0.2 }} animate={{ scale: [0.2, 1.4, 1] }} transition={{ duration: 0.3 }}>
    <svg viewBox="0 0 24 24" style={{ width: u(size), height: u(size) }}><path d="M5 12.5 L10 17.5 L19.5 7" fill="none" stroke="var(--c-FFFFFF,#FFFFFF)" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
  </motion.span>
)
