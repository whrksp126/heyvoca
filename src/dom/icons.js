// '@phosphor-icons/react' 자리(닫기·뒤로) — 공용 시트 머리글에서만 쓴다
import React from 'react'
import { Path, Svg } from 'react-native-svg'
import { color } from './css'
import { useEnv, useInh } from './env'
const make = (d) => function Icon({ size = 18 }) { const env = useEnv(); const inh = useInh(); return <Svg width={size} height={size} viewBox="0 0 24 24"><Path d={d} stroke={color(inh.color, env)} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Svg> }
export const X = make('M5 5 L19 19 M19 5 L5 19')
export const CaretLeft = make('M15 4.5 L7.5 12 L15 19.5')
export const ImageSquare = make('M4 4 H20 V20 H4 Z')
