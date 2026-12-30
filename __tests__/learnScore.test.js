import { canHint, givenCount, kataSlots, scoreOf } from '../src/v2/pages/learn/score'
import { reviewDirector } from '../src/v2/pages/learn/session'

const W = Array.from({ length: 10 }, (_, i) => ({ id: i + 1, word: `word${i}`, meaning: `뜻${i}`, language: 'en' }))

/** 첫 풀이에서 missFirst 의 단어를 틀리고, 복습에서도 again 번 더 틀린다 */
function play(missFirst, again) {
  const d = reviewDirector(W, { quiz_listen: false })
  const queue = [...d.initial()]
  const answers = []
  const left = new Map(missFirst.map((id) => [id, again]))
  for (let p = 0; p < queue.length; p++) {
    const it = queue[p]
    if (it.kind === 'q') {
      const items = (it.q.type === 'match' ? it.q.pairs : [it.q.word]).map((w) => {
        if (it.role === 'main') return { w, ok: !missFirst.includes(w.id) }
        const n = left.get(w.id); left.set(w.id, n - 1)
        return { w, ok: n <= 0 }
      })
      const r = { kind: items.every((x) => x.ok) ? 'correct' : 'wrong', items }
      answers.push({ ...r, role: it.role })
      queue.splice(p + 1, 0, ...d.after(it, r, 0))
    }
    if (p === queue.length - 1) queue.push(...d.end())
  }
  return answers
}

test('복습에서 몇 번을 더 틀려도 결과는 학습한 단어 10개 기준', () => {
  const a = play([1, 4, 9], 4)
  expect(a.length).toBeGreaterThan(10)
  const s = scoreOf(a)
  expect([s.right, s.total, s.rate]).toEqual([7, 10, 70])
  expect(s.words.filter((x) => !x.ok).map((x) => x.w.id)).toEqual([1, 4, 9])
})

test('다 맞히면 10/10', () => {
  const s = scoreOf(play([], 0))
  expect([s.right, s.total]).toEqual([10, 10])
})

const slots = (n) => Array(n).fill(true)
test('한 글자 답은 미리 채우지 않는다', () => {
  expect([0, 1, 2, 4, 5].map((n) => givenCount(slots(n)))).toEqual([0, 0, 1, 1, 2])
  expect(givenCount([false, true])).toBe(0) // 문장부호 + 한 글자
})

test('힌트는 직접 쓸 칸을 하나는 남긴다', () => {
  expect(canHint(slots(1), 0, [false])).toBe(false)
  expect(canHint(slots(2), 1, [false, false])).toBe(false)
  expect(canHint(slots(3), 1, [false, false, false])).toBe(true)
  expect(canHint(slots(3), 1, [false, true, false])).toBe(false)
})

test('가타카나 단어는 장음 자리에 쳐도 가타카나로 보인다', () => {
  expect(kataSlots([...'サークル'])).toEqual([true, true, true, true])
  expect(kataSlots([...'コーヒー'])).toEqual([true, true, true, true])
  expect(kataSlots([...'Tシャツ'])).toEqual([true, true, true, true])
  expect(kataSlots([...'らーめん'])).toEqual([false, false, false, false])
  expect(kataSlots([...'ビーだま'])).toEqual([true, true, false, false])
  expect(kataSlots([...'けしゴム'])).toEqual([false, false, true, true])
  expect(kataSlots([...'apple'])).toEqual([false, false, false, false, false])
})
