// AnimatePresence — 사라지는 자식을 퇴장 연출이 끝날 때까지 붙들어 둔다(mode: sync | wait).
import React, { Children, createContext, isValidElement, useEffect, useRef, useState } from 'react'

export const PresenceCtx = createContext(null)

function Item({ present, initial, onGone, children }) {
  const reg = useRef(new Map())
  const api = useRef(null)
  const goneRef = useRef(onGone)
  goneRef.current = onGone
  if (!api.current) {
    const check = () => { if ([...reg.current.values()].every(Boolean)) goneRef.current() }
    api.current = {
      register: (id) => { reg.current.set(id, false); return () => { reg.current.delete(id) } },
      complete: (id) => { if (reg.current.has(id)) reg.current.set(id, true); check() },
      check,
    }
  }
  useEffect(() => {
    if (present) { for (const k of reg.current.keys()) reg.current.set(k, false); return }
    if (!reg.current.size) goneRef.current()
  }, [present])
  const value = React.useMemo(() => ({ present, initial, register: api.current.register, complete: api.current.complete }), [present, initial])
  return <PresenceCtx.Provider value={value}>{children}</PresenceCtx.Provider>
}

export function AnimatePresence({ children, mode = 'sync', initial = true, onExitComplete }) {
  const now = Children.toArray(children).filter(isValidElement)
  const [, force] = useState(0)
  const list = useRef(null) // [{ key, el, present }]
  const first = useRef(true)
  if (list.current === null) list.current = now.map((el) => ({ key: el.key, el, present: true, init: initial }))
  else {
    const keys = new Set(now.map((e) => e.key))
    const prev = list.current
    const next = []
    // 떠나는 것은 제자리에 두고, 새 것은 그 뒤에
    const leaving = prev.filter((p) => !keys.has(p.key)).map((p) => ({ ...p, present: false }))
    const byKey = new Map(prev.map((p) => [p.key, p]))
    if (mode === 'wait' && leaving.length) next.push(...leaving)
    else {
      now.forEach((el) => { const o = byKey.get(el.key); next.push({ key: el.key, el, present: true, init: o ? o.init : true }) })
      leaving.forEach((l) => { const at = prev.findIndex((p) => p.key === l.key); next.splice(Math.min(at, next.length), 0, l) })
    }
    list.current = next
  }
  useEffect(() => { first.current = false }, [])
  return list.current.map((it) => (
    <Item key={it.key} present={it.present} initial={it.init} onGone={() => {
      if (!list.current.some((x) => x.key === it.key && !x.present)) return
      list.current = list.current.filter((x) => x.key !== it.key)
      if (!list.current.some((x) => !x.present)) onExitComplete?.()
      force((x) => x + 1)
    }}>{it.el}</Item>
  ))
}
