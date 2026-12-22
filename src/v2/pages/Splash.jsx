import { useEffect } from 'react'
import '../styles/themes.css'
import { motion, useReducedMotion } from 'framer-motion'
import Walk from './common/Walk'
import { pushStatusBarOverride } from '../../webutils/statusBarManager'
import Backdrop from './home/Backdrop'
import { u, UNIT_STYLE, padBot } from './home/scale'
import '../styles/tokens.css'

const INK = 'var(--c-5B3A30,#5B3A30)'
const SUB = 'var(--c-9C8574,#9C8574)'

/**
 * 웹 데이터 로딩 스플래시 — 앱 시작 스플래시(회사 로고 그리기)가 끝난 뒤 이어서 나온다.
 * 걷는 토끼 · 진행 바 · 지금 단계만 보여 준다(로고는 2026-12-22 뺐다).
 *   message: 지금 하는 단계(실제 작업 이름)
 *   detail: 그 아래 작은 줄 — 지금 받는 그림 수·받은 파일 이름 등 실제 진행
 */
export default function Splash({ message = '', detail = '' }) {
  const still = useReducedMotion()
  // 배경이 늘 밝은 크림이라 상태 표시줄 글자는 진하게 — 휴대폰이 다크 모드여도 시간·배터리가 보이게
  useEffect(() => pushStatusBarOverride(document.documentElement.dataset.hvTheme === 'night' ? 'light-content' : 'dark-content'), [])
  return (
    <div className="fixed inset-0 z-[9999] flex flex-col items-center overflow-hidden font-hv" style={{ ...UNIT_STYLE, background: 'var(--hv-page)', color: INK }}>
      <Backdrop />
      <div style={{ flex: 1 }} />

      <Walk style={{ height: u(180) }} />

      <div style={{ flex: 1 }} />

      {/* 진행 바 — 채워지는 바가 아니라 '진행 중'을 보여 주는 움직이는 바 + 지금 하는 일(짧게 자주 바뀐다) */}
      <div className="relative flex flex-col items-stretch" style={{ width: u(280), marginBottom: `${padBot(64)}` }}>
        <div className="flex items-end" style={{ marginBottom: u(8), height: u(18) }}>
          <motion.span key={message.replace(/[\d/()]|남은|개/g, '')} className="hv-body break-keep" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, ease: "easeOut" }} style={{ fontSize: u(14), fontWeight: 600, color: INK }}>{message}</motion.span>
        </div>
        <div className="relative overflow-hidden" style={{ height: u(12), borderRadius: u(6), background: 'var(--c-EFE3D1,#EFE3D1)', boxShadow: `inset 0 ${u(1.5)} 0 rgba(120,85,55,.10)` }}>
          <motion.div className="absolute inset-y-0" initial={false} animate={still ? { left: '31%' } : { left: ['-40%', '102%'] }} transition={{ duration: 1.3, ease: 'easeInOut', repeat: still ? 0 : Infinity }} style={{ width: '38%', borderRadius: u(6), background: 'var(--c-FD9F76,#FD9F76)' }} />
        </div>
        <div className="hv-body truncate" style={{ height: u(42), paddingTop: u(8), fontSize: u(11.5), color: SUB }}>{detail}</div>
      </div>
    </div>
  )
}
