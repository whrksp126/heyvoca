// 앱 버전 비교 — 'x.y.z' 를 숫자로 견준다. 업데이트 안내를 띄울지 정하는 곳.

const parse = (v) => (typeof v === 'string' && /^\d+(\.\d+)*$/.test(v.trim()) ? v.trim().split('.').map(Number) : null)

/** a<b → -1, 같으면 0, a>b → 1. 빠진 자리는 0. 읽을 수 없는 값이면 0(안내를 띄우지 않는 쪽) */
export function compareVersions(a, b) {
  const x = parse(a)
  const y = parse(b)
  if (!x || !y) return 0
  for (let i = 0; i < Math.max(x.length, y.length); i += 1) {
    const d = (x[i] || 0) - (y[i] || 0)
    if (d) return d < 0 ? -1 : 1
  }
  return 0
}

/** /get_version 응답으로 → 'force'(업데이트해야 사용) | 'optional'(새 버전 있음) | null */
export function updateKind(current, data, os) {
  if (compareVersions(current, data?.min_app_version) < 0) return 'force'
  const store = os === 'ios' ? data?.app_ios_version : data?.app_android_version
  return compareVersions(current, store) < 0 ? 'optional' : null
}
