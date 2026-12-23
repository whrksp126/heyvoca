import { v2Fetch } from './client'
import { useQuery, invalidateQuery } from './query'

/** GET /v2/support → { inquiries:[{id,category,category_label,topic,content,status,reply,created_at,replied_at}] } */
export const getSupport = () => v2Fetch('/support')

export const useSupport = () => useQuery(['v2', 'support'], getSupport, { staleTime: 30000 })

/** POST /v2/support {category,topic,content,app_version,platform,os_version,device} → {id} */
export async function sendSupport(body) {
  const r = await v2Fetch('/support', 'POST', body)
  invalidateQuery(['v2', 'support'])
  return r
}
