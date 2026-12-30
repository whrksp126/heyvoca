import { shieldedDays } from '../src/v2/lib/shieldedDays'

const week = (states, todayIdx) => states.map((state, i) => ({ date: `2026-12-${20 + i}`, state, today: i === todayIdx }))

test('어제까지 이어진 보호권 날만 센다', () => {
  const d = week(['studied', 'protected', 'studied', 'protected', 'protected', 'today', 'future'], 5)
  expect(shieldedDays(d, [])).toEqual({ fresh: ['2026-12-24', '2026-12-23'], known: true })
})
test('이미 안내한 날은 다시 묻지 않는다', () => {
  const d = week(['studied', 'protected', 'today', 'future', 'future', 'future', 'future'], 2)
  expect(shieldedDays(d, ['2026-12-21']).fresh).toEqual([])
})
test('어제 학습했거나 자료가 없으면 없다', () => {
  expect(shieldedDays(week(['protected', 'studied', 'today'], 2), []).fresh).toEqual([])
  expect(shieldedDays(undefined, []).fresh).toEqual([])
  expect(shieldedDays(week(['today'], 0), []).fresh).toEqual([])
})
test('묶음 첫날까지 이어지면 개수를 확신하지 않는다', () => {
  expect(shieldedDays(week(['protected', 'protected', 'today'], 2), [])).toEqual({ fresh: ['2026-12-21', '2026-12-20'], known: false })
})
