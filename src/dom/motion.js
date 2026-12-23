// 'framer-motion' 자리 — v2 가 쓰는 부분만 같은 이름으로
import { motionEl } from './box'

export const motion = new Proxy({}, { get: (_, tag) => motionEl(tag) })
export { AnimatePresence } from './presence'
// 기기의 '동작 줄이기'는 따르지 않는다 — 웹 화면도 그랬고, 따르면 날아가는 보석·빛이 한순간에 끝나 버린다(Root 의 ReducedMotionConfig)
export const useReducedMotion = () => false
