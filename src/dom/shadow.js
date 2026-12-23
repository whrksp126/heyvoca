// 번진 그림자 — iOS 는 시스템 그림자, Android 는 HeyShadow(HeyShadowView.kt)로 CSS 와 같은 가우스 번짐을 그린다.
import React from 'react'
import { Platform, UIManager, View, requireNativeComponent } from 'react-native'

const Native = Platform.OS === 'android' && UIManager.getViewManagerConfig?.('HeyShadow') ? requireNativeComponent('HeyShadow') : null

export function BlurShadow({ s, rad, fill }) {
  const e = s.spread
  const box = { position: 'absolute', left: s.x - e, right: -s.x - e, top: s.y - e, bottom: -s.y - e }
  if (Native) {
    const p = Math.ceil(s.blur * 1.5)
    return <Native pointerEvents="none" color={s.color} blur={s.blur} pad={p} radius={Math.min(rad.borderRadius ?? rad.borderTopLeftRadius ?? 0, 9999)} style={{ ...box, left: box.left - p, right: box.right - p, top: box.top - p, bottom: box.bottom - p }} />
  }
  return <View pointerEvents="none" style={[box, rad, { backgroundColor: fill || s.color, shadowColor: s.color, shadowOpacity: 1, shadowRadius: s.blur / 2, shadowOffset: { width: 0, height: 0 } }]} />
}
