// 화면 한 부분을 그림으로 찍어 OS 공유 시트로 보낸다.
// 네이티브 모듈이 없는 예전 빌드(OTA 로 화면만 새로 받은 앱)에서는 false 를 돌려줘 글 공유로 물러나게 한다.
import { TurboModuleRegistry } from 'react-native'

const ready = () => !!(TurboModuleRegistry.get('RNViewShot') && TurboModuleRegistry.get('RNShare'))

/** node: ref 를 단 요소. before: 찍기 직전에 화면을 준비, after: 찍은 뒤 되돌림. 찍거나 열지 못하면 false */
export async function shareImage(node, { message, filename, before, after } = {}) {
  if (!node || !ready()) return false
  try {
    const { captureRef } = require('react-native-view-shot')
    const Share = require('react-native-share').default
    let url
    try {
      await before?.()
      url = await captureRef(node, { format: 'png', result: 'data-uri' })
    } finally { after?.() }
    // useInternalStorage — Android FileProvider 가 내줄 수 있는 앱 캐시에 쓴다(저장소 권한 불필요)
    await Share.open({ url, message, filename, type: 'image/png', useInternalStorage: true, failOnCancel: false })
    return true
  } catch (e) {
    console.warn('shareImage', e?.message || e)
    return false
  }
}
