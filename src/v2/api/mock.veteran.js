// 더미 '오래 쓴 사용자' 시나리오 — 스토어 스크린샷 캡처용(HV_MOCK=veteran, 일본어는 veteran-ja).
// 오늘 할 일을 끝내 불꽃이 켜졌고, 43일 연속·보석·통계가 차 있는 상태. 더미 모드에서만 쓴다.
const w = (word, meaning, pos = '명사') => ({ word, meaning, pos })
const date = (ago) => { const t = new Date(Date.now() - ago * 864e5); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}` }
const STREAK = 43

export const VETERAN_STORE = { gems: 640, avatar: 'happy', owned: { shield: 3, combo: 2, hint: 12 } }

export const veteranHome = (base) => ({
  ...base,
  review_ready: true,
  today: { review_due: 24, review_done: 24, new_target: 10, new_done: 10, cleared: true },
  streak: {
    ...base.streak,
    days: STREAK, best: STREAK, studied_today: true, week: [1, 1, 1, 1, 1, 1, 1], shields: VETERAN_STORE.owned.shield,
    farm: {
      week_start: date(0), today_idx: 0, stage: 1, late_gift: null, harvest: [], harvest_total: 6, gold: 0,
      days: Array.from({ length: 7 }, (_, i) => ({ date: date(-i), state: i ? 'future' : 'studied', today: !i, gift: null })),
    },
  },
  daily: { done: 34, target: 34 },
  stats: { weak_count: 14 },
  gift: null,
})

// 넘침 점검(HV_MOCK=veteran_big)
export const VETERAN_BIG_STATS = { best_combo: { now: 123, best: 456 }, weekly_words: 12345, streak_days: { now: 999, best: 9999 }, learned_words: 12345, perfect_count: 12345 }
export const veteranBigHome = (base) => {
  const h = veteranHome(base)
  return { ...h, streak: { ...h.streak, days: 999, best: 9999 }, stats: { weak_count: 1234 } }
}

export const veteranMe = (base) => ({ ...base, level: { lv: 12, name: '꾸준한 학습자', score: 640, next_threshold: 900, progress: 0.71 } })

const WEAK = [
  [w('reluctant', '꺼리는, 마지못한', '형용사'), 6, 11], [w('inevitable', '불가피한', '형용사'), 5, 10], [w('vulnerable', '취약한', '형용사'), 5, 9],
  [w('comprehend', '이해하다', '동사'), 4, 9], [w('ambiguous', '애매한', '형용사'), 4, 8], [w('negotiate', '협상하다', '동사'), 3, 8],
  [w('deadline', '마감 기한'), 3, 7], [w('evaluate', '평가하다', '동사'), 3, 7], [w('crucial', '결정적인', '형용사'), 2, 6],
  [w('resilience', '회복력'), 2, 6], [w('anticipate', '예상하다', '동사'), 2, 5], [w('adequate', '충분한', '형용사'), 2, 5],
  [w('gradual', '점진적인', '형용사'), 1, 4], [w('priority', '우선순위'), 1, 4],
].map(([x, wrong, seen], i) => ({ ...x, wrong, seen, lastAgo: Math.floor(i / 3), history: [Math.floor(i / 3), i % 3 + 4, 9] }))

const MASTERED = [
  w('essential', '필수적인', '형용사'), w('achieve', '성취하다', '동사'), w('efficient', '효율적인', '형용사'),
  w('candidate', '후보자'), w('cooperate', '협력하다', '동사'), w('flexible', '유연한', '형용사'), w('benefit', '혜택'), w('expand', '확장하다', '동사'),
].map((x, i) => ({ ...x, seen: 8, right: 8 - (i % 2), run: 6 - (i % 3), lastAgo: Math.floor(i / 2) }))

/** 이번 주는 오늘까지만 채운다(앞으로 올 날은 0) */
function week() {
  const today = (new Date().getDay() + 6) % 7
  const full = [[18, 46, 3], [22, 58, 4], [15, 37, 2], [24, 61, 4], [19, 49, 3], [27, 70, 4], [21, 52, 3]]
  return {
    days: full.map(([min, words, sessions], i) => (i <= today ? { min, words, sessions } : { min: 0, words: 0, sessions: 0 })),
    last: { min: 138, words: 362, sessions: 21 },
  }
}

export function veteranStats() {
  const review = (id, ago, time, questions, correct, from) => ({
    id, type: 'review', ago, time, sec: 240 + questions * 8, questions, correct,
    words: WEAK.slice(from, from + 6).map((x, i) => ({ word: x.word, meaning: x.meaning, pos: x.pos, ok: i > 1, badge: i > 1 ? undefined : 'weak' })),
  })
  const studied = [...WEAK.map((x) => ({ ...x, right: x.seen - x.wrong })), ...MASTERED].map((x, i) => ({ id: 900 + i, word: x.word, meaning: x.meaning, pos: x.pos, seen: x.seen, right: x.right, lastAgo: x.lastAgo }))
  return {
    week: week(),
    sessions: [review('v1', 0, '08:12', 24, 22, 0), review('v2', 1, '21:40', 30, 27, 6), review('v3', 2, '12:30', 20, 19, 3), review('v4', 3, '22:05', 26, 23, 8)],
    weak: { total: WEAK.length, items: WEAK.slice(0, 10), more: true },
    mastered: { total: 486, items: MASTERED, more: false },
    studied: { total: 1240, items: studied.slice(0, 10), more: true },
  }
}
