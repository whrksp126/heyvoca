import { buildWidgetPlan } from '../src/v2/lib/widgetPlan'

// 12/20 부터 7일. states 의 마지막 뒤는 앞날
const streak = (states, o = {}) => ({
  days: 0, best: 0, shields: 0, ...o,
  farm: {
    today_idx: states.length - 1,
    days: Array.from({ length: 7 }, (_, i) => ({ date: `2026-12-${20 + i}`, state: states[i] || 'future' })),
  },
})
const S = 'studied'; const P = 'protected'; const T = 'today'

test('오늘 학습 전 — 오늘 칸만 T', () => {
  expect(buildWidgetPlan(streak([S, S, T], { days: 12, best: 20 }))[0]).toEqual({ d: '2026-12-22', n: 12, l: 0, c: 'SSTFFFF', t: 2, m: '' })
})
test('오늘 학습 완료 → 다음 날은 다시 학습 전, 숫자는 그대로', () => {
  const p = buildWidgetPlan(streak([S, S, S], { days: 13, best: 20 }))
  expect(p[0]).toEqual({ d: '2026-12-22', n: 13, l: 1, c: 'SSSFFFF', t: 2, m: '' })
  expect(p[1]).toEqual({ d: '2026-12-23', n: 13, l: 0, c: 'SSSTFFF', t: 3, m: '' })
})
test('일곱째 날을 채우면 다음 날 새 7일이 시작된다', () => {
  const p = buildWidgetPlan(streak([S, S, S, S, S, S, S], { days: 14, best: 14 }))
  expect(p[0].c).toBe('SSSSSSS')
  expect(p[1]).toMatchObject({ d: '2026-12-27', n: 14, c: 'TFFFFFF', t: 0 })
})
test('보호권이 충분하면 빈 날을 지키고 숫자가 이어진다', () => {
  const p = buildWidgetPlan(streak([S, S], { days: 5, best: 5, shields: 1 }))
  expect(p[2]).toMatchObject({ n: 6, c: 'SSPTFFF', t: 3, m: 'shield' })
  // 이틀째 비면 모자라서 멈춤 — 숫자는 그대로, 칸은 오늘부터
  expect(p[3]).toMatchObject({ n: 5, c: 'TFFFFFF', t: 0, m: '' })
})
test('오래 안 열면 쉬는 장면, 8일을 비우면 0일', () => {
  const p = buildWidgetPlan(streak([S], { days: 30, best: 30 }))
  expect(p[3]).toMatchObject({ n: 30, m: '' })
  expect(p[4]).toMatchObject({ n: 30, m: 'gone' })
  expect(p[8]).toMatchObject({ n: 30, m: 'gone' })
  expect(p[9]).toMatchObject({ n: 0, m: 'gone' })
  expect(p).toHaveLength(10)
})
test('끊긴 뒤 다시 들어오면 다시 시작, 처음 쓰는 사람은 평소 장면', () => {
  expect(buildWidgetPlan(streak([T], { best: 9 }))[0]).toMatchObject({ n: 0, m: 'restart' })
  expect(buildWidgetPlan(streak([T]))[0]).toMatchObject({ n: 0, m: '' })
})
test('어제를 보호권으로 지킨 날, 100일 기념', () => {
  expect(buildWidgetPlan(streak([S, P, T], { days: 8, best: 8 }))[0].m).toBe('shield')
  expect(buildWidgetPlan(streak([S, S], { days: 100, best: 100 }))[0].m).toBe('record')
  expect(buildWidgetPlan(streak([S, T], { days: 100, best: 100 }))[0].m).toBe('')
})
test('자료가 없으면 보내지 않는다', () => {
  expect(buildWidgetPlan(undefined)).toEqual([])
  expect(buildWidgetPlan({ days: 3 })).toEqual([])
})
