import { bookDirector } from '../src/v2/pages/learn/session'

const W = (n) => Array.from({ length: n }, (_, i) => ({ id: i + 1, word: `w${i}`, meaning: `m${i}`, distractors: ['a', 'b', 'c'], is_new: i === 0 }))
const wordsIn = (items) => items.filter((x) => x.kind === 'q').flatMap((x) => (x.q.type === 'match' ? x.q.pairs : [x.q.word])).map((w) => w.id)

test('고른 유형만 나오고 단어마다 한 번씩', () => {
  for (const types of [['mc'], ['spell'], ['match'], ['mc', 'spell'], ['mc', 'match'], ['spell', 'match'], ['mc', 'spell', 'match']]) {
    for (const n of [1, 2, 3, 4, 5, 6, 9, 10, 17, 100]) {
      const items = bookDirector(W(n), {}, types).initial()
      expect(wordsIn(items)).toEqual(W(n).map((w) => w.id))
      const used = new Set(items.filter((x) => x.kind === 'q').map((x) => x.q.type))
      if (!(n === 1 && types.length === 1)) used.forEach((t) => expect(types).toContain(t))
      items.forEach((x) => { if (x.q?.type === 'match') expect(x.q.pairs.length).toBeGreaterThan(1) })
      if (n >= 10) expect(used.size).toBe(types.length)
      expect(items.filter((x) => x.kind === 'info')).toHaveLength(1)
      expect(items[0].kind).toBe('info')
    }
  }
})
