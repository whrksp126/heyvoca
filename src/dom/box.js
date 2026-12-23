// div·span·button·img·svg … 를 네이티브 뷰로 그리는 상자. 웹 CSS 의 배치 규칙(블록·글줄·플렉스·격자)을 흉내 낸다.
import React, { Children, Fragment, cloneElement, forwardRef, isValidElement, useEffect, useRef } from 'react'
import { Image, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import Animated from 'react-native-reanimated'
import { classStyle } from './classes'
import { border, box4, color, evalLen, filter as parseFilter, len, px, shadows, transform as parseTransform } from './css'
import { EnvCtx, InhCtx, useEnv, useInh } from './env'
import { TextRun, familyOf, fixString } from './text'
import { GradientFill, SVG_TAGS, SvgRoot, shapes } from './svg'
import { useMotion, useTransition } from './anim'
import { BlurShadow } from './shadow'
import { CARD_LOCK, CARD_NIGHT } from './themes'
import { GRAY } from './gray'
import { mark } from './measure'

const INLINE = new Set(['span', 'b', 'strong', 'em', 'i', 'a', 'br', 'small', 'u', 'mark'])
const ATOM = new Set(['button', 'input', 'label', 'textarea'])
const SVGSET = new Set(SVG_TAGS)
const AView = Animated.View
const APress = Animated.createAnimatedComponent(Pressable)
const AScroll = Animated.ScrollView

const EMPTY = {}
const cssOf = (p) => { const c = classStyle(p.className); return c ? (p.style ? { ...c, ...p.style } : c) : p.style || EMPTY }

const BOXY = ['padding', 'paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom', 'border', 'borderBottom', 'borderRadius', 'width', 'height', 'minWidth', 'margin', 'marginLeft', 'marginRight', 'marginTop', 'marginBottom', 'boxShadow', 'transform', 'opacity', 'top', 'left', 'right', 'bottom', 'filter']
/** 블록 안에서 이 자식이 글줄에 섞이나: 'text' | 'atom' | 'el' */
function kindOf(el) {
  const tag = el.type && el.type.__tag
  if (!tag) return 'el'
  if (tag === 'br') return 'text'
  const c = cssOf(el.props)
  if (c.position === 'absolute' || c.position === 'fixed') return 'el'
  const d = c.display
  if (d === 'inline-block' || d === 'inline-flex') return 'atom'
  if (d && d !== 'inline') return 'el'
  // 글자만 든 맨몸 버튼(문장 속 링크)은 글자처럼 줄에 섞는다
  if (tag === 'button' && !el.type.__motion && flatten(el.props.children).every(isStr) && !BOXY.some((k) => c[k] !== undefined && c[k] !== 0)) return 'text'
  if (INLINE.has(tag)) return el.type.__motion || (c.WebkitTextStroke && c.WebkitTextStroke !== '0') || BOXY.some((k) => c[k] !== undefined && c[k] !== 0 && k !== 'marginLeft' && k !== 'marginRight') ? 'atom' : 'text'
  return ATOM.has(tag) ? 'atom' : 'el'
}

/** 자식 펴기 — 이름(key)은 '적힌 자리'로 붙인다. 조건부 요소가 나타나거나 사라져도 뒤 형제가 새로 만들어지지 않게(웹 React 와 같은 규칙) */
function flatten(children, out = [], at = '') {
  if (Array.isArray(children)) { children.forEach((c, i) => flatten(c, out, `${at}.${i}`)); return out }
  const c = children
  if (c === null || c === undefined || typeof c === 'boolean') return out
  if (isValidElement(c)) {
    if (c.type === Fragment) flatten(c.props.children, out, `${at}f`)
    else out.push(c.key === null ? cloneElement(c, { key: at || '.0' }) : c)
  } else if (isStr(c)) out.push(c)
  else Children.forEach(c, (x, i) => flatten(x, out, `${at}.${i}`))
  return out
}
const keyed = (c, i) => (isValidElement(c) && c.key === null ? cloneElement(c, { key: `.${i}` }) : c)
const isStr = (c) => typeof c === 'string' || typeof c === 'number'

const SIDES = ['Top', 'Right', 'Bottom', 'Left']
const CORNERS = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft']

/** CSS 스타일 → { outer, inner, inh, … } */
function compute(css, env, pinh, tag) {
  const outer = {}, inner = {}, r = { outer, inner, tf: [], display: tag === 'br' ? 'inline' : INLINE.has(tag) ? 'inline' : 'block' }
  let inh = pinh
  const I = (k, v) => { if (inh === pinh) inh = { ...pinh }; inh[k] = v }
  const fs = css.fontSize !== undefined ? px(css.fontSize, env, pinh.size) : pinh.size
  if (css.fontSize !== undefined) I('size', fs)
  const L = (v) => len(v, env, fs)
  const setLen = (o, k, v) => {
    const x = L(v)
    if (x && typeof x === 'object') {
      if ((k === 'height' || k === 'width') && x.pct === 100) { if (k === 'height') { o.flexGrow = 1; o.flexShrink = 1 } else o.alignSelf = 'stretch' } else if (k === 'left' || k === 'right' || k === 'top' || k === 'bottom') { o[k] = `${x.pct}%`; const m = `margin${k[0].toUpperCase()}${k.slice(1)}`; o[m] = (typeof o[m] === 'number' ? o[m] : 0) + x.px } else o[k] = `${x.pct}%`
    } else if (x !== undefined || k in o) o[k] = x
  }
  const f = css.filter ? parseFilter(css.filter, env) : EMPTY
  if (f.gray && !pinh.gray) I('gray', true)
  const gray = pinh.gray || f.gray
  if (f.dark !== undefined) r.dark = f.dark
  if (f.blur) I('blur', f.blur)
  if (f.drop) r.drop = f.drop
  const bw = {}
  for (const k of Object.keys(css)) {
    const v = css[k]
    if (v === undefined || v === null) continue
    switch (k) {
      case 'fontSize': case 'filter': break
      case 'color': if (v !== 'inherit') I('color', v === 'currentColor' ? pinh.color : v); break
      case 'fontFamily': I('family', v === 'body' || /pretendard/i.test(v) ? 'body' : v === 'inherit' ? pinh.family : 'jua'); break
      case 'fontWeight': I('weight', v === 'bold' ? 700 : v === 'normal' ? 400 : +v || 400); break
      case 'lineHeight': I('lh', typeof v === 'number' || /^[\d.]+$/.test(v) ? +v : { px: px(v, env, fs) }); break
      case 'letterSpacing': I('ls', px(v, env, fs)); break
      case 'textAlign': I('align', v); break
      case 'whiteSpace': I('ws', v); break
      case 'wordBreak': I('keep', v === 'keep-all'); break
      case 'fontVariant': case 'fontVariantNumeric': I('num', true); break
      case 'textShadow': I('shadow', v === 'none' ? null : v); break
      case 'WebkitTextStroke': I('stroke', v === '0' || v === 0 ? null : v); break
      case 'paintOrder': I('strokeUnder', true); break
      case 'textDecoration': I('deco', v === 'none' ? null : v); break
      case 'textOverflow': r.ellipsis = v === 'ellipsis'; break
      case 'display': r.display = v; break
      case 'position': if (v === 'absolute' || v === 'fixed') outer.position = 'absolute'; break
      case 'margin': { const b = box4(v, env, fs); SIDES.forEach((s, i) => { outer[`margin${s}`] = b[i] }); break }
      case 'padding': { const b = box4(v, env, fs); SIDES.forEach((s, i) => { inner[`padding${s}`] = b[i] }); break }
      case 'paddingTop': case 'paddingBottom': case 'paddingLeft': case 'paddingRight': inner[k] = L(v); break
      case 'inset': { const b = box4(v, env, fs); outer.top = b[0]; outer.right = b[1]; outer.bottom = b[2]; outer.left = b[3]; break }
      case 'left': case 'right': case 'top': case 'bottom': case 'width': case 'height': case 'minWidth': case 'minHeight': case 'maxWidth': case 'maxHeight':
      case 'marginTop': case 'marginBottom': case 'marginLeft': case 'marginRight': setLen(outer, k, v); break
      case 'zIndex': outer.zIndex = +v; break
      case 'flex': { if (typeof v === 'number' || /^[\d.]+$/.test(v)) outer.flex = +v; else if (v === 'none') { outer.flexGrow = 0; outer.flexShrink = 0 } else { const p = String(v).split(' '); outer.flexGrow = +p[0]; outer.flexShrink = +(p[1] ?? 1); if (p[2]) outer.flexBasis = L(p[2]) } break }
      case 'flexGrow': case 'flexShrink': outer[k] = v; break
      case 'flexBasis': outer.flexBasis = L(v); break
      case 'alignSelf': case 'justifySelf': outer.alignSelf = v === 'start' ? 'flex-start' : v === 'end' ? 'flex-end' : v; break
      case 'aspectRatio': { const p = String(v).split('/'); outer.aspectRatio = p[1] ? +p[0] / +p[1] : +p[0]; break }
      case 'opacity': r.opacity = +v; break
      case 'visibility': if (v === 'hidden') r.opacity = 0; break
      case 'transform': r.tf = parseTransform(v, env); break
      case 'x': case 'y': { const e = evalLen(v, env); if (e) r.tf.push([k, e]); break }
      case 'scale': case 'rotate': case 'scaleX': case 'scaleY': r.tf.push([k, typeof v === 'string' ? parseFloat(v) : v]); break
      case 'transformOrigin': r.origin = v; break
      case 'flexDirection': case 'flexWrap': case 'alignItems': case 'alignContent': inner[k] = v; break
      case 'justifyContent': inner[k] = v; break
      case 'justifyItems': r.justifyItems = v; break
      case 'gap': { const p = String(v).split(/\s+(?![^(]*\))/); if (p.length > 1) { inner.rowGap = L(p[0]); inner.columnGap = L(p[1]) } else { inner.gap = L(v) } break }
      case 'rowGap': case 'columnGap': inner[k] = L(v); break
      case 'gridTemplateColumns': { const m = /^repeat\((\d+)/.exec(v); r.cols = m ? Array(+m[1]).fill(1) : String(v).split(/\s+/).map((x) => (/fr$/.test(x) ? parseFloat(x) : { w: L(x) })); break }
      case 'gridCols': r.cols = v; break
      case 'background': case 'backgroundColor':
        if (/gradient\(/.test(v)) r.gradient = v
        else if (/url\(/.test(v)) r.bgImage = v
        else if (v !== 'none') inner.backgroundColor = color(v, env, gray)
        break
      case 'backgroundImage': if (/gradient\(/.test(v)) r.gradient = v; else r.bgImage = v; break
      case 'backgroundSize': case 'backgroundPosition': case 'backgroundRepeat': r[k] = v; break
      case 'maskImage': case 'WebkitMaskImage': r.mask = v; break
      case 'border': { const b = border(v, env); SIDES.forEach((s) => { bw[s] = b }); break }
      case 'borderTop': case 'borderBottom': case 'borderLeft': case 'borderRight': bw[k.slice(6)] = border(v, env); break
      case 'borderWidth': SIDES.forEach((s) => { bw[s] = { ...(bw[s] || { color: 'var(--hv-line)' }), w: px(v, env) } }); break
      case 'borderBottomWidth': bw.Bottom = { ...(bw.Bottom || {}), w: px(v, env) }; break
      case 'borderColor': r.borderColor = v; break
      case 'borderRadius': {
        const s = String(v)
        const p = typeof v === 'number' ? [v] : s === '50%' ? [9999] : box4(s, env)
        if (p.length === 1 || p.every((x) => x === p[0])) inner.borderRadius = typeof p[0] === 'number' ? p[0] : 9999
        else CORNERS.forEach((c, i) => { inner[`border${c}Radius`] = p[i] })
        break
      }
      case 'borderTopLeftRadius': case 'borderTopRightRadius': case 'borderBottomLeftRadius': case 'borderBottomRightRadius': inner[k] = px(v, env); break
      case 'overflow': if (v === 'hidden' || v === 'clip') inner.overflow = 'hidden'; else if (v === 'auto') r.scrollY = true; break
      case 'overflowY': if (v === 'auto' || v === 'scroll') r.scrollY = true; else if (v === 'hidden') { inner.overflow = 'hidden'; r.lockY = true } break
      case 'overflowX': if (v === 'auto' || v === 'scroll') r.scrollX = true; else if (v === 'hidden') inner.overflow = 'hidden'; break
      case 'boxShadow': r.shadow = shadows(v, env); break
      case 'pointerEvents': r.pe = v; break
      case 'objectFit': r.fit = v; break
      case 'objectPosition': r.fitPos = v; break
      case 'transition': r.transition = v; break
      case '$card': r.card = v; break
      case 'WebkitLineClamp': I('clamp', +v); break
      case 'clipPath': r.clip = v; break
      default: break
    }
  }
  if (f.opacity !== undefined) r.opacity = (r.opacity ?? 1) * f.opacity
  const sides = SIDES.filter((s) => bw[s])
  if (sides.length) {
    const same = sides.length === 4 && SIDES.every((s) => bw[s].w === bw.Top.w && bw[s].color === bw.Top.color)
    const c = (b) => color(r.borderColor || b.color || 'transparent', env, gray)
    if (same) { inner.borderWidth = bw.Top.w; inner.borderColor = c(bw.Top); if (bw.Top.style !== 'solid' && bw.Top.style) inner.borderStyle = bw.Top.style } else {
      const on = sides.filter((s) => bw[s].w)
      sides.forEach((s) => { inner[`border${s}Width`] = bw[s].w })
      if (on.length && on.every((s) => bw[s].color === bw[on[0]].color)) inner.borderColor = c(bw[on[0]])
      else on.forEach((s) => { inner[`border${s}Color`] = c(bw[s]) })
      const ds = on.find((s) => bw[s].style && bw[s].style !== 'solid'); if (ds) inner.borderStyle = bw[ds].style
    }
  }
  for (const k of Object.keys(outer)) if (outer[k] === undefined) delete outer[k]
  r.inh = inh
  return r
}

const lastVal = (p) => (typeof p === 'object' ? p : { px: p, pct: 0 })
/** transform 목록 → RN transform (퍼센트 이동 없음일 때) */
function rnTransform(tf) {
  return tf.map(([k, v]) => {
    if (k === 'x') return { translateX: lastVal(v).px }
    if (k === 'y') return { translateY: lastVal(v).px }
    if (k === 'rotate') return { rotate: `${v}deg` }
    return { [k]: v }
  })
}
const hasPct = (tf) => tf.some(([k, v]) => (k === 'x' || k === 'y') && v.pct)
const tfObj = (tf) => { const o = {}; tf.forEach(([k, v]) => { o[k] = k === 'x' || k === 'y' ? (v.pct ? `calc(${v.pct}% + ${v.px}px)` : (o[k] || 0) + v.px) : v }); return o }

const radiusOf = (s) => { const o = {}; for (const k of ['borderRadius', 'borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomLeftRadius', 'borderBottomRightRadius']) if (s[k] !== undefined) o[k] = s[k]; return o }
const grow = (r, d) => { const o = {}; for (const k of Object.keys(r)) o[k] = r[k] >= 9999 ? 9999 : Math.max(0, r[k] + d); return o }

/** 안쪽 그림자 — 큰 테두리의 구멍으로 그린다(모서리 곡선까지 CSS 와 같다) */
function Inset({ s, rad, bw }) {
  const B = 60
  return (
    <View pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden' }, grow(rad, -bw)]}>
      <View style={[{ position: 'absolute', left: -B + s.x + s.spread, right: -B - s.x + s.spread, top: -B + s.y + s.spread, bottom: -B - s.y + s.spread, borderWidth: B, borderColor: s.color }, grow(grow(rad, -bw), B - s.spread)]} />
    </View>
  )
}

function OutShadow({ s, rad, fill }) {
  const e = s.spread
  if (!s.blur) return <View pointerEvents="none" style={[{ position: 'absolute', left: s.x - e, right: -s.x - e, top: s.y - e, bottom: -s.y - e, backgroundColor: s.color }, grow(rad, e)]} />
  return <BlurShadow s={s} rad={grow(rad, e)} fill={fill} />
}

const srcId = (v) => { const m = /url\(["']?([^"')]+)["']?\)/.exec(v); if (!m) return null; return /^\d+$/.test(m[1]) ? +m[1] : { uri: m[1] } }
/** background-image: url() — 스프라이트(크기·자리 %)와 가로·격자 반복 */
function BgImage({ r, env, w, h }) {
  const src = srcId(r.bgImage)
  if (!src) return null
  const size = String(r.backgroundSize || 'auto').split(/\s+(?![^(]*\))/)
  const pos = String(r.backgroundPosition || '0% 0%').split(/\s+(?![^(]*\))/)
  if (size[0].endsWith('%') && size[1]?.endsWith('%')) {
    const sx = parseFloat(size[0]), sy = parseFloat(size[1]), ax = parseFloat(pos[0]) || 0, ay = parseFloat(pos[1]) || 0
    return <Image source={src} fadeDuration={0} resizeMethod="scale" resizeMode="stretch" style={{ position: 'absolute', width: size[0], height: size[1], left: `${-(ax / 100) * (sx - 100)}%`, top: `${-(ay / 100) * (sy - 100)}%` }} />
  }
  const a = Image.resolveAssetSource(src)
  const ratio = a && a.height ? a.width / a.height : 1
  const auto = (x) => x === undefined || x === 'auto'
  let iw = auto(size[0]) ? null : px(size[0], env), ih = auto(size[1]) ? null : px(size[1], env)
  if (iw === null && ih === null) { iw = a.width; ih = a.height } else if (iw === null) iw = ih * ratio; else if (ih === null) ih = iw / ratio
  const rep = r.backgroundRepeat || 'repeat'
  const nx = rep === 'no-repeat' || rep === 'repeat-y' ? 1 : Math.ceil(env.w / iw) + 1
  const ny = rep === 'no-repeat' || rep === 'repeat-x' ? 1 : Math.ceil((h || env.h) / ih) + 1
  const x0 = nx > 1 || /center/.test(pos[0]) ? ((w || env.w) - iw * nx) / 2 : 0
  const y0 = /bottom/.test(pos[1] || '') && h ? h - ih : 0
  const out = []
  for (let j = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1) out.push(<Image key={`${i}-${j}`} source={src} fadeDuration={0} resizeMode="stretch" style={{ position: 'absolute', left: x0 + i * iw, top: y0 + j * ih, width: iw + 0.5, height: ih + 0.5 }} />)
  return <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden' }}>{out}</View>
}

const JUST = { left: 'flex-start', start: 'flex-start', center: 'center', right: 'flex-end' }

/** 자식 배치 — 플렉스·격자·블록(글줄) */
function layoutKids(kids, r, inh, simple) {
  const d = r.display
  if (d === 'flex' || d === 'inline-flex') {
    const out = []; let run = [], n = 0
    const col = (r.inner.flexDirection || 'row').startsWith('column')
    const p = { ...inh, parent: col ? 'col' : 'row' }
    const push = () => { if (run.length) { if (run.some((x) => String(x).trim())) out.push(<TextRun key={`t${n}`} list={run} inh={p} ellipsis={r.ellipsis} />); n += 1; run = [] } }
    kids.forEach((c, i) => { if (isStr(c)) run.push(c); else { push(); out.push(keyed(c, i)) } })
    push()
    return { node: out, inh: p }
  }
  if (d === 'grid' && r.cols) {
    const n = r.cols.length, rows = []
    const [cg, rg] = r.gaps || [0, 0]
    for (let i = 0; i < kids.length; i += n) rows.push(kids.slice(i, i + n))
    const center = r.justifyItems === 'center'
    const node = rows.map((row, i) => (
      <View key={i} style={{ flexDirection: 'row', columnGap: cg, marginTop: i ? rg : 0, alignItems: r.inner.alignItems === 'center' ? 'center' : 'stretch' }}>
        {r.cols.map((f, j) => <View key={j} style={[typeof f === 'object' ? { width: f.w } : { flex: f }, center && { alignItems: 'center' }]}>{row[j] !== undefined ? keyed(isStr(row[j]) ? <TextRun list={[row[j]]} inh={inh} /> : row[j], j) : null}</View>)}
      </View>
    ))
    return { node, inh: { ...inh, parent: 'col' }, grid: true }
  }
  // 블록 — 이어진 글자·글줄 요소를 한 덩어리로
  const out = []; let run = [], atom = false, text = false, n = 0
  const p = { ...inh, parent: 'block' }
  let onlyText = null
  // span 안에 컴포넌트 하나만 있는 것 — 웹에서는 글줄이라 부모 글자의 줄 높이만큼 자리를 차지한다
  if (r.inlineTag && kids.length === 1 && isValidElement(kids[0]) && !kids[0].type.__tag && !kids[0].type.$$typeof) {
    return { node: <View style={{ minHeight: typeof inh.lh === 'number' ? inh.size * inh.lh : inh.lh.px, justifyContent: 'center', alignItems: JUST[inh.align] || 'flex-start' }}><InhCtx.Provider value={{ ...inh, parent: 'row' }}>{keyed(kids[0], 0)}</InhCtx.Provider></View>, inh: p }
  }
  const push = () => {
    if (!run.length) return
    const k = n; n += 1 // 덩어리 순번 — 사이에 다른 요소가 나타나도 같은 이름
    const list = run.map((c, i) => keyed(c, i)); const had = text, at = atom
    run = []; text = false; atom = false
    if (!had) {
      const els = list.filter((c) => !isStr(c))
      if (!els.length) return
      if (els.length === 1 && inh.align === 'left' && !r.inlineTag) out.push(keyed(els[0], k))
      else out.push(<View key={`r${k}`} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: JUST[inh.align] || 'flex-start' }}><InhCtx.Provider value={{ ...inh, parent: 'row' }}>{els}</InhCtx.Provider></View>)
      return
    }
    onlyText = { list, at }
    out.push(<TextRun key={`t${k}`} list={list} inh={p} ellipsis={r.ellipsis} />)
  }
  kids.forEach((c, i) => {
    if (isStr(c)) { run.push(c); if (String(c).trim()) text = true; return }
    const k = kindOf(c)
    if (k === 'el') { push(); out.push(keyed(c, i)) } else { run.push(c); if (k === 'text') text = true; else atom = true }
  })
  push()
  if (simple && out.length === 1 && onlyText) return { leaf: onlyText.list, inh: p }
  return { node: out, inh: p }
}

const ev = (e) => { const n = e.nativeEvent; return { clientX: n.pageX, clientY: n.pageY, preventDefault() {}, stopPropagation() {} } }
/** 키보드 키 — 손가락 두 개로 빠르게 쳐도 놓치지 않게 손가락마다 따로 받는다 */
const touchKeys = (p) => ({ onTouchStart: (e) => p.onPointerDown?.(ev(e)), onTouchMove: (e) => p.onPointerMove?.(ev(e)), onTouchEnd: (e) => p.onPointerUp?.(ev(e)), onTouchCancel: (e) => p.onPointerCancel?.(ev(e)) })
/** 끌기 — 안쪽 버튼보다 먼저 받고, 스크롤에 뺏기지 않는다 */
const dragKeys = (p) => ({ onStartShouldSetResponderCapture: () => true, onResponderGrant: (e) => { p.onPointerDown?.(ev(e)); return true }, onResponderMove: (e) => p.onPointerMove?.(ev(e)), onResponderRelease: (e) => p.onPointerUp?.(ev(e)), onResponderTerminate: (e) => p.onPointerCancel?.(ev(e)), onResponderTerminationRequest: () => false })

const HANDLERS = ['onPress', 'onPressIn', 'onPressOut', 'onLongPress']

const MARKS = ['data-fly', 'data-match-w', 'data-pi', 'data-fit-area']
function useRefs(ref, props) {
  const own = useRef(null)
  const k = props && MARKS.find((m) => props[m] !== undefined)
  const key = k ? `${k}:${props[k]}` : null
  useEffect(() => (key ? mark(key, own) : undefined), [key])
  return [own, (n) => { own.current = n; if (typeof ref === 'function') ref(n); else if (ref) ref.current = n }, !!ref || !!key]
}

/** 그리기 — outerAnim/innerAnim 은 움직이는 스타일 */
function draw({ r, props, tag, env, setRef, keep, anim, measure, drop }) {
  const { outer, inner } = r
  const pinh = r.pinh
  const tf = drop ? [] : r.tf
  if (tf.length) outer.transform = rnTransform(tf)
  if (r.origin) outer.transformOrigin = r.origin
  if (r.opacity !== undefined && !(drop && drop.opacity)) outer.opacity = r.opacity
  // 블록 안의 mx-auto — 웹은 폭이 꽉 차지만 RN 은 내용만큼 줄어든다
  // 양쪽 0 + 정해진 폭 + mx-auto 로 띄운 상자 — 웹처럼 가운데로
  if (outer.position === 'absolute' && outer.marginLeft === 'auto' && outer.marginRight === 'auto' && typeof outer.width === 'number') {
    outer.left = '50%'; outer.marginLeft = -outer.width / 2; delete outer.right; delete outer.marginRight
  }
  if (outer.position !== 'absolute' && pinh.parent === 'block' && outer.marginLeft === 'auto' && outer.width === undefined && r.display !== 'inline') { if (outer.maxWidth === undefined) { delete outer.marginLeft; delete outer.marginRight } else outer.width = '100%' }
  // 배치 — 웹 플렉스 자식은 기본이 줄어듦(row 에서 폭이 정해지지 않은 것)
  if (outer.position !== 'absolute') {
    if (pinh.parent === 'row' && outer.flexShrink === undefined && outer.flex === undefined && outer.width === undefined && r.inh.ws !== 'nowrap') outer.flexShrink = 1
    if (r.inline && pinh.parent === 'block' && outer.alignSelf === undefined) outer.alignSelf = JUST[pinh.align] || 'flex-start'
  }
  const isFlex = r.display === 'flex' || r.display === 'inline-flex'
  if (isFlex) { if (!inner.flexDirection) inner.flexDirection = 'row' } else { delete inner.flexDirection; delete inner.alignItems; delete inner.justifyContent; if (r.display !== 'grid') { delete inner.gap } }
  if (r.display === 'grid') { r.gaps = [inner.columnGap ?? inner.gap ?? 0, inner.rowGap ?? inner.gap ?? 0]; delete inner.gap; delete inner.rowGap; delete inner.columnGap }
  if (tag === 'button' && !isFlex && outer.height !== undefined) inner.justifyContent = 'center'

  const handlers = {}
  let press = false
  for (const k of HANDLERS) if (props[k]) { handlers[k] = props[k]; press = true }
  if (props.onClick) { handlers.onPress = props.onClick; press = true }
  if (tag === 'button' && !props.disabled) press = press || !!props.onPointerDown
  const raw = !!props.onPointerMove || !!props.rawTouch // 손가락을 따라가는 것(끌기·키보드 키)은 Pressable 대신 손짓을 그대로 받는다
  if (props.onPointerDown && !raw) handlers.onPressIn = props.onPointerDown
  if (props.onPointerUp && !raw) handlers.onPressOut = props.onPointerUp
  if (handlers.onPressIn || handlers.onPressOut) press = true
  if (props.disabled || raw) press = false
  const a11y = { accessibilityLabel: props['aria-label'], accessible: props['aria-label'] ? true : undefined, accessibilityRole: tag === 'button' ? 'button' : undefined }
  const touch = {}
  for (const k of ['onTouchStart', 'onTouchMove', 'onTouchEnd', 'onTouchCancel', 'onStartShouldSetResponder', 'onMoveShouldSetResponder', 'onMoveShouldSetResponderCapture', 'onResponderGrant', 'onResponderMove', 'onResponderRelease', 'onResponderTerminate', 'onResponderTerminationRequest', 'onStartShouldSetResponderCapture']) if (props[k]) touch[k] = props[k]

  if (raw && !props.disabled) Object.assign(touch, props.rawTouch ? touchKeys(props) : dragKeys(props))

  const rad = radiusOf(inner)
  const outS = (r.shadow || []).filter((s) => !s.inset)
  const inS = (r.shadow || []).filter((s) => s.inset)
  const scroll = r.scrollY || r.scrollX
  const kids = flatten(props.children)
  const plain = !anim && !keep && !press && !outS.length && !inS.length && !r.gradient && !r.bgImage && !scroll && !inner.backgroundColor && !inner.borderWidth && inner.borderTopWidth === undefined && inner.borderBottomWidth === undefined && !r.dark && !props.onLayout && !Object.keys(touch).length
  const L = layoutKids(kids, r, r.inh, plain && tag !== 'button')

  if (L.leaf) {
    return <TextRun list={L.leaf} inh={{ ...L.inh, parent: pinh.parent }} ellipsis={r.ellipsis} style={[outer, inner, r.pe === 'none' ? undefined : null]} />
  }

  const pe = r.pe === 'none' ? (props.pe || 'none') : r.pe === 'box-none' ? 'box-none' : props.pe
  const wrap = r.vars ? (c) => <EnvCtx.Provider value={r.vars}>{c}</EnvCtx.Provider> : (c) => c
  const content = wrap(
    <InhCtx.Provider value={L.inh}>
      {r.gradient ? <GradientFill css={r.gradient} mask={r.mask} env={env} /> : null}
      {r.bgImage ? <BgImage r={r} env={env} w={typeof outer.width === 'number' ? outer.width : 0} h={typeof outer.height === 'number' ? outer.height : 0} /> : null}
      {inS.map((s, i) => <Inset key={i} s={s} rad={rad} bw={inner.borderWidth || 0} />)}
      {L.node}
      {r.dark !== undefined && r.dark < 1 ? <View pointerEvents="none" style={[{ position: 'absolute', left: -(inner.borderWidth || 0), right: -(inner.borderWidth || 0), top: -(inner.borderWidth || 0), bottom: -(inner.borderWidth || 0), backgroundColor: `rgba(0,0,0,${1 - r.dark})` }, rad]} /> : null}
    </InhCtx.Provider>,
  )
  if ((r.gradient && inner.borderRadius) || r.bgImage) inner.overflow = 'hidden'
  if (r.drop && Platform.OS === 'ios') Object.assign(outer, { shadowColor: r.drop.color, shadowOffset: { width: r.drop.x, height: r.drop.y }, shadowRadius: r.drop.blur, shadowOpacity: 1 })

  const onLayout = measure || props.onLayout ? (e) => { measure?.(e); props.onLayout?.(e) } : undefined
  const base = { ref: setRef, collapsable: keep ? false : undefined, pointerEvents: pe, onLayout, ...a11y, ...touch }

  if (scroll) {
    const { paddingTop, paddingBottom, paddingLeft, paddingRight, flexDirection, alignItems, justifyContent, gap, rowGap, columnGap, flexWrap, ...frame } = inner
    const inside = { paddingTop, paddingBottom, paddingLeft, paddingRight, flexDirection: isFlex ? flexDirection : undefined, alignItems, justifyContent, gap, rowGap, columnGap, flexWrap, flexGrow: 1 }
    const S = anim ? AScroll : ScrollView
    if (outer.flex !== undefined) { outer.flexGrow = outer.flex; outer.flexShrink = 1; outer.flexBasis = 0; delete outer.flex }
    const sized = outer.flexGrow !== undefined || outer.height !== undefined || (outer.position === 'absolute')
    return (
      <S {...base} {...(props.scrollProps || {})} style={[{ flexGrow: 0, flexShrink: 1 }, sized && { flexGrow: undefined }, frame, outer, anim]} contentContainerStyle={inside}
        horizontal={!!r.scrollX && !r.scrollY} scrollEnabled={!r.lockY && props.scrollEnabled !== false} nestedScrollEnabled bounces={false} overScrollMode="never" showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled" onScroll={props.onScroll} scrollEventThrottle={16}>{content}</S>
    )
  }

  // 버튼은 꺼져도(disabled) 같은 부품으로 둔다 — 부품이 바뀌면 안의 그림·도장이 새로 만들어져 연출이 다시 돈다
  const btn = press || (tag === 'button' && !raw)
  const C = btn ? (anim ? APress : Pressable) : anim ? AView : View
  const pr = btn ? { ...(press ? handlers : { disabled: true }), unstable_pressDelay: 0, pressRetentionOffset: 12, hitSlop: props.hitSlop } : null
  if (outS.length) {
    const box = { ...inner }
    const fill = { flexGrow: 1, flexShrink: 1 }
    return (
      <C {...base} {...pr} style={[outer, anim]}>
        {outS.map((s, i) => <OutShadow key={i} s={s} rad={rad} fill={inner.backgroundColor} />).reverse()}
        <View style={[box, fill]} pointerEvents={btn ? 'box-none' : undefined}>{content}</View>
      </C>
    )
  }
  return <C {...base} {...pr} style={[inner, outer, anim]}>{content}</C>
}

function vars(card, env) {
  const night = env.theme === 'night'
  const add = card === 'lock' ? (night ? null : CARD_LOCK) : night ? CARD_NIGHT[card] : CARD_LOCK
  return add ? { ...env, vars: { ...env.vars, ...add }, cache: env.cache } : null
}

function useBox(tag, props) {
  let env = useEnv()
  const inh = useInh()
  const css = cssOf(props)
  const v = React.useMemo(() => (css.$card ? vars(css.$card, env) : null), [css.$card, env])
  if (v) env = v
  const r = compute(css, env, inh, tag)
  r.pinh = inh
  r.inlineTag = INLINE.has(tag) && css.display === undefined
  if (v) r.vars = v
  const parentFlex = inh.parent === 'row' || inh.parent === 'col'
  if (r.display === 'inline' || r.display === 'inline-block' || r.display === 'inline-flex') { if (!parentFlex) r.inline = true }
  if ((tag === 'button' || tag === 'label') && css.display === undefined && !parentFlex) r.inline = true
  if (tag === 'button' && css.textAlign === undefined && inh.align !== 'center') r.inh = { ...r.inh, align: 'center' }
  if (r.outer.position === 'absolute') r.inline = false
  if (r.display === 'inline') r.display = 'block'
  if (r.scrollY || r.scrollX) r.wasScroll = true
  const was = useRef(false)
  if (r.scrollY || r.scrollX) was.current = true
  else if (was.current) r.scrollY = true
  return { env, inh, r, css }
}

/** 글자 안(중첩) — 글줄 요소는 Text 로 */
function InText({ tag, props, env, inh }) {
  if (tag === 'br') return <Text>{'\n'}</Text>
  const css = cssOf(props)
  const r = compute(css, env, inh, tag)
  const st = {}
  if (!inh.flat) {
    if (r.inh.color !== inh.color) st.color = color(r.inh.color, env, r.inh.gray)
    if (r.inner.backgroundColor) st.backgroundColor = r.inner.backgroundColor
  }
  const i = tag === 'b' || tag === 'strong' ? { ...r.inh, weight: Math.max(r.inh.weight, 700) } : r.inh
  if (i.size !== inh.size) st.fontSize = i.size
  if (i.family !== inh.family || i.weight !== inh.weight) st.fontFamily = familyOf(i)
  if (i.ls !== inh.ls) st.letterSpacing = i.ls
  if (i.deco && i.deco !== inh.deco) st.textDecorationLine = i.deco
  if (r.opacity !== undefined) st.opacity = r.opacity
  const kids = flatten(props.children).map((c, k) => (isStr(c) ? fixString(c, i) : keyed(c, k)))
  const press = props.onClick || props.onPress
  const body = <Text style={st} onPress={press} suppressHighlighting>{kids.every((c) => typeof c === 'string') ? kids : <InhCtx.Provider value={i}>{kids}</InhCtx.Provider>}</Text>
  // 글자 사이 여백(marginLeft·Right) — 글자 안에는 여백이 없으므로 빈칸 하나의 크기로 낸다(빈칸 폭 ≈ 글자 크기의 1/4)
  const ml = r.outer.marginLeft, mr = r.outer.marginRight
  if (!(ml > 0) && !(mr > 0)) return body
  return <Text>{ml > 0 ? <Text style={{ fontSize: ml * 4 }}> </Text> : null}{body}{mr > 0 ? <Text style={{ fontSize: mr * 4 }}> </Text> : null}</Text>
}

function imgSource(src, gray) {
  if (gray && GRAY[src]) return GRAY[src]
  return typeof src === 'string' ? { uri: src } : src
}
function drawImg({ r, props, setRef, anim, measure, drop }) {
  const { outer, inner } = r
  if (r.tf.length && !drop) outer.transform = rnTransform(r.tf)
  if (r.origin) outer.transformOrigin = r.origin
  if (r.opacity !== undefined && !(drop && drop.opacity)) outer.opacity = r.opacity
  if (r.inline && r.pinh.parent === 'block' && outer.alignSelf === undefined && outer.position !== 'absolute') outer.alignSelf = JUST[r.pinh.align] || 'flex-start'
  const src = imgSource(props.src, r.inh.gray)
  if (outer.width === 'auto') delete outer.width
  if (outer.height === 'auto') delete outer.height
  if ((outer.width === undefined || outer.height === undefined) && outer.aspectRatio === undefined && !(outer.left !== undefined && outer.right !== undefined && outer.top !== undefined && outer.bottom !== undefined)) {
    const a = typeof src === 'number' ? Image.resolveAssetSource(src) : null
    if (a && a.height) {
      const ratio = a.width / a.height
      if (outer.width === undefined && outer.height === undefined) outer.width = a.width
      if (typeof outer.width === 'number') outer.height = outer.width / ratio
      else if (typeof outer.height === 'number') outer.width = outer.height * ratio
      else { outer.aspectRatio = ratio; outer.width = outer.width; outer.height = outer.height } // 적지 않은 쪽은 undefined 로 남겨 그림 본래 크기가 끼어들지 않게
    }
  }
  if (r.drop && Platform.OS === 'ios') Object.assign(outer, { shadowColor: r.drop.color, shadowOffset: { width: r.drop.x, height: r.drop.y }, shadowRadius: r.drop.blur, shadowOpacity: 1 })
  const mode = r.fit === 'cover' ? 'cover' : r.fit === 'contain' ? 'contain' : 'stretch'
  const common = { source: src, resizeMode: mode, fadeDuration: 0 }
  const cut = r.clip && /inset\(([\d.]+)%/.exec(r.clip)
  if (cut) {
    const c = +cut[1] / 100
    return <View pointerEvents="none" style={[outer, inner]}><View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: `${(1 - c) * 100}%`, overflow: 'hidden' }}><Image {...common} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: `${100 / (1 - c)}%`, width: '100%' }} /></View></View>
  }
  if (anim) return <AView ref={setRef} pointerEvents="none" onLayout={measure} style={[outer, inner, anim]}><Image {...common} onLoad={props.onLoad} style={{ width: '100%', height: '100%' }} /></AView>
  return <Image ref={setRef} {...common} onLoad={props.onLoad} onError={props.onError} style={[outer, inner]} pointerEvents="none" />
}
const SVG_INH = ['fill', 'stroke', 'strokeWidth', 'strokeLinecap', 'strokeLinejoin', 'opacity']
const G = shapes.g
function drawSvg({ r, props, setRef, anim, measure, drop, env }) {
  const { outer, inner } = r
  if (r.tf.length && !drop) outer.transform = rnTransform(r.tf)
  if (r.opacity !== undefined && !(drop && drop.opacity)) outer.opacity = r.opacity
  if (r.origin) outer.transformOrigin = r.origin
  if (r.inline && r.pinh.parent === 'block' && outer.alignSelf === undefined && outer.position !== 'absolute') outer.alignSelf = JUST[r.pinh.align] || 'flex-start'
  if (outer.width === undefined && props.width !== undefined) outer.width = px(props.width, env)
  if (outer.height === undefined && props.height !== undefined) outer.height = px(props.height, env)
  const vb = String(props.viewBox || '').split(/\s+/).map(Number)
  if ((outer.width === undefined) !== (outer.height === undefined) && vb[3]) outer.aspectRatio = vb[2] / vb[3]
  const C = anim ? AView : View
  return (
    <C ref={setRef} pointerEvents="none" onLayout={measure} style={[inner, outer, { overflow: 'visible' }, anim]}>
      <InhCtx.Provider value={r.inh}><SvgRoot width="100%" height="100%" viewBox={props.viewBox} preserveAspectRatio={props.preserveAspectRatio} style={{ overflow: 'visible' }}>{SVG_INH.some((k) => props[k] !== undefined) ? <G {...Object.fromEntries(SVG_INH.filter((k) => props[k] !== undefined).map((k) => [k, props[k]]))}>{props.children}</G> : props.children}</SvgRoot></InhCtx.Provider>
    </C>
  )
}
function drawInput({ r, props, env, setRef }) {
  const { outer, inner, inh } = r
  if (outer.flexShrink === undefined && r.pinh.parent === 'row') outer.flexShrink = 1
  const st = { color: color(inh.color, env), fontFamily: familyOf(inh), fontSize: inh.size, textAlign: inh.align, padding: 0, paddingVertical: 0, includeFontPadding: false }
  return (
    <TextInput ref={setRef} value={props.value} defaultValue={props.defaultValue} placeholder={props.placeholder} placeholderTextColor={color(props.placeholderColor || 'var(--c-B5A493,#B5A493)', env)} maxLength={props.maxLength} autoFocus={props.autoFocus}
      onChangeText={(t) => props.onChange?.({ target: { value: t }, currentTarget: { value: t } })} onFocus={props.onFocus} onBlur={props.onBlur} returnKeyType={props.enterKeyHint || 'done'} autoCapitalize={props.autoCapitalize === 'off' ? 'none' : props.autoCapitalize || 'none'} autoCorrect={false} spellCheck={false}
      onSubmitEditing={() => { props.onKeyDown?.({ key: 'Enter', preventDefault() {}, nativeEvent: {} }); props.onSubmit?.() }} submitBehavior={props.keepFocus ? 'submit' : 'blurAndSubmit'} accessibilityLabel={props['aria-label']} allowFontScaling={false} underlineColorAndroid="transparent"
      keyboardAppearance={env.theme === 'night' ? 'dark' : 'light'} selectionColor={color('var(--c-FD9F76,#FD9F76)', env)} editable={!props.disabled} showSoftInputOnFocus={props.inputMode !== 'none'} style={[st, inner, outer]} />
  )
}

function render(tag, a) {
  if (a.r.display === 'none') return null
  if (tag === 'img') return drawImg(a)
  if (tag === 'svg') return drawSvg(a)
  if (tag === 'input') return drawInput(a)
  return draw({ ...a, tag })
}

const Static = forwardRef(({ tag, props, box }, ref) => {
  const [, setRef, keep] = useRefs(ref, props)
  return render(tag, { ...box, props, setRef, keep })
})
/** 가운데 맞춤처럼 자기 크기 % 로 옮기는 것 — 크기를 잰 뒤 옮긴다 */
const Pct = forwardRef(({ tag, props, box }, ref) => {
  const [, setRef, keep] = useRefs(ref, props)
  const m = useMotion({ initial: false, animate: tfObj(box.r.tf), transition: { duration: 0 } }, box.env)
  return render(tag, { ...box, props, setRef, keep, anim: m.style, measure: m.measure, drop: { tf: true } })
})
const Trans = forwardRef(({ tag, props, box }, ref) => {
  const [, setRef, keep] = useRefs(ref, props)
  const { r } = box
  const spec = r.transition
  const v = {}
  const has = (k) => new RegExp(`(^|[\\s,])(${k}|all)(?=[\\s,]|$)`).test(spec)
  const tf = has('transform')
  if (tf || r.tf.length) { const t = tfObj(r.tf); Object.assign(v, { scale: t.scale ?? 1, x: t.x ?? 0, y: t.y ?? 0 }); if (t.rotate !== undefined) v.rotate = t.rotate; if (t.scaleX !== undefined) v.scaleX = t.scaleX }
  if (has('opacity')) v.opacity = r.opacity ?? 1
  for (const k of ['width', 'height', 'left', 'top']) if (has(k) && r.outer[k] !== undefined) v[k] = r.outer[k]
  if (/background|border-color|all/.test(spec) && !(r.shadow || []).some((s) => !s.inset)) {
    if (/background/.test(spec) && r.inner.backgroundColor) v.backgroundColor = r.inner.backgroundColor
    if (/border-color/.test(spec) && r.inner.borderColor) v.borderColor = r.inner.borderColor
  }
  const m = useTransition(v, spec, box.env)
  return render(tag, { ...box, props, setRef, keep, anim: m.style, measure: m.measure, drop: { tf: true, opacity: v.opacity !== undefined } })
})
const Motion = forwardRef(({ tag, props, box }, ref) => {
  const [, setRef, keep] = useRefs(ref, props)
  const { r } = box
  const s = tfObj(r.tf)
  if (r.opacity !== undefined) s.opacity = r.opacity
  const m = useMotion({ initial: props.initial, animate: props.animate, exit: props.exit, transition: props.transition, onAnimationComplete: props.onAnimationComplete, statics: s }, box.env)
  return render(tag, { ...box, props, setRef, keep, anim: m.style, measure: m.measure, drop: { tf: true, opacity: true } })
})

function create(tag, motion) {
  const El = forwardRef((props, ref) => {
    const box = useBox(tag, props)
    const sticky = useRef(null)
    if (box.inh.inText) {
      if ((INLINE.has(tag) || tag === 'button') && !motion && kindOf({ type: El, props }) === 'text') return <InText tag={tag} props={props} env={box.env} inh={box.inh} />
      box.r.inh = { ...box.r.inh, inText: false }
    }
    if (!sticky.current) sticky.current = motion ? Motion : box.r.transition ? Trans : hasPct(box.r.tf) ? Pct : Static
    const C = sticky.current
    return <C ref={ref} tag={tag} props={props} box={box} />
  })
  El.__tag = tag
  if (motion) El.__motion = true
  El.displayName = motion ? `motion.${tag}` : tag
  return El
}

const cache = {}
export const el = (tag) => { if (!cache[tag]) cache[tag] = SVGSET.has(tag) ? shapes[tag] : create(tag, false); return cache[tag] }
const mcache = {}
export const motionEl = (tag) => { if (!mcache[tag]) mcache[tag] = create(tag, true); return mcache[tag] }
