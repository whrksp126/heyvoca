/* global localStorage */
import { useEffect, useRef, useState } from 'react'
import { useOverlay } from '../../overlay'
import { SheetFrame } from '../common/Sheet'
import { playShieldFx } from '../common/ShieldFx'
import { feel } from '../../lib/feel'
import { shieldedDays } from '../../lib/shieldedDays'
import { Slab, outlined, INK } from './HomeParts'
import { u } from './scale'
import shield from '../../assets/hv/streak/shield.webp'

const KEY = 'hv2:shieldSeen'
const readSeen = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]') } catch { return [] } }
const writeSeen = (dates) => { try { localStorage.setItem(KEY, JSON.stringify([...readSeen(), ...dates].slice(-30))) } catch { /* noop */ } }

function ShieldSheet({ streakDays, count, close, onUse }) {
  const label = count > 1 ? `보호권 ${count}개 사용하기` : '보호권 사용하기'
  return (
    <SheetFrame footer={(
      <Slab label={label} face="var(--c-FD9F76,#FD9F76)" edge="var(--c-D17552,#D17552)" base="var(--c-E98660,#E98660)" depth={5} radius={18} onPress={() => { close(); onUse() }} style={{ width: '100%', height: u(56) }}>
        <span className="flex h-full items-center justify-center" style={{ fontSize: u(21), ...outlined('var(--c-C9663F,#C9663F)', 4) }}>{label}</span>
      </Slab>
    )}>
      <div className="flex flex-col items-center text-center" style={{ paddingTop: u(14) }}>
        <img src={shield} alt="" draggable={false} className="pointer-events-none select-none object-contain" style={{ width: u(104), height: u(104) }} />
        <h2 className="break-keep" style={{ marginTop: u(12), marginBottom: u(6), fontSize: u(23), lineHeight: 1.3, color: INK }}>{streakDays}일 연속 학습을<br />이어 갈까요?</h2>
      </div>
    </SheetFrame>
  )
}

/**
 * 쉬었던 날이 있으면 홈에서 보호권 시트 → '사용하기' → 방패가 불꽃을 지키는 장면.
 * 실제 차감은 서버가 홈을 열 때 이미 했다(연속 기록이 끊겨 보이지 않게). 그래서 닫기 없이 버튼 하나만 둔다.
 * blocked: 새단장 안내처럼 먼저 끝나야 하는 것이 있는 동안. 돌려주는 값: 다른 안내를 미뤄야 하나
 */
export function useShieldUse(streak, blocked) {
  const ov = useOverlay()
  const [busy, setBusy] = useState(false)
  const opened = useRef(false)
  const { fresh, known } = busy ? { fresh: [], known: true } : shieldedDays(streak?.farm?.days, readSeen())
  const key = fresh.join(',')

  useEffect(() => {
    if (!key || blocked || opened.current) return undefined
    const dates = key.split(',')
    let t = null
    const show = () => {
      if (ov.depth() > 0) { t = setTimeout(show, 300); return }
      opened.current = true
      setBusy(true)
      const use = async () => {
        writeSeen(dates)
        await new Promise((r) => setTimeout(r, 280)) // 시트가 내려간 뒤
        feel.shield()
        await playShieldFx('streak', '보호권이 불꽃을 지켰어요!')
        opened.current = false
        setBusy(false)
      }
      ov.openSheet(({ close }) => <ShieldSheet streakDays={streak.days} count={known ? dates.length : 1} close={close} onUse={use} />,
        { title: '보호권 사용', bare: true, dismissible: false })
    }
    t = setTimeout(show, 600)
    return () => clearTimeout(t)
  }, [key, blocked]) // eslint-disable-line react-hooks/exhaustive-deps

  return busy || !!key
}
