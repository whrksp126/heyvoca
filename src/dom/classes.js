// className(웹 v2 가 쓰는 Tailwind 일부) → CSS 스타일 객체. 결과는 웹 뜻 그대로이고, 네이티브 변환은 box.js 가 한다.
const HV = { bg: '--hv-bg', sheet: '--hv-sheet', card: '--hv-card', line: '--hv-line', ink: '--hv-ink', 'ink-2': '--hv-ink-2', 'ink-3': '--hv-ink-3', icon: '--hv-icon', dim: '--hv-dim', outline: '--hv-outline',
  'pink-face': '--hv-pink-face', 'pink-edge': '--hv-pink-edge', 'soft-face': '--hv-soft-face', 'soft-edge': '--hv-soft-edge', carrot: '--hv-carrot', good: '--hv-good', bad: '--hv-bad' }
const NAMED = { white: '#ffffff', black: '#000000', transparent: 'transparent', 'gray-200': '#e5e7eb', 'gray-400': '#9ca3af' }
function col(t) {
  let [n, a] = t.split('/')
  let c
  if (n.startsWith('[')) c = n.slice(1, -1).replace(/_/g, ' ')
  else if (n.startsWith('hv-')) c = `var(${HV[n.slice(3)]})`
  else c = NAMED[n]
  if (!c) return null
  if (a && c[0] === '#') { const x = c.slice(1); return `rgba(${parseInt(x.slice(0, 2), 16)},${parseInt(x.slice(2, 4), 16)},${parseInt(x.slice(4, 6), 16)},${+a / 100})` }
  return c
}
const arb = (s) => (s[0] === '[' ? s.slice(1, -1).replace(/_/g, ' ') : null)
const sp = (s) => { const a = arb(s); if (a) return a; if (s === 'px') return 1; if (s === 'full') return '100%'; if (s === 'auto') return 'auto'; if (/^\d+\/\d+$/.test(s)) { const [x, y] = s.split('/'); return `${(x / y) * 100}%` } const n = parseFloat(s); return Number.isNaN(n) ? null : n * 4 }

const FIX = {
  flex: { display: 'flex' }, 'inline-flex': { display: 'inline-flex' }, block: { display: 'block' }, 'inline-block': { display: 'inline-block' }, grid: { display: 'grid' }, hidden: { display: 'none' },
  'flex-col': { flexDirection: 'column' }, 'flex-row': { flexDirection: 'row' }, 'flex-wrap': { flexWrap: 'wrap' }, 'flex-1': { flex: 1 }, 'shrink-0': { flexShrink: 0 }, grow: { flexGrow: 1 },
  'items-center': { alignItems: 'center' }, 'items-end': { alignItems: 'flex-end' }, 'items-start': { alignItems: 'flex-start' }, 'items-stretch': { alignItems: 'stretch' }, 'items-baseline': { alignItems: 'baseline' },
  'justify-center': { justifyContent: 'center' }, 'justify-between': { justifyContent: 'space-between' }, 'justify-end': { justifyContent: 'flex-end' }, 'justify-start': { justifyContent: 'flex-start' },
  'self-stretch': { alignSelf: 'stretch' }, 'self-start': { alignSelf: 'flex-start' }, 'self-center': { alignSelf: 'center' },
  relative: { position: 'relative' }, absolute: { position: 'absolute' }, fixed: { position: 'fixed' }, sticky: { position: 'relative' },
  'overflow-hidden': { overflow: 'hidden' }, 'overflow-y-auto': { overflowY: 'auto' }, 'overflow-x-auto': { overflowX: 'auto' }, 'overflow-x-hidden': { overflowX: 'hidden' }, 'overflow-auto': { overflowY: 'auto' }, 'overflow-visible': { overflow: 'visible' },
  'text-center': { textAlign: 'center' }, 'text-left': { textAlign: 'left' }, 'text-right': { textAlign: 'right' },
  'pointer-events-none': { pointerEvents: 'none' }, 'pointer-events-auto': { pointerEvents: 'auto' },
  'object-contain': { objectFit: 'contain' }, 'object-cover': { objectFit: 'cover' }, 'object-bottom': { objectPosition: 'bottom' },
  truncate: { overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }, 'whitespace-nowrap': { whiteSpace: 'nowrap' }, 'whitespace-pre-line': { whiteSpace: 'pre-line' }, 'break-keep': { wordBreak: 'keep-all' }, 'break-words': {},
  'rounded-full': { borderRadius: 9999 }, 'rounded-lg': { borderRadius: 8 }, 'rounded-xl': { borderRadius: 12 }, 'rounded-2xl': { borderRadius: 16 }, rounded: { borderRadius: 4 }, 'rounded-none': { borderRadius: 0 },
  underline: { textDecoration: 'underline' }, 'tabular-nums': { fontVariant: 'tabular' }, invisible: { visibility: 'hidden' },
  'font-hv': { fontFamily: 'jua' }, 'hv-body': { fontFamily: 'body' },
  'leading-none': { lineHeight: 1 }, 'leading-tight': { lineHeight: 1.25 }, 'leading-snug': { lineHeight: 1.375 }, 'leading-normal': { lineHeight: 1.5 },
  'inset-0': { left: 0, right: 0, top: 0, bottom: 0 }, 'inset-x-0': { left: 0, right: 0 }, 'inset-y-0': { top: 0, bottom: 0 },
  'max-w-none': { maxWidth: 'none' }, 'border-transparent': { borderColor: 'transparent' }, 'mt-auto': { marginTop: 'auto' }, 'ml-auto': { marginLeft: 'auto' }, 'mx-auto': { marginLeft: 'auto', marginRight: 'auto' },
  'transition-transform': { transition: 'transform 150ms' }, 'transition-colors': { transition: 'background 150ms' }, 'transition-[left]': { transition: 'left 150ms' },
  border: { borderWidth: 1 }, 'border-2': { borderWidth: 2 }, 'border-b-0': { borderBottomWidth: 0 }, 'border-b-2': { borderBottomWidth: 2 },
  'hv-root': { fontFamily: 'jua', color: 'var(--hv-ink)', background: 'var(--hv-bg)', $root: true },
  'hv-card-lock': { $card: 'lock' }, 'hv-cd-daily': { $card: 'hv-cd-daily' }, 'hv-cd-streak': { $card: 'hv-cd-streak' }, 'hv-cd-stats': { $card: 'hv-cd-stats' },
}
const PAD = { p: ['Top', 'Right', 'Bottom', 'Left'], px: ['Left', 'Right'], py: ['Top', 'Bottom'], pt: ['Top'], pb: ['Bottom'], pl: ['Left'], pr: ['Right'] }

function one(raw) {
  let t = raw
  if (t[0] === '!') t = t.slice(1)
  if (FIX[t]) return FIX[t]
  let neg = false
  if (t[0] === '-') { neg = true; t = t.slice(1) }
  const m = /^([a-z]+(?:-[xy](?=-))?)-(.+)$/.exec(t)
  if (!m) return null
  const [, k, v] = m
  const N = (x) => (neg ? (typeof x === 'number' ? -x : `-${x}`) : x)
  if (/^(p|m)[xytblr]?$/.test(k)) {
    const s = sp(v); if (s === null) return null
    const base = k[0] === 'p' ? 'padding' : 'margin'; const o = {}
    PAD[`p${k.slice(1)}`].forEach((d) => { o[base + d] = N(s) })
    return o
  }
  switch (k) {
    case 'w': return { width: sp(v) }
    case 'h': return { height: sp(v) }
    case 'left': case 'right': case 'top': case 'bottom': return { [k]: N(sp(v)) }
    case 'inset': { const s = N(sp(v)); return { left: s, right: s, top: s, bottom: s } }
    case 'gap': return { gap: sp(v) }
    case 'z': return { zIndex: +(arb(v) || v) }
    case 'min': case 'max': { const a = /^([wh])-(.+)$/.exec(v); return a ? { [k + (a[1] === 'w' ? 'Width' : 'Height')]: a[2] === 'full' ? '100%' : sp(a[2]) } : null }
    case 'text': { const a = arb(v); if (a && /^[\d.]+px$/.test(a)) return { fontSize: a }; const c = col(v); return c ? { color: c } : null }
    case 'bg': { const c = col(v); return c ? { background: c } : null }
    case 'border': { const a = arb(v); if (a && /px$/.test(a)) return { borderWidth: a }; const c = col(v); return c ? { borderColor: c } : null }
    case 'rounded': { const a = /^t-(\[.+\])$/.exec(v); if (a) return { borderTopLeftRadius: arb(a[1]), borderTopRightRadius: arb(a[1]) }; return arb(v) ? { borderRadius: arb(v) } : null }
    case 'leading': return { lineHeight: arb(v) || +v }
    case 'shadow': return arb(v) ? { boxShadow: arb(v).replace(/_/g, ' ') } : null
    case 'duration': return { $dur: parseFloat(arb(v) || v) }
    case 'rotate': return { transform: `rotate(${neg ? -v : v}deg)` }
    case 'scale': return arb(v) ? { transform: `scale(${arb(v)})` } : null
    case 'translate-x': case 'translate-y': return { transform: `translate${k.slice(-1).toUpperCase()}(${neg ? '-' : ''}${sp(v)})` }
    case 'grid': { const a = /^cols-(.+)$/.exec(v); return a ? { gridCols: arb(a[1]) ? arb(a[1]).split(' ').map((x) => parseFloat(x)) : Array(+a[1]).fill(1) } : null }
    case 'origin': return arb(v) ? { transformOrigin: arb(v) } : null
    default: return null
  }
}

const cache = new Map()
export function classStyle(cn) {
  if (!cn) return null
  let r = cache.get(cn)
  if (r) return r
  r = {}
  for (const t of cn.split(/\s+/)) {
    if (!t) continue
    const s = one(t)
    if (!s) continue
    if (s.transform && r.transform) r.transform = `${r.transform} ${s.transform}`
    else Object.assign(r, s)
  }
  if (r.$dur && r.transition) r.transition = r.transition.replace('150ms', `${r.$dur}ms`)
  cache.set(cn, r)
  return r
}
