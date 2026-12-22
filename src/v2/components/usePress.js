import { useEffect, useRef, useState } from 'react'
import { feel } from '../lib/feel'

/**
 * 누름 훅 — 누르는 동안 pressed=true, 누른 순간 '톡'+가벼운 진동, **손을 뗄 때** onPress 실행.
 * 손가락이 밖으로 나가거나 취소되면 실행하지 않는다.
 */
export default function usePress(onPress, { disabled = false, silent = false, minMs = 0 } = {}) {
  const [pressed, setPressed] = useState(false)
  const active = useRef(false)

  const downAt = useRef(0)
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])

  // minMs: 빠른 탭에도 눌린 모습이 보이도록 그만큼은 유지하고, 실행도 그 뒤에 한다.
  const release = (then) => {
    active.current = false
    const wait = minMs - (Date.now() - downAt.current)
    const done = () => {
      timer.current = null
      setPressed(false)
      if (then) then()
    }
    if (wait > 0) timer.current = setTimeout(done, wait)
    else done()
  }
  return {
    pressed,
    handlers: disabled
      ? {}
      : {
          onPressIn: () => {
            if (timer.current) return // 직전 누름의 실행 대기 중 — 이중 실행 방지
            downAt.current = Date.now()
            active.current = true
            setPressed(true)
            if (!silent) feel.tap()
          },
          onPress: (e) => { if (active.current) release(onPress ? () => onPress(e) : null) },
          // 손가락이 밖으로 나가거나 스크롤로 바뀐 경우 — 뗄 때는 onPress 가 먼저 와 active 가 이미 꺼져 있다
          onPressOut: () => { setTimeout(() => { if (active.current) release() }, 0) },
        },
  }
}
