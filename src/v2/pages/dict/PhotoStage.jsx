import { useEffect, useMemo, useRef, useState } from 'react'
import { Image, PanResponder, StyleSheet, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'

const MAX = 5
const DOUBLE = 2.5 // 두 번 톡 쳤을 때 배율
const TAP_MOVE = 8

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

/** 확대·이동 값이 사진이 상자 밖으로 벗어나지 않게 */
function fitIn(g, s, x, y) {
  const mx = Math.max(0, (g.cw * s - g.bw) / 2)
  const my = Math.max(0, (g.ch * s - g.bh) / 2)
  return { s, x: clamp(x, -mx, mx), y: clamp(y, -my, my) }
}

/** 고른 단어들 — 같은 줄에 이어지면 상자 하나로 */
function joinLines(items) {
  const out = []
  items.forEach(({ i, r }) => {
    const last = out[out.length - 1]
    const h = last ? Math.min(last.r.h, r.h) : 0
    if (last && i === last.i + 1 && Math.abs(last.r.y + last.r.h / 2 - r.y - r.h / 2) < h * 0.6 && r.x >= last.r.x) {
      const y = Math.min(last.r.y, r.y)
      last.r = { x: last.r.x, y, w: Math.max(last.r.x + last.r.w, r.x + r.w) - last.r.x, h: Math.max(last.r.y + last.r.h, r.y + r.h) - y }
      last.i = i
    } else out.push({ key: i, i, r })
  })
  return out
}

/** 고른 표시 — 글자가 읽히게 안은 옅게, 선 굵기는 확대해도 화면에서 2 */
function Picked({ r, scale }) {
  const line = useAnimatedStyle(() => ({ borderWidth: 2 / scale.value }))
  return <Animated.View pointerEvents="none" style={[styles.picked, { left: r.x, top: r.y, width: r.w, height: r.h }, line]} />
}

/**
 * 찍은 사진 — 두 손가락으로 확대(1~5배), 한 손가락으로 이동, 두 번 톡 치면 확대/원래대로.
 * 사진과 단어 표시는 같은 뷰에 올려 함께 움직인다. 톡(8px 미만)은 단어 선택.
 *
 * words: 앱이 읽은 단어(boundingBox), marked: 표시할 단어 번호, picked: 고른 단어 번호
 */
export default function PhotoStage({ uri, pw, ph, words, marked, picked, labelOf, onTapWord }) {
  const [box, setBox] = useState({ w: 0, h: 0 })
  const fit = pw && ph && box.w && box.h ? Math.min(box.w / pw, box.h / ph) : 0
  const cw = pw * fit
  const ch = ph * fit

  const scale = useSharedValue(1)
  const tx = useSharedValue(0)
  const ty = useSharedValue(0)

  const rects = useMemo(() => {
    const out = new Map()
    marked.concat(picked).forEach((i) => {
      const b = words[i]?.boundingBox
      if (b) out.set(i, { x: (b.left ?? b.x ?? 0) * fit - 2, y: (b.top ?? b.y ?? 0) * fit - 1, w: b.width * fit + 4, h: b.height * fit + 2 })
    })
    return out
  }, [words, marked, picked, fit])

  const groups = useMemo(() => joinLines(picked.filter((i) => rects.has(i)).map((i) => ({ i, r: rects.get(i) }))), [picked, rects])

  // 손짓 처리는 한 번만 만들고, 바뀌는 값은 ref 로 읽는다
  const geo = useRef({})
  geo.current = { bw: box.w, bh: box.h, cw, ch, rects, marked, onTapWord }
  const view = useRef({ s: 1, x: 0, y: 0 })
  const origin = useRef({ x: 0, y: 0 })
  const node = useRef(null)

  const apply = useRef((next, smooth) => {
    view.current = next
    const set = (sv, v) => { sv.value = smooth ? withTiming(v, { duration: 220 }) : v }
    set(scale, next.s); set(tx, next.x); set(ty, next.y)
  }).current

  const measure = () => node.current?.measure((x, y, w, h, pageX, pageY) => { if (pageX !== undefined) origin.current = { x: pageX, y: pageY } })

  useEffect(() => { apply({ s: 1, x: 0, y: 0 }) }, [uri, fit, apply])

  // 목록에서 고른 단어가 확대한 화면 밖에 있으면 그 자리로 옮긴다
  useEffect(() => {
    const { s, x, y } = view.current
    const r = groups[0]?.r
    if (!r || s <= 1.01) return
    const g = geo.current
    const cx = r.x + r.w / 2 - g.cw / 2
    const cy = r.y + r.h / 2 - g.ch / 2
    if (Math.abs(x + cx * s) + (r.w * s) / 2 <= g.bw / 2 && Math.abs(y + cy * s) + (r.h * s) / 2 <= g.bh / 2) return
    apply(fitIn(g, s, -cx * s, -cy * s), true)
  }, [picked]) // eslint-disable-line react-hooks/exhaustive-deps

  const pan = useMemo(() => {
    let drag = null // { key, … } — 손가락 구성이 바뀌면 새로 잡는다
    let down = null
    let lastTap = null

    /** 상자 가운데 기준 손가락 자리 */
    const at = (t) => ({ x: t.pageX - origin.current.x - geo.current.bw / 2, y: t.pageY - origin.current.y - geo.current.bh / 2 })

    const tap = (p) => {
      const g = geo.current
      const { s, x, y } = view.current
      const now = Date.now()
      if (lastTap && now - lastTap.t < 280 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 30) {
        lastTap = null
        if (s > 1.01) apply({ s: 1, x: 0, y: 0 }, true)
        else apply(fitIn(g, DOUBLE, p.x - ((p.x - x) / s) * DOUBLE, p.y - ((p.y - y) / s) * DOUBLE), true)
        return
      }
      lastTap = { t: now, x: p.x, y: p.y }
      const px = (p.x - x) / s + g.cw / 2
      const py = (p.y - y) / s + g.ch / 2
      const slop = 6 / s // 화면에서 6px 안쪽이면 그 단어
      let best = null
      let near = slop
      g.marked.forEach((i) => {
        const r = g.rects.get(i)
        if (!r) return
        const d = Math.hypot(Math.max(r.x - px, 0, px - r.x - r.w), Math.max(r.y - py, 0, py - r.y - r.h))
        if (d <= near) { near = d; best = i }
      })
      if (best !== null) g.onTapWord(best)
    }

    const move = (e) => {
      const touches = e.nativeEvent.touches
      if (!touches.length || !down) return
      const g = geo.current
      const a = at(touches[0])
      if (touches.length >= 2) {
        down.moved = true
        const b = at(touches[1])
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
        const dist = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))
        const key = `2:${touches[0].identifier}:${touches[1].identifier}`
        if (drag?.key !== key) {
          const { s, x, y } = view.current
          drag = { key, dist, s, qx: (mid.x - x) / s, qy: (mid.y - y) / s } // 손가락 가운데 밑의 사진 자리
          return
        }
        const s = clamp((drag.s * dist) / drag.dist, 1, MAX)
        apply(fitIn(g, s, mid.x - drag.qx * s, mid.y - drag.qy * s))
        return
      }
      const key = `1:${touches[0].identifier}`
      if (drag?.key !== key) { drag = { key, a, from: view.current }; return }
      const dx = a.x - drag.a.x
      const dy = a.y - drag.a.y
      if (Math.hypot(dx, dy) >= TAP_MOVE) down.moved = true
      if (down.moved) apply(fitIn(g, drag.from.s, drag.from.x + dx, drag.from.y + dy))
    }

    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: (e) => {
        measure()
        const t = e.nativeEvent
        down = { t: Date.now(), pageX: t.pageX, pageY: t.pageY, moved: e.nativeEvent.touches.length > 1 }
        drag = null
      },
      onPanResponderStart: move,
      onPanResponderMove: move,
      onPanResponderEnd: () => { drag = null },
      onPanResponderRelease: () => {
        if (down && !down.moved && Date.now() - down.t < 500) tap(at(down))
        down = null
      },
      onPanResponderTerminate: () => { down = null; drag = null },
    })
  }, [apply])

  const moving = useAnimatedStyle(() => ({ transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: scale.value }] }))
  const on = new Set(picked)

  return (
    <View ref={node} collapsable={false} style={styles.stage}
      onLayout={(e) => { const { width, height } = e.nativeEvent.layout; setBox({ w: width, h: height }); measure() }}
      {...pan.panHandlers}>
      {uri && fit > 0 ? (
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: (box.w - cw) / 2, top: (box.h - ch) / 2, width: cw, height: ch }, moving]}>
          {/* resizeMethod="scale" — 안 그러면 Android 가 상자 크기로 줄여 읽어 확대했을 때 뭉개진다 */}
          <Image source={{ uri }} resizeMethod="scale" resizeMode="stretch" fadeDuration={0} accessibilityLabel="촬영한 사진" style={StyleSheet.absoluteFill} />
          {marked.map((i) => {
            const r = rects.get(i)
            if (!r || on.has(i)) return null
            return <View key={i} accessible accessibilityRole="button" accessibilityLabel={labelOf(i)} onAccessibilityTap={() => onTapWord(i)} style={[styles.mark, { left: r.x, top: r.y, width: r.w, height: r.h }]} />
          })}
          {groups.map((g) => <Picked key={g.key} r={g.r} scale={scale} />)}
        </Animated.View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  stage: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden' },
  mark: { position: 'absolute', borderRadius: 3, backgroundColor: 'rgba(255,226,60,0.28)' },
  picked: { position: 'absolute', borderRadius: 3, borderColor: '#F08A00', backgroundColor: 'rgba(255,150,40,0.14)' },
})
