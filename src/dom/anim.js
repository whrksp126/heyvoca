// framer-motion 과 같은 뜻의 애니메이션(초기값·목표·키프레임·스프링·지연·반복·퇴장)과 CSS transition 을
// reanimated(UI 스레드)로 돌린다.
import { useContext, useEffect, useRef } from 'react'
import { Easing, cancelAnimation, makeMutable, useAnimatedStyle, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated'
import { evalLen } from './css'
import { PresenceCtx } from './presence'

const EASE = {
  linear: Easing.linear, easeIn: Easing.bezier(0.42, 0, 1, 1), easeOut: Easing.bezier(0, 0, 0.58, 1), easeInOut: Easing.bezier(0.42, 0, 0.58, 1),
  circIn: Easing.in(Easing.circle), circOut: Easing.out(Easing.circle), backOut: Easing.bezier(0.34, 1.56, 0.64, 1), backIn: Easing.bezier(0.36, 0, 0.66, -0.56), anticipate: Easing.inOut(Easing.cubic),
  ease: Easing.bezier(0.25, 0.1, 0.25, 1), 'ease-in': Easing.bezier(0.42, 0, 1, 1), 'ease-out': Easing.bezier(0, 0, 0.58, 1), 'ease-in-out': Easing.bezier(0.42, 0, 0.58, 1),
}
const easeCache = new Map()
export function easing(e) {
  if (Array.isArray(e) && typeof e[0] === 'number') { const k = e.join(); if (!easeCache.has(k)) easeCache.set(k, Easing.bezier(...e)); return easeCache.get(k) }
  if (typeof e === 'string' && e.startsWith('cubic-bezier')) return easing(e.slice(13, -1).split(',').map(Number))
  return EASE[e] || EASE.easeOut
}

const TRANSFORM = new Set(['x', 'y', 'scale', 'scaleX', 'scaleY', 'rotate', 'xp', 'yp'])
const DEF = { x: 0, y: 0, xp: 0, yp: 0, scale: 1, scaleX: 1, scaleY: 1, rotate: 0, opacity: 1 }
const LEN = new Set(['x', 'y', 'width', 'height', 'left', 'top', 'right', 'bottom', 'marginTop', 'marginBottom'])
const KEYS = new Set([...LEN, 'scale', 'scaleX', 'scaleY', 'rotate', 'opacity', 'backgroundColor', 'borderColor'])

/** 값 묶음 → 숫자 키로 편다. '%' 길이는 'xp'·'widthp' 같은 따로 키 */
function flat(obj, env) {
  const out = {}
  if (!obj || typeof obj !== 'object') return out
  for (const k of Object.keys(obj)) {
    if (!KEYS.has(k)) continue
    const arr = Array.isArray(obj[k]) ? obj[k] : [obj[k]]
    if (LEN.has(k)) {
      const v = arr.map((x) => (x === null || x === undefined ? null : x === 'auto' ? { auto: true, px: 0, pct: 0 } : evalLen(x, env) || { px: 0, pct: 0 }))
      if (v.some((x) => x && x.auto)) { out[`${k}a`] = v.map((x) => (x && x.auto ? 1 : 0)); continue }
      if (v.some((x) => x && x.pct)) { out[`${k}p`] = v.map((x) => x && x.pct); if (v.some((x) => x && x.px)) out[k] = v.map((x) => x && x.px) } else out[k] = v.map((x) => x && x.px)
    } else out[k] = arr.map((x) => (typeof x === 'string' && k === 'rotate' ? parseFloat(x) : x))
  }
  return out
}

const META = new Set(['delay', 'repeat', 'repeatDelay', 'repeatType', 'when', 'staggerChildren', 'delayChildren', 'elapsed', 'from', 'onComplete'])
const isTransform = (k) => TRANSFORM.has(k)
/** 전환 설정이 비어 있을 때 framer 가 쓰는 기본값 */
function resolveTr(tr, key, count, to) {
  const base = key.replace(/[pa]$/, '')
  const t = (tr && (tr[key] || tr[base] || tr.default)) || tr || {}
  const inherit = t === tr ? t : t
  const defined = Object.keys(inherit).some((k) => !META.has(k) && !KEYS.has(k))
  if (defined) return inherit
  let d
  if (count > 2) d = { type: 'keyframes', duration: 0.8 }
  else if (isTransform(key)) d = base.startsWith('scale') ? { type: 'spring', stiffness: 550, damping: to === 0 ? 2 * Math.sqrt(550) : 30 } : { type: 'spring', stiffness: 500, damping: 25 }
  else d = { type: 'tween', ease: [0.25, 0.1, 0.35, 1], duration: 0.3 }
  return { ...d, ...inherit }
}

function make(vals, cur, tr, key) {
  const v = vals.map((x, i) => (x === null ? (i === 0 ? cur : vals[i - 1]) : x))
  const t = resolveTr(tr, key, v.length, v[v.length - 1])
  const delay = (t.delay ?? tr?.delay ?? 0) * 1000
  const repeat = t.repeat ?? 0
  let anim, ms
  const spring = v.length <= 2 && (t.type === 'spring' || (!t.type && (t.stiffness || t.damping || t.bounce !== undefined) && t.duration === undefined))
  if (spring) {
    let { stiffness = 100, damping = 10, mass = 1 } = t
    if (t.duration || t.bounce !== undefined) { const dur = t.duration || 0.8; const w = (2 * Math.PI) / (dur * 1.2); stiffness = w * w; damping = 2 * Math.min(Math.max(1 - (t.bounce ?? 0.3), 0.05), 1) * Math.sqrt(stiffness) }
    ms = Math.min(4000, (4.6 * 2 * mass * 1000) / damping)
    const s = withSpring(v[v.length - 1], { stiffness, damping, mass, overshootClamping: false, restDisplacementThreshold: 0.001, restSpeedThreshold: 0.01 })
    anim = v.length === 2 ? withSequence(withTiming(v[0], { duration: 0 }), s) : s
  } else {
    const dur = (t.duration ?? 0.3) * 1000
    ms = dur
    if (v.length === 1) anim = withTiming(v[0], { duration: dur, easing: easing(t.ease) })
    else {
      const n = v.length - 1
      const times = t.times && t.times.length === v.length ? t.times : v.map((_, i) => i / n)
      const seg = Array.isArray(t.ease) && typeof t.ease[0] !== 'number' ? t.ease : null
      const steps = [withTiming(v[0], { duration: 0 })]
      if (times[0] > 0) steps.push(withTiming(v[0], { duration: times[0] * dur }))
      for (let i = 1; i <= n; i += 1) steps.push(withTiming(v[i], { duration: Math.max(0, (times[i] - times[i - 1]) * dur), easing: easing(seg ? seg[(i - 1) % seg.length] : t.ease) }))
      anim = withSequence(...steps)
    }
  }
  if (repeat) {
    const rev = t.repeatType === 'reverse' || t.repeatType === 'mirror'
    const start = v.length === 1 ? cur : v[0]
    if (v.length === 1 && !rev) anim = withSequence(withTiming(start, { duration: 0 }), anim)
    if (t.repeatDelay) anim = withSequence(anim, withDelay(t.repeatDelay * 1000, withTiming(v[v.length - 1], { duration: 0 })))
    const forever = repeat === Infinity
    anim = withRepeat(anim, forever ? -1 : repeat + 1, rev)
    ms = forever ? 0 : (ms + (t.repeatDelay || 0) * 1000) * (repeat + 1)
  }
  return { anim: delay > 0 ? withDelay(delay, anim) : anim, ms: ms + Math.max(0, delay), delay }
}

function styleOf(m, w, h) {
  'worklet'
  const o = {}
  const g = (k) => m[k].value
  const tf = []
  if (m.x || m.xp) tf.push({ translateX: (m.x ? g('x') : 0) + (m.xp ? (g('xp') / 100) * w.value : 0) })
  if (m.y || m.yp) tf.push({ translateY: (m.y ? g('y') : 0) + (m.yp ? (g('yp') / 100) * h.value : 0) })
  if (m.scale) tf.push({ scale: g('scale') })
  if (m.scaleX) tf.push({ scaleX: g('scaleX') })
  if (m.scaleY) tf.push({ scaleY: g('scaleY') })
  if (m.rotate) tf.push({ rotate: `${g('rotate')}deg` })
  if (tf.length) o.transform = tf
  if (m.opacity) o.opacity = g('opacity')
  // % 이동은 크기를 재기 전엔 자리를 모른다 — 재기 전 한두 프레임은 감춘다
  // (스타일에서 키가 빠지면 앞 값이 남으므로 opacity 는 늘 적는다)
  if (m.xp || m.yp) o.opacity = (m.xp && w.value === 0 && g('xp') !== 0) || (m.yp && h.value === 0 && g('yp') !== 0) ? 0 : m.opacity ? g('opacity') : 1
  if (m.width) o.width = g('width')
  if (m.height) o.height = g('height')
  if (m.widthp) o.width = `${g('widthp')}%`
  if (m.heightp) o.height = `${g('heightp')}%`
  if (m.left) o.left = g('left')
  if (m.leftp) o.left = `${g('leftp')}%`
  if (m.top) o.top = g('top')
  if (m.topp) o.top = `${g('topp')}%`
  if (m.right) o.right = g('right')
  if (m.bottom) o.bottom = g('bottom')
  if (m.marginTop) o.marginTop = g('marginTop')
  if (m.marginBottom) o.marginBottom = g('marginBottom')
  if (m.backgroundColor) o.backgroundColor = g('backgroundColor')
  if (m.borderColor) o.borderColor = g('borderColor')
  return o
}

const last = (a) => a[a.length - 1]
/** x:'100%' → x:0 처럼 단위가 섞이면 px·% 두 키를 모두 채워 같이 움직이게 한다 */
function pair(...sets) {
  for (const k of ['x', 'y']) {
    const p = `${k}p`
    if (!sets.some((o) => o[p])) continue
    for (const o of sets) { if (o[p] && !o[k]) o[k] = o[p].map(() => 0); else if (o[k] && !o[p]) o[p] = o[k].map(() => 0) }
  }
}

/**
 * 움직임 훅 — motion.* 과 CSS transition 이 같이 쓴다.
 * statics: 스타일에 고정으로 적힌 값(x·y·opacity 등) — 움직이는 키의 바탕값
 */
export function useMotion({ initial, animate, exit, transition, onAnimationComplete, statics }, env) {
  const pres = useContext(PresenceCtx)
  const st = useRef(null)
  const A = flat(animate, env), S = flat(statics, env), X = flat(exit, env), I0 = initial ? flat(initial, env) : {}
  pair(A, S, X, I0)
  if (!st.current) {
    const noInit = initial === false || (pres && pres.initial === false)
    const I = noInit ? {} : I0
    const m = {}
    for (const k of new Set([...Object.keys(A), ...Object.keys(I), ...Object.keys(X), ...Object.keys(S)])) {
      const b = S[k] ? last(S[k]) : DEF[k] ?? 0
      let v
      if (noInit) v = A[k] ? last(A[k]) ?? b : b
      else if (I[k]) v = last(I[k])
      else if (A[k] && A[k].length > 1) v = A[k][0] ?? b
      else if (S[k]) v = b
      else v = DEF[k] ?? (A[k] ? last(A[k]) : 0)
      m[k] = makeMutable(v)
    }
    st.current = { m, w: makeMutable(0), h: makeMutable(0), done: noInit ? JSON.stringify(A) : null, cur: noInit ? { ...A } : {}, gone: false, S: JSON.stringify(S) }
  }
  // 나중에 생긴 키(처음엔 scale 만 있다가 x·y 로 날아가는 것 등)도 움직이게 — 묶음을 새로 만들어야 스타일이 다시 이어진다
  const fresh = [A, X, S].flatMap((o) => Object.keys(o)).filter((k) => !st.current.m[k])
  if (fresh.length) {
    const more = {}
    for (const k of fresh) if (!more[k]) more[k] = makeMutable(S[k] ? last(S[k]) : DEF[k] ?? last(A[k] || X[k]) ?? 0)
    st.current.m = { ...st.current.m, ...more }
  }
  const { m, w, h } = st.current
  const sig = JSON.stringify(A)
  const present = !pres || pres.present

  const run = (target, tr, only) => {
    let total = 0
    for (const k of Object.keys(target)) {
      if (!m[k]) continue
      if (only && JSON.stringify(only[k]) === JSON.stringify(target[k])) continue
      const { anim, ms } = make(target[k], m[k].value, tr, k)
      m[k].value = anim
      total = Math.max(total, ms)
    }
    return total
  }

  useEffect(() => {
    if (!present || st.current.done === sig) return undefined
    const prev = st.current.done ? st.current.cur : null
    st.current.done = sig; st.current.cur = A
    const tr = animate?.transition || transition
    const ms = run(A, tr, prev)
    if (!onAnimationComplete) return undefined
    const t = setTimeout(() => onAnimationComplete('animate'), ms + 16)
    return () => clearTimeout(t)
  }, [sig, present]) // eslint-disable-line react-hooks/exhaustive-deps

  // 고정 값이 바뀌면(움직이는 키가 아닌 것) 바로 반영
  const sSig = JSON.stringify(S)
  useEffect(() => {
    if (st.current.S === sSig) return
    st.current.S = sSig
    for (const k of Object.keys(S)) if (!A[k] && m[k]) m[k].value = last(S[k])
  }, [sSig]) // eslint-disable-line react-hooks/exhaustive-deps

  // 퇴장
  const id = useRef(null)
  if (!id.current) id.current = {}
  useEffect(() => (pres && exit ? pres.register(id.current) : undefined), []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (present) { if (st.current.gone) { st.current.gone = false; run(A, transition) } return undefined }
    if (!exit) return undefined
    st.current.gone = true
    const ms = run(X, exit.transition || transition)
    const t = setTimeout(() => pres.complete(id.current), ms + 16)
    return () => clearTimeout(t)
  }, [present]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => { Object.values(st.current.m).forEach((v) => cancelAnimation(v)) }, [])

  const keys = Object.keys(m).join()
  const style = useAnimatedStyle(() => styleOf(m, w, h), [keys])
  const measure = m.xp || m.yp ? (e) => { w.value = e.nativeEvent.layout.width; h.value = e.nativeEvent.layout.height } : undefined
  return { style, measure, hasTransform: Object.keys(m).some((k) => isTransform(k)) }
}

/** 'transform 80ms ease-out, opacity .2s' → { transform: {duration, ease}, … } */
const trCache = new Map()
export function parseTransition(v) {
  if (!v || v === 'none') return {}
  if (trCache.has(v)) return trCache.get(v)
  const o = {}
  for (const one of v.split(/,(?![^(]*\))/)) {
    const p = one.trim().match(/[a-z-]+\([^)]*\)|\S+/g) || []
    const times = p.filter((x) => /^[\d.]+m?s$/.test(x)).map((x) => (x.endsWith('ms') ? parseFloat(x) / 1000 : parseFloat(x)))
    const ease = p.find((x) => /^(linear|ease.*|cubic.*)$/.test(x)) || 'ease'
    o[p[0]] = { type: 'tween', duration: times[0] || 0, delay: times[1] || 0, ease }
  }
  trCache.set(v, o)
  return o
}
const OWNER = { x: 'transform', y: 'transform', scale: 'transform', scaleX: 'transform', scaleY: 'transform', rotate: 'transform', backgroundColor: 'background', borderColor: 'border-color' }
/** CSS transition — 값이 바뀐 키만 정해진 시간으로 옮긴다 */
export function useTransition(values, spec, env) {
  const tr = parseTransition(spec)
  const t = { duration: 0 }
  for (const k of Object.keys(values)) { const o = OWNER[k] || k; t[k] = tr[o] || tr[`${o}-color`] || tr.all || { type: 'tween', duration: 0 } }
  return useMotion({ initial: false, animate: values, transition: t }, env)
}
