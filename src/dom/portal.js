// 'react-dom' createPortal · createRoot 자리 — 화면 맨 위 층(PortalHost)에 그린다.
import React, { useEffect, useReducer, useRef } from 'react'
import { StyleSheet, View } from 'react-native'
import { INH0, InhCtx } from './env'

const nodes = new Map()
const subs = new Set()
let seq = 0
const bump = () => subs.forEach((f) => f())
const put = (id, el) => { nodes.set(id, el); bump() }
const drop = (id) => { if (nodes.delete(id)) bump() }

function Portal({ children }) {
  const id = useRef(0)
  if (!id.current) { seq += 1; id.current = seq }
  useEffect(() => { put(id.current, children) })
  useEffect(() => () => drop(id.current), [])
  return null
}
export const createPortal = (children) => <Portal>{children}</Portal>
/** showNotice·playShieldFx 처럼 React 밖에서 띄우는 것 */
export function mount(el) { seq += 1; const id = seq; put(id, el); return () => drop(id) }

export function PortalHost() {
  const [, f] = useReducer((x) => x + 1, 0)
  useEffect(() => { subs.add(f); f(); return () => subs.delete(f) }, [])
  return [...nodes].map(([id, el]) => (
    <View key={id} pointerEvents="box-none" style={StyleSheet.absoluteFill}><InhCtx.Provider value={INH0}>{el}</InhCtx.Provider></View>
  ))
}
