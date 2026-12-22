// CSS 값 해석기 — 웹 v2 의 길이·색·그림자 문자열을 네이티브 값으로 바꾼다.
// u(n) 은 'Nu' 토큰이고, 그릴 때 화면 단위(env.unit)를 곱한다(웹의 --u 와 같은 계산).

export const num = (v) => typeof v === 'number'

/** 괄호를 지키며 나눈다 */
export function splitTop(s, sep) {
  const out = []; let d = 0, cur = ''
  for (let i = 0; i < s.length; i += 1) {
    const c = s[i]
    if (c === '(') d += 1
    if (c === ')') d -= 1
    if (d === 0 && (sep === ' ' ? /\s/.test(c) : c === sep)) { if (cur.trim()) out.push(cur.trim()); cur = '' } else cur += c
  }
  if (cur.trim()) out.push(cur.trim())
  return out
}

/** var(--x, 기본값) 을 실제 값으로 */
export function subVars(s, vars) {
  if (typeof s !== 'string' || s.indexOf('var(') < 0) return s
  let out = s, guard = 0
  while (guard < 20) {
    const i = out.lastIndexOf('var(')
    if (i < 0) break
    let d = 0, j = i + 3
    for (; j < out.length; j += 1) { if (out[j] === '(') d += 1; if (out[j] === ')') { d -= 1; if (!d) break } }
    const body = out.slice(i + 4, j)
    const c = body.indexOf(',')
    const name = (c < 0 ? body : body.slice(0, c)).trim()
    const fb = c < 0 ? '' : body.slice(c + 1).trim()
    const v = vars[name]
    out = out.slice(0, i) + (v !== undefined ? v : fb) + out.slice(j + 1)
    guard += 1
  }
  return out
}

const UNIT = (n, unit, env, fs) => {
  switch (unit) {
    case 'u': return { px: n * env.unit, pct: 0 }
    case '%': return { px: 0, pct: n }
    case 'vw': return { px: (n * env.w) / 100, pct: 0 }
    case 'vh': case 'dvh': case 'svh': case 'lvh': return { px: (n * (env.vh ?? env.h)) / 100, pct: 0 }
    case 'rem': return { px: n * 16, pct: 0 }
    case 'em': return { px: n * (fs || 16), pct: 0 }
    default: return { px: n, pct: 0 }
  }
}

/** 길이 식 → { px, pct } (calc·min·max·단위 u/px/%/vw/dvh/em). 모르면 null */
export function evalLen(src, env, fs) {
  if (num(src)) return { px: src, pct: 0 }
  if (typeof src !== 'string') return null
  const s = subVars(src, env.vars).replace(/env\(safe-area-inset-top\)/g, `${env.top}px`).replace(/env\(safe-area-inset-bottom\)/g, `${env.bottom}px`).trim()
  let i = 0
  const ws = () => { while (s[i] === ' ') i += 1 }
  const add = (a, b, k) => ({ px: a.px + k * b.px, pct: a.pct + k * b.pct })
  function expr() {
    let a = term(); if (!a) return null
    for (;;) {
      ws(); const c = s[i]
      if (c === '+' || c === '-') { i += 1; const b = term(); if (!b) return null; a = add(a, b, c === '+' ? 1 : -1) } else return a
    }
  }
  function term() {
    let a = factor(); if (!a) return null
    for (;;) {
      ws(); const c = s[i]
      if (c === '*' || c === '/') {
        i += 1; const b = factor(); if (!b) return null
        if (c === '*') { const [v, k] = b.raw !== undefined ? [a, b.raw] : [b, a.raw ?? a.px]; a = { px: v.px * k, pct: v.pct * k } } else a = { px: a.px / b.px, pct: a.pct / b.px }
      } else return a
    }
  }
  function factor() {
    ws()
    const m = /^(calc|min|max)\(/.exec(s.slice(i))
    if (m) {
      i += m[0].length
      const list = []
      for (;;) { const e = expr(); if (!e) return null; list.push(e); ws(); if (s[i] === ',') { i += 1; continue } break }
      if (s[i] !== ')') return null
      i += 1
      if (m[1] === 'calc') return list[0]
      const pick = m[1] === 'min' ? Math.min : Math.max
      return { px: pick(...list.map((x) => x.px)), pct: list[0].pct }
    }
    if (s[i] === '(') { i += 1; const e = expr(); ws(); if (s[i] !== ')') return null; i += 1; return e }
    const n = /^[-+]?(\d+\.?\d*|\.\d+)(e-?\d+)?([a-z%]*)/i.exec(s.slice(i))
    if (!n) return null
    i += n[0].length
    const v = UNIT(parseFloat(n[1] + (n[2] || '')) * (n[0][0] === '-' ? -1 : 1), n[3], env, fs)
    if (!n[3]) v.raw = v.px
    return v
  }
  const r = expr()
  ws()
  return r && i >= s.length ? r : null
}

/** 길이 → RN 값(숫자 또는 'N%'). auto 는 그대로 */
export function len(v, env, fs) {
  if (num(v)) return v
  if (v === undefined || v === null || v === '') return undefined
  if (v === 'auto') return 'auto'
  if (v === 'none' || v === 'max-content' || v === 'fit-content' || v === 'min-content') return undefined
  const c = env.cache; const k = fs ? `${v}|${fs}` : v
  if (c.has(k)) return c.get(k)
  const r = evalLen(v, env, fs)
  const out = !r ? undefined : r.pct ? (r.px ? { pct: r.pct, px: r.px } : `${r.pct}%`) : r.px
  c.set(k, out)
  return out
}
export const px = (v, env, fs) => { const r = len(v, env, fs); return num(r) ? r : 0 }

const HEX = /^#([0-9a-f]{3,8})$/i
export function rgba(c) {
  if (!c) return null
  const m = HEX.exec(c)
  if (m) {
    let h = m[1]
    if (h.length <= 4) h = h.split('').map((x) => x + x).join('')
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), h.length > 6 ? parseInt(h.slice(6, 8), 16) / 255 : 1]
  }
  const f = /^rgba?\(([^)]+)\)$/.exec(c)
  if (f) { const p = f[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat); return [p[0], p[1], p[2], p[3] ?? 1] }
  if (c === 'transparent') return [0, 0, 0, 0]
  if (c === 'white') return [255, 255, 255, 1]
  if (c === 'black') return [0, 0, 0, 1]
  return null
}
/** 색 문자열 → RN 색. gray 면 흑백으로 */
export function color(v, env, gray) {
  if (v === undefined || v === null) return undefined
  const s = subVars(String(v), env.vars).trim()
  if (!gray) return s
  const c = rgba(s)
  if (!c) return s
  const g = Math.round(c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722)
  return `rgba(${g},${g},${g},${c[3]})`
}

const COLOR_RE = /(#[0-9a-f]{3,8}|rgba?\([^)]*\)|transparent|white|black)/i
/** box-shadow → [{ inset, x, y, blur, spread, color }] */
export function shadows(v, env) {
  if (!v || v === 'none') return []
  return splitTop(subVars(v, env.vars), ',').map((one) => {
    const col = (COLOR_RE.exec(one) || ['', 'rgba(0,0,0,.2)'])[1]
    const rest = splitTop(one.replace(COLOR_RE, ' ').replace(/\binset\b/, ' '), ' ').map((x) => px(x, env))
    return { inset: /\binset\b/.test(one), x: rest[0] || 0, y: rest[1] || 0, blur: rest[2] || 0, spread: rest[3] || 0, color: col }
  })
}

/** 'top right bottom left' 줄임 표기 */
export function box4(v, env, fs) {
  if (num(v)) return [v, v, v, v]
  const p = splitTop(String(v), ' ').map((x) => len(x, env, fs))
  return [p[0], p[1] ?? p[0], p[2] ?? p[0], p[3] ?? p[1] ?? p[0]]
}

/** '2px solid #abc' */
export function border(v, env) {
  if (!v || v === 'none' || v === 0) return { w: 0 }
  const s = subVars(String(v), env.vars)
  const col = (COLOR_RE.exec(s) || [])[1]
  const parts = splitTop(s.replace(COLOR_RE, ' '), ' ')
  const st = parts.find((x) => /^(solid|dashed|dotted)$/.test(x)) || 'solid'
  const w = parts.find((x) => /\d/.test(x))
  return { w: w ? px(w, env) : 0, style: st, color: col }
}

/** transform 문자열 → 값 */
export function transform(v, env) {
  const out = []
  if (!v || v === 'none') return out
  for (const m of v.matchAll(/(\w+)\(((?:[^()]|\((?:[^()]|\([^()]*\))*\))*)\)/g)) {
    const a = splitTop(m[2], ',')
    const L = (x) => { const r = evalLen(x, env); return r || { px: 0, pct: 0 } }
    const deg = (x) => (String(x).endsWith('rad') ? (parseFloat(x) * 180) / Math.PI : parseFloat(x))
    switch (m[1]) {
      case 'translate': out.push(['x', L(a[0])], ['y', L(a[1] || '0')]); break
      case 'translate3d': out.push(['x', L(a[0])], ['y', L(a[1])]); break
      case 'translateX': out.push(['x', L(a[0])]); break
      case 'translateY': out.push(['y', L(a[0])]); break
      case 'scale': if (a[1]) out.push(['scaleX', +a[0]], ['scaleY', +a[1]]); else out.push(['scale', +a[0]]); break
      case 'scaleX': out.push(['scaleX', +a[0]]); break
      case 'scaleY': out.push(['scaleY', +a[0]]); break
      case 'rotate': out.push(['rotate', deg(a[0])]); break
      default: break
    }
  }
  return out
}

/** 그라디언트 문자열 → { kind, angle|circle, stops:[[color, 0..1]] } */
export function gradient(v, env) {
  const s = subVars(v, env.vars).trim()
  const m = /^(repeating-)?(linear|radial|conic)-gradient\((.*)\)$/s.exec(s)
  if (!m) return null
  const args = splitTop(m[3], ',')
  let dir = 'to bottom'
  if (!COLOR_RE.test(args[0]) || /^(to |circle|\d+deg)/.test(args[0])) dir = args.shift()
  if (m[2] === 'conic') {
    const deg = (x) => parseFloat(x)
    const seg = args.map((a) => { const p = splitTop(a, ' '); return { color: p[0], from: deg(p[1]), to: deg(p[2]) } })
    return { kind: 'conic', seg }
  }
  const stops = args.map((a) => { const p = splitTop(a, ' '); return [p[0], p[1] !== undefined ? parseFloat(p[1]) / 100 : null] })
  if (stops[0][1] === null) stops[0][1] = 0
  if (stops[stops.length - 1][1] === null) stops[stops.length - 1][1] = 1
  for (let i = 1; i < stops.length; i += 1) if (stops[i][1] === null) stops[i][1] = i / (stops.length - 1)
  return { kind: m[2], dir, stops }
}

/** filter 문자열 → { gray, opacity, dark, blur, drop } */
export function filter(v, env) {
  const o = {}
  if (!v || v === 'none') return o
  for (const m of subVars(v, env.vars).matchAll(/([\w-]+)\(((?:[^()]|\([^()]*\))*)\)/g)) {
    if (m[1] === 'grayscale') o.gray = parseFloat(m[2] || '1') >= 0.5
    else if (m[1] === 'opacity') o.opacity = parseFloat(m[2])
    else if (m[1] === 'brightness') o.dark = parseFloat(m[2])
    else if (m[1] === 'blur') o.blur = px(m[2], env)
    else if (m[1] === 'drop-shadow') [o.drop] = shadows(m[2], env)
  }
  return o
}
