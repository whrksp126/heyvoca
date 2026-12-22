// 화면 환경 — 크기·안전 영역·테마 색. 웹의 :root 변수(--u, --hv-vh, data-hv-theme)를 대신한다.
import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Dimensions, Keyboard, Platform } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { BASE, ROOT, THEMES } from './themes'

export const BASE_W = 390
export const BASE_H = 780

export const EnvCtx = createContext(null)
export const useEnv = () => useContext(EnvCtx)

export const varsOf = (theme) => ({ ...BASE, ...(THEMES[theme] || {}), ...ROOT })

const listeners = new Set()
let theme = 'cream'
export const getTheme = () => theme
export function setTheme(t) { if (!THEMES[t] || t === theme) return; theme = t; listeners.forEach((f) => f()) }

/** React 밖(계산·연출)에서 읽는 마지막 환경 */
export const current = { w: Dimensions.get('window').width, h: Dimensions.get('window').height, top: 0, bottom: 0, unit: 1 }
current.unit = Math.min(current.w / BASE_W, current.h / BASE_H)

export function EnvProvider({ children }) {
  const ins = useSafeAreaInsets()
  const [, bump] = useState(0)
  const [size, setSize] = useState({ w: current.w, h: current.h, vh: current.h }) // h: 비율 기준(키보드와 무관) · vh: 지금 보이는 높이
  const [kb, setKb] = useState(0)
  useEffect(() => {
    const ios = Platform.OS === 'ios'
    const a = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => setKb(e.endCoordinates.height))
    const b = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setKb(0))
    return () => { a.remove(); b.remove() }
  }, [])
  const later = useRef(null)
  const onSize = (w, h) => {
    clearTimeout(later.current)
    const shrunk = (s) => Math.abs(s.w - w) < 0.5 && h < s.h - 80
    setSize((s) => { const n = shrunk(s) ? { w, h: s.h, vh: h } : { w, h, vh: h }; return Math.abs(s.w - n.w) < 0.5 && Math.abs(s.h - n.h) < 0.5 && Math.abs(s.vh - n.vh) < 0.5 ? s : n })
    // 키보드 때문이 아니라 정말 창이 작아진 것(화면 나누기)이면 기준도 바꾼다
    later.current = setTimeout(() => { if (!Keyboard.isVisible()) setSize((s) => (shrunk(s) ? { w, h, vh: h } : s)) }, 500)
  }
  useEffect(() => { const f = () => bump((x) => x + 1); listeners.add(f); return () => listeners.delete(f) }, [])
  const bottom = ins.bottom
  // Android: 웹뷰 앱은 화면을 내비 바 위에서 끝냈다 — 같은 비율이 나오게 여기서도 내비 바 높이를 뺀 화면을 쓴다
  const env = useMemo(() => {
    const h = size.h
    const unit = Math.min(size.w / BASE_W, h / BASE_H)
    const e = { w: size.w, h, vh: size.vh, top: ins.top, bottom: Platform.OS === 'android' ? 0 : bottom, unit, theme, vars: { ...varsOf(theme), '--hv-vh': `${h}px` }, cache: new Map() }
    Object.assign(current, { w: e.w, h: e.h, vh: e.vh, top: e.top, bottom: e.bottom, unit })
    return e
  }, [size.w, size.h, size.vh, ins.top, bottom, theme]) // eslint-disable-line react-hooks/exhaustive-deps
  return <EnvCtx.Provider value={env}>{children({ onSize, inset: Platform.OS === 'android' ? (kb ? 0 : bottom) : kb })}</EnvCtx.Provider>
}

/** 글자 물려받기(CSS 상속)와 부모 배치 정보 */
export const INH0 = { color: '#5A3848', family: 'jua', size: 16, weight: 400, lh: 1.5, ls: 0, align: 'left', ws: 'normal', keep: false, num: false, shadow: null, stroke: null, strokeUnder: false, deco: null, gray: false, inText: false, parent: 'col' }
export const InhCtx = createContext(INH0)
export const useInh = () => useContext(InhCtx)
