// 위젯이 날짜별로 보여 줄 내용을 미리 계산한다. 앱을 며칠 안 열어도 위젯이 옛 연속 일수에 멈추지 않게,
// 오늘부터 열흘 치를 보내고 네이티브는 '기기 날짜에 맞는 칸'과 시각만 골라 그린다(마지막 칸은 그 뒤로도 계속 쓴다).
// 빈 날 규칙은 서버 streak_v2 와 같다: 1~7일은 보호권이 충분하면 모두 지키고, 모자라면 멈춤(숫자 유지), 8일부터 끝.
const DAY = 86400000
const CYCLE = 7
const MAX_GAP = 7
const LONG_REST = 3 // 이만큼 비면 '오래 쉬었을 때' 장면

const toDay = (iso) => Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY)
const toIso = (n) => new Date(n * DAY).toISOString().slice(0, 10)
const isRecord = (n) => n > 0 && (n % 100 === 0 || n === 365)

/**
 * streak(/v2/home 의 streak) → [{ d 날짜, n 연속 일수, l 오늘 학습함(0·1), c 7칸, t 오늘 칸 번호, m 특별 장면 }]
 * c 글자: S 학습 · P 보호권 · T 오늘 아직 · F 앞날
 * m: '' 이면 시각으로 고른다. shield · restart · gone · record
 */
export function buildWidgetPlan(streak) {
  const farm = streak?.farm
  const cells = farm?.days || []
  const now = cells[farm?.today_idx]
  if (!now?.date) return []
  const today = toDay(now.date)
  const done = now.state === 'studied'
  const days = streak.days || 0
  const best = streak.best || 0
  const shields = streak.shields || 0
  const kept = new Map()
  cells.forEach((c) => { if (c.state === 'studied') kept.set(toDay(c.date), 'S'); else if (c.state === 'protected') kept.set(toDay(c.date), 'P') })
  const weekStart = toDay(cells[0].date)

  const plan = []
  for (let i = 0; i <= MAX_GAP + 2; i++) {
    const day = today + i
    const lit = i === 0 && done
    const missed = Math.max(0, i - (done ? 1 : 0)) // 오늘 이후로 비어 버린 날 수
    const alive = days > 0 && missed <= MAX_GAP
    const covered = alive && missed > 0 && shields >= missed
    const paused = alive && missed > 0 && !covered
    const n = !alive ? 0 : covered ? days + missed : days

    const marks = new Map(kept)
    if (covered) for (let k = day - missed; k < day; k++) marks.set(k, 'P')
    // 이어지는 동안은 이번 7일을 그대로, 끊기거나 멈추면 오늘이 첫 칸
    let start = i === 0 || (alive && !paused) ? weekStart : day
    while (day - start >= CYCLE) start += CYCLE
    const c = Array.from({ length: CYCLE }, (_, k) => {
      const d = start + k
      return d < day ? (marks.get(d) || 'F') : d > day ? 'F' : lit ? 'S' : 'T'
    }).join('')

    let m = ''
    if (lit) m = isRecord(n) ? 'record' : ''
    else if (n > 0 && marks.get(day - 1) === 'P') m = 'shield'
    else if ((days > 0 ? missed : i) >= LONG_REST) m = 'gone'
    else if (n === 0 && best > 0) m = 'restart'
    plan.push({ d: toIso(day), n, l: lit ? 1 : 0, c, t: day - start, m })
  }
  return plan
}
