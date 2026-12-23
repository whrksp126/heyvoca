// 화면에서 요소 자리 재기 — getBoundingClientRect·querySelector('[data-…]') 자리. 값은 앱 루트 기준이고 비동기다.
let root = null
export const setRoot = (n) => { root = n }
const good = (x, y, w, h) => (Number.isFinite(x) && Number.isFinite(y) && w > 0 && h > 0 ? { x, y, w, h } : null)
const inWindow = (n) => new Promise((ok) => { if (!n?.measureInWindow) { ok(null); return } n.measureInWindow((x, y, w, h) => ok(good(x, y, w, h))) })
const inPage = (n) => new Promise((ok) => { if (!n?.measure) { ok(null); return } n.measure((_x, _y, w, h, px, py) => ok(good(px, py, w, h))) })
/** 못 쟀거나 크기가 0 으로 나오면 다른 방법으로 한 번 더 재고, 그래도 안 되면 null(쓰는 쪽이 정해 둔 자리로) */
export async function rectOf(node) {
  let [r, b] = await Promise.all([inWindow(node), inWindow(root)])
  if (!r || !b) [r, b] = await Promise.all([inPage(node), inPage(root)])
  if (!r) return null
  const left = r.x - (b?.x || 0), top = r.y - (b?.y || 0)
  return { left, top, width: r.w, height: r.h, right: left + r.w, bottom: top + r.h }
}
const marks = new Map()
/** data-fly="opt" 처럼 표시해 둔 요소 */
export const mark = (k, ref) => { marks.set(k, ref); return () => { if (marks.get(k) === ref) marks.delete(k) } }
export const marked = (k) => marks.get(k)?.current || null
