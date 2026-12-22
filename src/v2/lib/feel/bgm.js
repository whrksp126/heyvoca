// v2 BGM — 마림바·칼림바 루프. 앱 재생기가 이음매 없이 반복하고, 앱이 뒤로 가면 스스로 멈췄다가 돌아오면 다시 튼다.
import { getSettings, subscribeSettings } from './settings'
import { bgmStart, bgmStop } from './nativeAudio'

// 파일은 같은 루프 두 바퀴(29.09초). [L/2, 3L/2] 를 반복하면 인코더 앞 무음과 상관없이 이음매가 없다.
const LOOP_SEC = 32 * 60 / 132
export const BGM_SRC = require('../../../assets/sounds/bgm/bgm_marimba.m4a')
export const BGM_LOOP = [LOOP_SEC / 2, LOOP_SEC * 1.5]
const GAIN = 0.32
let playing = false
let wanted = false

const on = () => { if (!playing) { playing = true; bgmStart('bgm', GAIN) } }
const off = () => { if (playing) { playing = false; bgmStop() } }
export const bgm = {
  start() { wanted = true; if (getSettings().music) on() },
  stop() { wanted = false; off() },
  isPlaying: () => playing,
}
subscribeSettings((s) => { if (!wanted) return; if (s.music) on(); else off() })
