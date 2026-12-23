import { v2Fetch } from './client'
import { invalidateQuery } from './query'

/** GET /v2/relaunch → { show, gift_gem, convert_gem, shovel, nutrient, total, gems } — 기존 사용자에게 한 번 드리는 새 단장 선물 */
export const getRelaunch = () => v2Fetch('/relaunch')

/** POST /v2/relaunch/claim → { gems(받은 뒤), claimed } — 이미 받았으면 같은 응답(두 번 지급 없음) */
export async function claimRelaunch() {
  const r = await v2Fetch('/relaunch/claim', 'POST', {})
  if (r?.error || !r?.claimed) throw new Error(r?.error || 'claim_failed')
  invalidateQuery(['v2', 'me'])
  invalidateQuery(['v2', 'home'])
  invalidateQuery(['v2', 'shop'])
  return r
}
