// 'framer-motion' 자리 — v2 가 쓰는 부분만 같은 이름으로
import { useReducedMotion as useRM } from 'react-native-reanimated'
import { motionEl } from './box'

export const motion = new Proxy({}, { get: (_, tag) => motionEl(tag) })
export { AnimatePresence } from './presence'
export const useReducedMotion = () => useRM()
