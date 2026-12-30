// 학습 결과 집계·철자 칸 규칙 — 화면과 분리한 순수 계산(테스트: __tests__/learnScore.test.js)

/** 결과 판정에 쓰는 답 — 틀린 단어를 다시 푸는 복습(retry)은 뺀다. 처음 풀 때의 정답·오답만 센다 */
export const firstTries = (answers) => answers.filter((a) => a.role !== 'retry')

/** 단어별 집계 → 특별 표시(취약 · 완벽 암기 · 힌트 도움). 평범한 단어는 표시 없음. */
export function summarize(answers) {
  const map = new Map()
  firstTries(answers).forEach((a) => (a.items || []).forEach(({ w, ok }) => {
    const key = w.id ?? w.word // 철자가 같은 다른 단어도 따로 센다
    const r = map.get(key) || { w, seen: 0, wrong: 0, hinted: false }
    r.seen += 1
    if (!ok) r.wrong += 1
    if (a.hint) r.hinted = true
    map.set(key, r)
  }))
  return [...map.values()].map((r) => {
    const ok = r.wrong === 0
    let badge = null
    if (!ok) badge = 'weak'
    else if (r.hinted) badge = 'hint'
    else if (r.seen >= 2) badge = 'master'
    return { ...r, ok, badge }
  })
}

/** 학습한 단어 수 기준 점수 — 카드 맞추기는 한 문제에 단어가 4개라 문제 수로 세면 단어 수와 어긋난다 */
export function scoreOf(answers) {
  const words = summarize(answers)
  const total = words.length
  const right = words.filter((x) => x.ok).length
  return { words, total, right, rate: total ? Math.round((right / total) * 100) : 0 }
}

/** 미리 채워 둘 앞 글자 — 몇 번째 칸까지인지. 쓰는 칸이 하나뿐이면 답이 그대로 보이므로 채우지 않는다 */
export function givenCount(slots) {
  const n = slots.filter(Boolean).length
  if (n <= 1) return 0
  const want = n <= 4 ? 1 : 2
  let seen = 0
  for (let i = 0; i < slots.length; i++) { if (slots[i]) seen += 1; if (seen === want) return i + 1 }
  return 0
}

/** 힌트로 한 글자를 더 채워도 되는지 — 직접 쓸 칸이 적어도 하나는 남아야 한다 */
export function canHint(slots, given, hinted) {
  const n = slots.filter(Boolean).length
  const left = slots.filter((s, i) => s && i >= given && !hinted[i]).length
  return left > 1 && hinted.filter(Boolean).length < Math.max(1, Math.floor((n - 1) / 3))
}

const KATA = /[\u30A1-\u30F6]/
const HIRA = /[\u3041-\u3096]/
/** 칸마다 입력한 가나를 가타카나로 보일지 — 장음(ー)·영숫자 칸은 앞 글자(없으면 뒤 글자)를 따른다.
    그 칸만 히라가나로 나오면 '여기는 장음 자리'라고 알려 주는 셈이 된다 */
export function kataSlots(chars) {
  const kind = chars.map((c) => (KATA.test(c) ? true : HIRA.test(c) ? false : null))
  return kind.map((k, i) => k ?? kind.slice(0, i).reverse().find((x) => x !== null) ?? kind.slice(i + 1).find((x) => x !== null) ?? false)
}
