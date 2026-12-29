/* global localStorage */
// 학습하고 홈에 돌아오면 바뀐 값을 보여 준다 — 직전에 홈에서 본 값을 기억해 두고 불꽃 → 데일리 → 통계 순으로 바꾼다.
import { useEffect, useRef, useState } from 'react'
import { feel, sfx, vibe } from '../../lib/feel'
import { todayDone } from '../streak/StreakSheet'

const KEY = 'hv2:homeSnap'
const START = 180 // 카드가 보이기 시작하면 바로(등장은 0.4초)
const GAP = 160
const FIELDS = { flame: ['days', 'lit'], daily: ['reviewDone', 'reviewDue', 'newDone', 'newTarget'], weak: ['weak'] }

let mem = null
function read() {
  if (mem) return mem
  try { mem = JSON.parse(localStorage.getItem(KEY) || 'null') } catch { mem = null }
  return mem
}
function write(snap) {
  mem = snap
  try { localStorage.setItem(KEY, JSON.stringify(snap)) } catch { /* noop */ }
}

const localDate = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}` }

function snapOf(home, lang) {
  const s = home.streak || {}
  const t = home.today || {}
  return {
    date: s.farm?.days?.[s.farm.today_idx]?.date || localDate(), // 서버의 '오늘'
    lang: lang || null,
    days: s.days ?? 0,
    lit: s.farm ? todayDone(s.farm) : !!s.studied_today,
    reviewDone: t.review_done ?? 0,
    reviewDue: t.review_due ?? 0,
    newDone: t.new_done ?? 0,
    newTarget: t.new_target ?? 0,
    weak: home.stats?.weak_count ?? 0,
  }
}

const comparable = (a, b) => !!a && !!b && a.date === b.date && (!a.lang || !b.lang || a.lang === b.lang)
const pick = (snap, group) => Object.fromEntries(FIELDS[group].map((k) => [k, snap[k]]))
const differs = (a, b, group) => FIELDS[group].some((k) => a[k] !== b[k])

/** 목표를 채웠나 — 목표가 0이어도 하나라도 했으면 완료(데일리 카드와 같은 규칙) */
export const rowFull = (done, total) => done >= total && (total > 0 || done > 0)

const SOUND = {
  ignite: () => feel.reward(), // 연속 학습 농장이 자랄 때와 같은 소리
  days: () => feel.orbArrive(), // 연속 일수가 바뀔 때
  daily: () => feel.orbArrive(),
  goal: () => { sfx.match(); vibe.tap() },
  weak: () => feel.pop(),
}

/**
 * values: 지금 카드에 보일 값(없으면 null) / fx: 묶음별 { id, from } — 있으면 from 에서 새 값으로 연출한다.
 * hold: 새단장 선물·선물 상자가 떠 있는 동안 / isBusy: 다른 시트가 떠 있나(끝날 때까지 기다린다)
 */
export function useHomeChanges(home, lang, { hold, isBusy }) {
  const cur = home ? snapOf(home, lang) : null
  const curKey = cur ? JSON.stringify(cur) : ''
  const [shown, setShown] = useState(read)
  const [fx, setFx] = useState({})
  const shownRef = useRef(shown)
  const busyRef = useRef(isBusy)
  busyRef.current = isBusy
  const seq = useRef(0)

  useEffect(() => {
    if (!cur) return undefined
    const set = (snap) => { shownRef.current = snap; write(snap); setShown(snap) }
    const base = shownRef.current
    // 처음 보는 사용자·날짜가 바뀜·학습 언어가 바뀜 — 연출 없이 그대로
    if (!comparable(base, cur)) { setFx({}); set(cur); return undefined }
    const queue = Object.keys(FIELDS).filter((g) => differs(base, cur, g))
    if (!queue.length) { set({ ...cur, lang: cur.lang || base.lang }); return undefined }
    if (hold) return undefined

    const timers = []
    const later = (fn, ms) => timers.push(setTimeout(fn, ms))
    const apply = (group, patch) => {
      const prev = shownRef.current
      const next = { ...prev, date: cur.date, lang: cur.lang || prev.lang, ...patch }
      seq.current += 1
      const id = seq.current
      setFx((f) => ({ ...f, [group]: { id, from: prev } }))
      set(next)
    }
    const run = () => {
      if (busyRef.current()) { later(run, 300); return }
      let at = 0
      queue.forEach((group) => {
        const from = shownRef.current
        if (group === 'flame' && !from.lit && cur.lit) {
          // 먼저 불을 붙이고, 그다음 숫자를 올린다
          later(() => { apply('flame', { lit: true }); SOUND.ignite() }, at)
          if (cur.days !== from.days) {
            at += GAP
            later(() => { apply('flame', { days: cur.days }); if (cur.days > from.days) SOUND.days() }, at)
          }
        } else if (group === 'flame') {
          later(() => { apply('flame', pick(cur, 'flame')); if (cur.days > from.days) SOUND.days() }, at)
        } else if (group === 'daily') {
          const up = cur.reviewDone > from.reviewDone || cur.newDone > from.newDone
          const goal = (!rowFull(from.reviewDone, from.reviewDue) && rowFull(cur.reviewDone, cur.reviewDue))
            || (!rowFull(from.newDone, from.newTarget) && rowFull(cur.newDone, cur.newTarget))
          later(() => { apply('daily', pick(cur, 'daily')); if (goal) SOUND.goal(); else if (up) SOUND.daily() }, at)
        } else {
          later(() => { apply('weak', pick(cur, 'weak')); SOUND.weak() }, at)
        }
        at += GAP
      })
    }
    later(run, START)
    return () => timers.forEach(clearTimeout)
  }, [curKey, hold]) // eslint-disable-line react-hooks/exhaustive-deps

  const values = !cur ? null : comparable(shown, cur) ? shown : cur
  return { values, fx }
}
