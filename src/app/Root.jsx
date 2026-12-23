// 앱의 뿌리 — 화면 크기·안전 영역, 주소별 화면, 뒤로가기, 앱 수명 주기.
import React, { useEffect, useRef, useState } from 'react'
import { AppState, BackHandler, DeviceEventEmitter, Platform, StatusBar, StyleSheet, View } from 'react-native'
import { ReduceMotion, ReducedMotionConfig } from 'react-native-reanimated'
import RNBootSplash from 'react-native-bootsplash'
import CookieManager from '@react-native-cookies/cookies'
import CompanySplash from '../components/CompanySplash'
import handleNativeMessage from '../handlers/nativeMessages'
import { warmUpHapticEngine } from '../utils/hapticPatternPlayer'
import { EnvProvider, InhCtx, INH0, useEnv } from '../dom/env'
import { color } from '../dom/css'
import { setRoot } from '../dom/measure'
import { PortalHost } from '../dom/portal'
import { Route, Routes, useLocation } from '../dom/router'
import { Event, bridgeRef, key, setNativeHandler, window } from '../dom/web'
import V2App from '../v2/V2App'
import UpdateGate from '../v2/pages/common/UpdateGate'
import Start from '../v2/pages/Start'
import Login from '../v2/pages/Login'
import { justReloaded, startOta } from './ota'
import '../webutils/haptics'
import postMessageManager from '../webutils/postMessageManager'

setNativeHandler((data) => handleNativeMessage({ nativeEvent: { data } }, bridgeRef, () => BackHandler.exitApp()))
postMessageManager.init()

if (__DEV__) global.hvGo = (to) => { window.localStorage.removeItem('hv2:learnSnap'); window.location.replace('/login'); setTimeout(() => window.location.replace(to), 300) }

const fill = StyleSheet.absoluteFill

/** iOS — 왼쪽 가장자리에서 오른쪽으로 밀면 뒤로 */
function EdgeSwipe() {
  const s = useRef(null)
  return (
    <View style={styles.edge} onStartShouldSetResponder={() => false}
      onMoveShouldSetResponder={(e) => { const n = e.nativeEvent; if (!s.current) s.current = { x: n.pageX, y: n.pageY }; const dx = n.pageX - s.current.x; return dx > 12 && dx > Math.abs(n.pageY - s.current.y) }}
      onTouchStart={(e) => { s.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY } }}
      onResponderRelease={(e) => { const dx = e.nativeEvent.pageX - (s.current?.x ?? 0); const dy = e.nativeEvent.pageY - (s.current?.y ?? 0); s.current = null; if (dx > 60 && dx > Math.abs(dy)) window.onBackPressed?.({ direction: 'horizontal' }) }} />
  )
}

function Screens({ onPainted }) {
  const { pathname } = useLocation()
  // 로그인·로딩·앱은 서로 다른 나무라 주소 머리가 바뀔 때만 새로 만든다
  if (pathname === '/v2' || pathname.startsWith('/v2/')) return <V2App />
  return (
    <Routes>
      <Route path="/" element={<Start onPainted={onPainted} />} />
      <Route path="/login" element={<Login />} />
    </Routes>
  )
}

function Frame({ onSize, inset, children, loaded }) {
  const env = useEnv()
  const page = color('var(--hv-page)', env)
  const band = !loaded ? '#FDF8EF' : env.theme === 'night' ? '#111111' : '#FFFFFF'
  return (
    <View style={[styles.fill, { backgroundColor: loaded ? page : '#FDF8EF' }]}>
      <View style={styles.fill} ref={setRoot} collapsable={false} onLayout={(e) => onSize(e.nativeEvent.layout.width, e.nativeEvent.layout.height)}
        onStartShouldSetResponderCapture={(e) => { window.dispatchEvent(new Event('pointerdown', { clientX: e.nativeEvent.pageX, clientY: e.nativeEvent.pageY })); return false }}>
        <InhCtx.Provider value={INH0}>
          {children}
          <PortalHost />
          <UpdateGate />
        </InhCtx.Provider>
        {Platform.OS === 'ios' && <EdgeSwipe />}
      </View>
      {inset > 0 && <View style={{ height: inset, backgroundColor: Platform.OS === 'android' ? band : page }} />}
    </View>
  )
}

export default function Root() {
  const [loaded, setLoaded] = useState(false)
  const [company, setCompany] = useState(!justReloaded)
  useEffect(() => { RNBootSplash.hide({ fade: false }) }, [])
  useEffect(() => startOta(), [])
  useEffect(() => { const t = setTimeout(() => setLoaded(true), 8000); return () => clearTimeout(t) }, [])

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => { window.onBackPressed?.(); return true })
    const keys = DeviceEventEmitter.addListener('hvKey', (k) => key(k))
    warmUpHapticEngine()
    let prev = AppState.currentState
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') { warmUpHapticEngine(); if (prev !== 'active') bridgeRef.current.postMessage(JSON.stringify({ type: 'appForeground' })) }
      // 로그인 쿠키를 디스크에 바로 적는다 — 백그라운드에서 앱이 정리돼도 로그인이 풀리지 않게
      else if (Platform.OS === 'android') CookieManager.flush().catch(() => {})
      prev = next
    })
    return () => { back.remove(); keys.remove(); sub.remove() }
  }, [])

  return (
    <View style={styles.fill}>
      <ReducedMotionConfig mode={ReduceMotion.Never} />
      <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent />
      <EnvProvider>{({ onSize, inset }) => <Frame onSize={onSize} inset={inset} loaded={loaded}><View style={fill}><Screens onPainted={() => setLoaded(true)} /></View></Frame>}</EnvProvider>
      {company && <CompanySplash ready={loaded} onDone={() => setCompany(false)} />}
    </View>
  )
}

const styles = StyleSheet.create({ fill: { flex: 1 }, edge: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 24 } })
