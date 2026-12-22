// svg 안쪽 도형 — 색 변수(var(--c-…))와 currentColor 를 풀어 react-native-svg 로 그린다.
import React from 'react'
import * as S from 'react-native-svg'
import { color, gradient, px } from './css'
import { useEnv, useInh } from './env'

const MAP = { path: S.Path, rect: S.Rect, circle: S.Circle, ellipse: S.Ellipse, line: S.Line, polygon: S.Polygon, polyline: S.Polyline, g: S.G, defs: S.Defs, clipPath: S.ClipPath, text: S.Text, linearGradient: S.LinearGradient, radialGradient: S.RadialGradient, stop: S.Stop, use: S.Use, mask: S.Mask }
export const SVG_TAGS = Object.keys(MAP)

function shape(tag) {
  const C = MAP[tag]
  const F = ({ style, className, children, ...p }) => { // eslint-disable-line no-unused-vars
    const env = useEnv(); const inh = useInh()
    const q = { ...p, ...(style || {}) }
    const c = (v) => (v === 'currentColor' ? color(inh.color, env, inh.gray) : color(v, env, inh.gray))
    for (const k of ['fill', 'stroke', 'stopColor']) if (typeof q[k] === 'string' && q[k] !== 'none' && !q[k].startsWith('url')) q[k] = c(q[k])
    for (const k of ['fontSize', 'strokeWidth', 'strokeDasharray', 'opacity']) if (typeof q[k] === 'string' && /u|em/.test(q[k])) q[k] = px(q[k], env)
    if (tag === 'text') { q.fontFamily = 'Jua-Regular'; q.fontWeight = undefined }
    return <C {...q}>{children}</C>
  }
  F.__svg = true
  F.displayName = `svg.${tag}`
  return F
}
export const shapes = Object.fromEntries(SVG_TAGS.map((t) => [t, shape(t)]))

const pt = (r, deg) => [50 + r * Math.sin((deg * Math.PI) / 180), 50 - r * Math.cos((deg * Math.PI) / 180)]
const op = (c) => { const m = /rgba?\(([^)]+)\)/.exec(c); if (!m) return [c, 1]; const p = m[1].split(',').map((x) => x.trim()); return [`rgb(${p[0]},${p[1]},${p[2]})`, p[3] === undefined ? 1 : +p[3]] }

let seq = 0
/** 배경 그라디언트 — 상자를 가득 채운다. mask 가 있으면(방사형 가림) 색 끝을 그만큼 흐린다 */
export function GradientFill({ css, mask, env }) {
  const id = React.useRef(null)
  if (!id.current) { seq += 1; id.current = `g${seq}` }
  const g = gradient(css, env)
  if (!g) return null
  const box = { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }
  const R = 70.71 // 정사각형의 farthest-corner(가로 100 기준)
  if (g.kind === 'conic') {
    const s = g.seg[0]; const period = g.seg[g.seg.length - 1].to || 24
    const [c, o] = op(s.color)
    const m = mask ? gradient(mask, env) : null
    const a = m ? m.stops[0][1] : 1, b = m ? m.stops[m.stops.length - 1][1] : 1
    const w = []
    for (let d = 0; d < 360 - 0.1; d += period) { const p1 = pt(R, d), p2 = pt(R, d + (s.to - s.from)); w.push(`M50 50 L${p1[0]} ${p1[1]} L${p2[0]} ${p2[1]} Z`) }
    return (
      <S.Svg style={box} width="100%" height="100%" viewBox="0 0 100 100" pointerEvents="none">
        <S.Defs><S.RadialGradient id={id.current} cx="50" cy="50" r={R} gradientUnits="userSpaceOnUse">
          <S.Stop offset={a} stopColor={c} stopOpacity={o} /><S.Stop offset={b} stopColor={c} stopOpacity={0} />
        </S.RadialGradient></S.Defs>
        <S.Path d={w.join(' ')} fill={`url(#${id.current})`} />
      </S.Svg>
    )
  }
  const stops = g.stops.map(([c, at], i) => { const [cc, o] = op(c); return <S.Stop key={i} offset={at} stopColor={cc} stopOpacity={o} /> })
  if (g.kind === 'radial') {
    return (
      <S.Svg style={box} width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" pointerEvents="none">
        <S.Defs><S.RadialGradient id={id.current} cx="50" cy="50" r={R} gradientUnits="userSpaceOnUse">{stops}</S.RadialGradient></S.Defs>
        <S.Rect x="0" y="0" width="100" height="100" fill={`url(#${id.current})`} />
      </S.Svg>
    )
  }
  const [x2, y2] = /right/.test(g.dir) ? [1, 0] : [0, 1]
  return (
    <S.Svg style={box} width="100%" height="100%" pointerEvents="none">
      <S.Defs><S.LinearGradient id={id.current} x1="0" y1="0" x2={x2} y2={y2}>{stops}</S.LinearGradient></S.Defs>
      <S.Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id.current})`} />
    </S.Svg>
  )
}
export const SvgRoot = S.Svg
