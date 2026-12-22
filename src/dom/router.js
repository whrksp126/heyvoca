// 'react-router-dom' 자리 — v2 가 쓰는 부분만(주소는 web.js 의 메모리 기록)
import React, { Children, useEffect, useMemo, useReducer } from 'react'
import { URLSearchParams, onRoute, window } from './web'

export function useLocation() {
  const [, bump] = useReducer((x) => x + 1, 0)
  useEffect(() => onRoute(bump), [])
  const { pathname, search } = window.location; const state = window.history.state
  const st = state && state.usr !== undefined ? state.usr : null
  return useMemo(() => ({ pathname, search, state: st }), [pathname, search, st])
}
const navigate = (to, opt = {}) => {
  if (typeof to === 'number') { window.history.go(to); return }
  const st = { usr: opt.state ?? null }
  if (opt.replace) window.history.replaceState(st, '', to)
  else window.history.pushState(st, '', to)
}
export const useNavigate = () => navigate
export function useSearchParams() { const { search } = useLocation(); return [useMemo(() => new URLSearchParams(search), [search]), () => {}] }
export const Route = () => null
export function Routes({ children }) {
  const { pathname } = useLocation()
  const path = pathname.replace(/(.)\/$/, '$1')
  for (const r of Children.toArray(children)) {
    const p = r.props.path
    if (p === path || (p.endsWith('/*') && path.startsWith(p.slice(0, -2)))) return <React.Fragment key={p}>{r.props.element}</React.Fragment>
  }
  return null
}
export function Navigate({ to, replace }) { useEffect(() => { navigate(to, { replace }) }, [to, replace]); return null }
