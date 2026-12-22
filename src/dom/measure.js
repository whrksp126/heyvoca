// 화면에서 요소 자리 재기 — getBoundingClientRect·querySelector('[data-…]') 자리. 값은 앱 루트 기준이고 비동기다.
let root = null
export const setRoot = (n) => { root = n }
const raw = (n) => new Promise((ok) => { if (!n?.measureInWindow) { ok(null); return } n.measureInWindow((x, y, w, h) => ok(x === undefined || Number.isNaN(x) ? null : { x, y, w, h })) })
export async function rectOf(node) {
  const [r, b] = await Promise.all([raw(node), raw(root)])
  if (!r) return null
  const left = r.x - (b?.x || 0), top = r.y - (b?.y || 0)
  return { left, top, width: r.w, height: r.h, right: left + r.w, bottom: top + r.h }
}
const marks = new Map()
/** data-fly="opt" 처럼 표시해 둔 요소 */
export const mark = (k, ref) => { marks.set(k, ref); return () => { if (marks.get(k) === ref) marks.delete(k) } }
export const marked = (k) => marks.get(k)?.current || null
