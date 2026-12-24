import { v2Fetch } from './client'
import { invalidateQuery } from './query'

/** GET /v2/relaunch → { show, step('convert'|'gift'), gift_gem, convert_gem, shovel, nutrient, total, gems } — 기존 사용자에게 한 번 드리는 새 단장 선물 */
export const getRelaunch = () => v2Fetch('/relaunch')

const refresh = () => {
  invalidateQuery(['v2', 'me'])
  invalidateQuery(['v2', 'home'])
  invalidateQuery(['v2', 'shop'])
}

/** POST /v2/relaunch/convert → { gems(받은 뒤), converted, convert_gem } — 1단계: 아이템을 보석으로(두 번 지급 없음) */
export async function convertRelaunch() {
  const r = await v2Fetch('/relaunch/convert', 'POST', {})
  if (r?.error || !r?.converted) throw new Error(r?.error || 'convert_failed')
  refresh()
  return r
}

/** POST /v2/relaunch/claim → { gems(받은 뒤), claimed, gift_gem } — 2단계: 새단장 기념 보석 — 이미 받았으면 같은 응답(두 번 지급 없음) */
export async function claimRelaunch() {
  const r = await v2Fetch('/relaunch/claim', 'POST', {})
  if (r?.error || !r?.claimed) throw new Error(r?.error || 'claim_failed')
  refresh()
  return r
}
