import { u } from '../home/scale'
import { eyesOn, lookOf, placeOn } from './avatars'

const DARK = 'var(--c-6B4632,#6B4632)'
/** 안경(화가 동그란 테 · 선글라스) — 얼굴마다 잰 눈 높이에 맞춰 얹는다 */
const EYEWEAR = {
  round: { w: 0.62, art: (
    <>
      <circle cx="26" cy="20" r="15" fill="rgba(255,255,255,.25)" stroke={DARK} strokeWidth="4.5" />
      <circle cx="74" cy="20" r="15" fill="rgba(255,255,255,.25)" stroke={DARK} strokeWidth="4.5" />
      <path d="M41 18 Q50 12 59 18" fill="none" stroke={DARK} strokeWidth="4.5" strokeLinecap="round" />
    </>
  ) },
  sun: { w: 0.68, art: (
    <>
      <path d="M3 7 H97" stroke="#4A2C20" strokeWidth="6" strokeLinecap="round" />
      <path d="M7 7 H45 C46 24 41 34 27 34 C12 34 7 24 7 7 Z" fill="#6A3F2E" stroke="#4A2C20" strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M55 7 H93 C93 24 88 34 73 34 C59 34 54 24 55 7 Z" fill="#6A3F2E" stroke="#4A2C20" strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M20 10 L13 25 M29 10 L19 30" stroke="#D9BFB2" strokeWidth="4" strokeLinecap="round" />
      <path d="M68 10 L61 25 M77 10 L67 30" stroke="#D9BFB2" strokeWidth="4" strokeLinecap="round" />
    </>
  ) },
}
const Eyewear = ({ face, kind }) => {
  const e = EYEWEAR[kind]
  const g = eyesOn(face, e.w)
  return (
    <svg viewBox="0 0 100 40" aria-hidden className="absolute" style={{ left: `${(g.cx - g.w / 2) * 100}%`, width: `${g.w * 100}%`, top: `${g.top * 100}%`, transform: g.rot ? `rotate(${g.rot}deg)` : undefined }}>{e.art}</svg>
  )
}

/** 얼굴 + 코스튬 소품을 한 상자에 겹친다(얼굴 그림 비율 196:236) */
export function AvatarLook({ avatar, costume, width = '84%', style }) {
  const { face, costume: c } = lookOf(avatar, costume)
  return (
    <span className="relative block" style={{ width, aspectRatio: '196 / 236', ...style }}>
      <img src={face.src} alt="" draggable={false} className="pointer-events-none absolute inset-0 h-full w-full select-none object-contain object-bottom" />
      {c?.eyewear && <Eyewear face={face} kind={c.eyewear} />}
      {c?.parts.map((part, i) => {
        const p = placeOn(face, part)
        return (
          <img key={i} src={part.src} alt="" draggable={false} className="pointer-events-none absolute select-none"
            style={{ width: `${p.w * 100}%`, left: `${(p.cx - p.w / 2) * 100}%`, bottom: `${(1 - p.bottom) * 100}%`, transform: p.rot ? `rotate(${p.rot}deg)` : undefined, transformOrigin: '50% 100%' }} />
        )
      })}
    </span>
  )
}

/**
 * 아바타 그림 + 프레임 — 프로필·시트 공용. 버튼이 아니라 액자라서 두께(아래 받침) 없이 평평하게:
 * 바깥 색 띠(가는 진한 테) → 밝은 안쪽 테 → 그림 바탕.
 */
export default function AvatarFrame({ avatar, costume, frame, size = 78, radius }) {
  const { face } = lookOf(avatar, costume)
  const r = radius ?? size * 0.2
  const band = size * 0.085
  return (
    <span className="relative block shrink-0" style={{ width: u(size), height: u(size), padding: u(band), borderRadius: u(r), background: frame.edge, border: `${u(1.5)} solid ${frame.base}` }}>
      <span className="relative flex h-full w-full items-end justify-center overflow-hidden"
        style={{ borderRadius: u(r * 0.62), background: face.bg, border: `${u(Math.max(2, size * 0.03))} solid ${frame.inner}`, boxShadow: `0 0 0 ${u(1.2)} ${frame.base}` }}>
        <AvatarLook avatar={avatar} costume={costume} style={{ marginBottom: '-3%' }} />
      </span>
    </span>
  )
}
