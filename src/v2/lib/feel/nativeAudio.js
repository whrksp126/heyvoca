// 앱 소리(HeyAudio) — 효과음·배경음을 바로 튼다. 앱에 들어 있는 파일이라 내려받지 않는다.
import { Image, NativeModules } from 'react-native'

const { HeyAudio } = NativeModules
const ready = new Set()
export const nativeAudioOn = () => !!HeyAudio
export const nativeHas = (key) => ready.has(key)
export const playSfx = (key, gain, rate, delay) => HeyAudio?.sfx(key, gain, rate, delay)
export const bgmStart = (key, gain) => HeyAudio?.bgmStart(key, gain)
export const bgmStop = () => HeyAudio?.bgmStop()

let job = null
/** items: [{ key, src(require), loopStart?, loopEnd? }] */
export function preloadNativeAudio(items) {
  if (!HeyAudio) return Promise.resolve(false)
  if (!job) {
    job = HeyAudio.preload(items.map(({ src, ...it }) => ({ ...it, url: Image.resolveAssetSource(src).uri })))
      .then((r) => { (r?.ok || []).forEach((k) => ready.add(k)); return true })
      .catch(() => { job = null; return false })
  }
  return job
}
