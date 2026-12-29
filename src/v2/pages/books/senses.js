/**
 * 단어의 뜻을 품사별로 묶는다 → [{ pos, meaning }] (나온 순서대로, 품사를 모르면 pos '').
 * 서버는 대표 뜻을 ', ' 로 이은 meaning 과 뜻마다의 품사 meaningPos 를 준다. 개수가 맞지 않으면 짝을 지을 수 없어 pos 로 한 묶음만 만든다.
 */
export function sensesOf({ meaning, meaningPos, pos }) {
  const ms = String(meaning || '').split(', ').filter(Boolean)
  if (!ms.length || !Array.isArray(meaningPos) || meaningPos.length !== ms.length) return [{ pos: pos || '', meaning: meaning || '' }]
  const by = new Map()
  ms.forEach((m, i) => { const p = meaningPos[i] || ''; by.set(p, [...(by.get(p) || []), m]) })
  return [...by].map(([p, list]) => ({ pos: p, meaning: list.join(', ') }))
}
