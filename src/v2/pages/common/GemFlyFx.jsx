import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { mount } from 'react-dom'
import { UNIT_STYLE } from '../home/scale'
import RewardFly from './RewardFly'

function Fx({ before, n, onDone }) {
  const [on, setOn] = useState(true)
  const end = () => { setOn(false); setTimeout(onDone, 260) }
  return (
    <AnimatePresence>
      {on && (
        <motion.div className="fixed inset-0 z-[300]" style={{ ...UNIT_STYLE, background: 'rgba(48,32,24,.8)' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <RewardFly start before={before} n={n} top="42%" onDone={end} />
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** 어느 화면에서든 받은 보석이 날아가 숫자가 오르는 장면을 한 번 보여 준다. 끝나면 resolve. */
export function playGemFly(before, n) {
  if (!(n > 0)) return Promise.resolve()
  return new Promise((resolve) => {
    const unmount = mount(<Fx before={before} n={n} onDone={() => { setTimeout(() => unmount(), 0); resolve() }} />)
  })
}
