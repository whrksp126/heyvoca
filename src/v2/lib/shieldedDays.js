/**
 * 어제까지 이어진 빈 날 중 아직 안내하지 않은, 보호권이 채운 날.
 * known=false: 7일 묶음 첫날까지 이어져 그 앞에도 더 있을 수 있음 → 개수를 말하지 않는다.
 */
export function shieldedDays(days, seen) {
  const list = Array.isArray(days) ? days : []
  let i = list.findIndex((d) => d.today) - 1
  const run = []
  for (; i >= 0 && list[i].state === 'protected'; i -= 1) run.push(list[i].date)
  const fresh = run.filter((d) => !seen.includes(d))
  return { fresh, known: i >= 0 }
}
