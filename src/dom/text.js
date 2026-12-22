// 글자 — 웹의 줄 높이·자간·외곽선(-webkit-text-stroke + paint-order)·그림자·낱말 단위 줄바꿈을 그대로 낸다.
import React, { isValidElement } from 'react'
import { Platform, Text, View } from 'react-native'
import { InhCtx, useEnv } from './env'
import { border, color, shadows } from './css'

const BODY = (w) => (w >= 650 ? 'Pretendard-Bold' : w >= 550 ? 'Pretendard-SemiBold' : w >= 450 ? 'Pretendard-Medium' : 'Pretendard-Regular')
export const familyOf = (i) => (i.family === 'body' ? BODY(i.weight) : 'Jua-Regular')

const WJ = '\u2060'
const HANGUL = /([\uac00-\ud7a3\u3131-\u318e0-9A-Za-z.,!?~%'’)])(?=[\uac00-\ud7a3])/g
export function fixString(s, i) {
  let t = String(s)
  if (i.ws !== 'pre-line' && i.ws !== 'pre-wrap' && i.ws !== 'pre') t = t.replace(/[ \t\n\r]+/g, ' ')
  // Android 는 한글을 글자마다 끊는다 — 낱말 안에 '붙임' 문자를 넣어 웹의 keep-all 처럼
  if (i.keep && Platform.OS === 'android') t = t.replace(HANGUL, `$1${WJ}`)
  return t
}

export function textStyle(i, env) {
  const st = {
    color: color(i.color, env, i.gray), fontFamily: familyOf(i), fontSize: i.size, textAlign: i.align,
    lineHeight: typeof i.lh === 'number' ? i.size * i.lh : i.lh.px, includeFontPadding: false,
  }
  if (i.ls) st.letterSpacing = i.ls
  if (i.num) st.fontVariant = ['tabular-nums']
  if (i.deco) st.textDecorationLine = i.deco
  if (i.shadow) { const s = shadows(i.shadow, env)[0]; if (s) { st.textShadowColor = s.color; st.textShadowOffset = { width: s.x, height: s.y }; st.textShadowRadius = Math.max(s.blur / 2, 0.1) } }
  // 흐린 글자(filter: blur) — 글자는 비우고 번진 그림자만 남긴다
  if (i.blur) { st.textShadowColor = rgba0(st.color, 0.9); st.textShadowOffset = { width: 0, height: 0 }; st.textShadowRadius = Math.min(25, i.blur * 1.2); st.color = rgba0(st.color, 0) }
  return st
}
const rgba0 = (c, a) => { const m = /^#(..)(..)(..)/.exec(c); if (m) return `rgba(${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)},${a})`; const n = String(c).match(/[\d.]+/g) || [90, 60, 50]; return `rgba(${n[0]},${n[1]},${n[2]},${a})` }

const nodes = (list, i) => list.map((n) => (typeof n === 'string' || typeof n === 'number' ? fixString(n, i) : n))

/** 문자열이 이어진 한 덩어리 글자 */
export function TextRun({ list, inh, style, ellipsis }) {
  const env = useEnv()
  const st = textStyle(inh, env)
  const nowrap = inh.ws === 'nowrap'
  const props = { allowFontScaling: false, numberOfLines: nowrap ? 1 : inh.clamp || undefined, ellipsizeMode: ellipsis || inh.clamp ? 'tail' : 'clip', lineBreakStrategyIOS: inh.keep ? 'hangul-word' : undefined, suppressHighlighting: true }
  const body = (over) => {
    const i = { ...inh, inText: true, ...over }
    const onlyStr = list.every((n) => !isValidElement(n))
    return onlyStr ? nodes(list, i) : <InhCtx.Provider value={i}>{nodes(list, i)}</InhCtx.Provider>
  }
  const shrink = inh.parent === 'row' ? { flexShrink: nowrap && !ellipsis ? 0 : 1 } : null
  if (inh.stroke) {
    const b = border(`${inh.stroke} solid`, env)
    const r = b.w / 2
    if (r > 0.2) {
      const n = r > 2.2 ? 16 : 12
      const sc = color(b.color, env, inh.gray)
      const under = inh.strokeUnder
      const flat = { ...st, color: sc, textShadowColor: undefined, textShadowOffset: undefined, textShadowRadius: undefined }
      return (
        <View style={[shrink, style]} pointerEvents="none"><View>
          {inh.shadow && (() => { const s = shadows(inh.shadow, env)[0]; return Array.from({ length: 8 }, (_, k) => { const a = (k / 8) * Math.PI * 2; const dx = s.x + Math.cos(a) * r, dy = s.y + Math.sin(a) * r; return <Text key={`s${k}`} {...props} style={[flat, { color: s.color, position: 'absolute', left: dx, right: -dx, top: dy, opacity: k ? 0.35 : 1 }]}>{body({ color: s.color, flat: true })}</Text> }) })()}
          {Array.from({ length: n }, (_, k) => {
            const a = (k / n) * Math.PI * 2; const dx = Math.cos(a) * r, dy = Math.sin(a) * r
            return <Text key={k} {...props} aria-hidden importantForAccessibility="no" style={[flat, { position: 'absolute', left: dx, right: -dx, top: dy }]}>{body({ color: b.color, flat: true })}</Text>
          })}
          <Text {...props} style={[st, { textShadowColor: undefined }, !under && r > 0.5 && { color: st.color }]}>{body()}</Text>
        </View></View>
      )
    }
  }
  return <Text {...props} style={[st, shrink, style]}>{body()}</Text>
}
