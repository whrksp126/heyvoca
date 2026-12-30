import { useContext, useEffect, useRef } from 'react'
import { OverlayDepth } from '../../lib/back'
import { CountChip } from './Sheet'
import gem from '../../assets/hv/profile/ic_gem.webp'

const chips = [] // 지금 떠 있는 보석 칸 — { depth, ref }

/** 화면에 보이는 '내 보석' 칸. 충전한 보석이 여기로 날아온다 */
export function GemChip({ n, onPress }) {
  const depth = useContext(OverlayDepth)
  const ref = useRef(null)
  useEffect(() => {
    const it = { depth, ref }
    chips.push(it)
    return () => { chips.splice(chips.indexOf(it), 1) }
  }, [depth])
  return <span ref={ref} className="flex"><CountChip icon={gem} n={n} label="보석 충전" onPress={onPress} /></span>
}

/** 가장 위에 보이는 보석 칸. under = 맨 위 풀시트의 깊이(그보다 아래 칸은 가려져 있다) */
export function topGemChip(under = 0) {
  return chips.filter((c) => c.depth >= under).sort((a, b) => b.depth - a.depth)[0]?.ref || null
}
