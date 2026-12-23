// 키보드 판 — 손가락을 판 하나가 모두 받고, 어느 키 위인지는 자리로 찾는다.
//   키마다 따로 받으면 (1) 눌린 모습으로 바뀌며 안쪽 뷰가 갈리는 순간 '손 뗌'이 사라져 키가 눌린 채 남고
//   (2) Android 는 두 번째 손가락을 첫 손가락의 키로 보내 빠르게 칠 때 글자가 틀린다.
import React, { createContext, useContext, useEffect, useMemo, useRef } from 'react'
import { AppState, View } from 'react-native'

const Ctx = createContext(null)
const pt = (n) => ({ clientX: n.pageX, clientY: n.pageY })

export function KeyArea({ children }) {
  const box = useRef(null)
  const api = useMemo(() => {
    const keys = new Set() // { ref, rect, on }
    const held = new Map() // 손가락 번호 → 키
    const measure = (k) => { if (box.current && k.ref.current?.measureLayout) k.ref.current.measureLayout(box.current, (x, y, w, h) => { k.rect = { x, y, w, h } }, () => {}) }
    // 키 사이 틈을 눌러도 가장 가까운 키로
    const find = (x, y) => {
      let best = null, bd = 14
      for (const k of keys) {
        const r = k.rect
        if (!r) continue
        const dx = Math.max(r.x - x, 0, x - r.x - r.w), dy = Math.max(r.y - y, 0, y - r.y - r.h)
        const d = Math.hypot(dx, dy)
        if (d < bd) { bd = d; best = k; if (!d) break }
      }
      return best
    }
    const drop = (id, how, e) => { const k = held.get(id); if (!k) return; held.delete(id); k.on.current[how]?.(e) }
    const clear = () => { for (const id of [...held.keys()]) drop(id, 'cancel') }
    // 판에서 이미 떨어진 손가락이 눌린 채 남아 있으면 놓아 준다
    const sweep = (n) => { if (!n.touches) return; const alive = new Set(n.touches.map((t) => t.identifier)); for (const id of [...held.keys()]) if (!alive.has(id)) drop(id, 'cancel') }
    return {
      add: (k) => { keys.add(k); return () => { keys.delete(k); for (const [id, v] of held) if (v === k) held.delete(id) } },
      measure, clear, all: () => keys.forEach(measure),
      touch: {
        onTouchStart: (e) => { const n = e.nativeEvent; sweep(n); drop(n.identifier, 'cancel'); const k = find(n.locationX, n.locationY); if (k) { held.set(n.identifier, k); k.on.current.down?.(pt(n)) } },
        onTouchMove: (e) => { const n = e.nativeEvent; held.get(n.identifier)?.on.current.move?.(pt(n)) },
        onTouchEnd: (e) => { const n = e.nativeEvent; drop(n.identifier, 'up', pt(n)); sweep(n) },
        onTouchCancel: () => clear(),
      },
    }
  }, [])
  useEffect(() => { const s = AppState.addEventListener('change', (v) => { if (v !== 'active') api.clear() }); return () => { s.remove(); api.clear() } }, [api])
  return (
    <View ref={box} collapsable={false} pointerEvents="box-only" onLayout={() => api.all()} onStartShouldSetResponder={() => true} onResponderTerminationRequest={() => false} {...api.touch}>
      <Ctx.Provider value={api}>{children}</Ctx.Provider>
    </View>
  )
}

/** 키 하나 — ref 를 키 상자에 달고, 누름·움직임·뗌·취소를 받는다 */
export function useKey(on) {
  const api = useContext(Ctx)
  const ref = useRef(null)
  const cur = useRef(on)
  cur.current = on
  const k = useRef(null)
  if (!k.current) k.current = { ref, on: cur, rect: null }
  useEffect(() => api.add(k.current), [api])
  return { ref, onLayout: () => api.measure(k.current) }
}
