// 효과음 샘플 재생 — Zapsplat 실제 악기(마림바·나무 채·하프·종) 녹음(src/assets/sounds/feel/zap/README.md).
import { playSfx } from './nativeAudio'

const URLS = {
  '../../../assets/sounds/feel/zap/achievement.mp3': require('../../../assets/sounds/feel/zap/achievement.mp3'),
  '../../../assets/sounds/feel/zap/celebrate.mp3': require('../../../assets/sounds/feel/zap/celebrate.mp3'),
  '../../../assets/sounds/feel/zap/combo.mp3': require('../../../assets/sounds/feel/zap/combo.mp3'),
  '../../../assets/sounds/feel/zap/comboMilestone.mp3': require('../../../assets/sounds/feel/zap/comboMilestone.mp3'),
  '../../../assets/sounds/feel/zap/confetti.mp3': require('../../../assets/sounds/feel/zap/confetti.mp3'),
  '../../../assets/sounds/feel/zap/correct.mp3': require('../../../assets/sounds/feel/zap/correct.mp3'),
  '../../../assets/sounds/feel/zap/denied.mp3': require('../../../assets/sounds/feel/zap/denied.mp3'),
  '../../../assets/sounds/feel/zap/gemAppear.mp3': require('../../../assets/sounds/feel/zap/gemAppear.mp3'),
  '../../../assets/sounds/feel/zap/gemFly.mp3': require('../../../assets/sounds/feel/zap/gemFly.mp3'),
  '../../../assets/sounds/feel/zap/giftOpen.mp3': require('../../../assets/sounds/feel/zap/giftOpen.mp3'),
  '../../../assets/sounds/feel/zap/guide.mp3': require('../../../assets/sounds/feel/zap/guide.mp3'),
  '../../../assets/sounds/feel/zap/hint.mp3': require('../../../assets/sounds/feel/zap/hint.mp3'),
  '../../../assets/sounds/feel/zap/match.mp3': require('../../../assets/sounds/feel/zap/match.mp3'),
  '../../../assets/sounds/feel/zap/orbArrive.mp3': require('../../../assets/sounds/feel/zap/orbArrive.mp3'),
  '../../../assets/sounds/feel/zap/perfect.mp3': require('../../../assets/sounds/feel/zap/perfect.mp3'),
  '../../../assets/sounds/feel/zap/pick.mp3': require('../../../assets/sounds/feel/zap/pick.mp3'),
  '../../../assets/sounds/feel/zap/place.mp3': require('../../../assets/sounds/feel/zap/place.mp3'),
  '../../../assets/sounds/feel/zap/purchase.mp3': require('../../../assets/sounds/feel/zap/purchase.mp3'),
  '../../../assets/sounds/feel/zap/sheetOpen.mp3': require('../../../assets/sounds/feel/zap/sheetOpen.mp3'),
  '../../../assets/sounds/feel/zap/shield.mp3': require('../../../assets/sounds/feel/zap/shield.mp3'),
  '../../../assets/sounds/feel/zap/tap.mp3': require('../../../assets/sounds/feel/zap/tap.mp3'),
  '../../../assets/sounds/feel/zap/toggleOff.mp3': require('../../../assets/sounds/feel/zap/toggleOff.mp3'),
  '../../../assets/sounds/feel/zap/toggleOn.mp3': require('../../../assets/sounds/feel/zap/toggleOn.mp3'),
  '../../../assets/sounds/feel/zap/unplace.mp3': require('../../../assets/sounds/feel/zap/unplace.mp3'),
  '../../../assets/sounds/feel/zap/water.mp3': require('../../../assets/sounds/feel/zap/water.mp3'),
  '../../../assets/sounds/feel/zap/wrong.mp3': require('../../../assets/sounds/feel/zap/wrong.mp3'),
}
// 콤보 음성(Nice!·Great! …) — Edge TTS 어린이 목소리로 만들어 둔 짧은 클립. 이름 앞에 v_
const VOICE = {
  '../../../assets/sounds/feel/voice/amazing.mp3': require('../../../assets/sounds/feel/voice/amazing.mp3'),
  '../../../assets/sounds/feel/voice/awesome.mp3': require('../../../assets/sounds/feel/voice/awesome.mp3'),
  '../../../assets/sounds/feel/voice/great.mp3': require('../../../assets/sounds/feel/voice/great.mp3'),
  '../../../assets/sounds/feel/voice/nice.mp3': require('../../../assets/sounds/feel/voice/nice.mp3'),
  '../../../assets/sounds/feel/voice/perfect.mp3': require('../../../assets/sounds/feel/voice/perfect.mp3'),
}
export const byName = {
  ...Object.fromEntries(Object.entries(URLS).map(([p, url]) => [p.split('/').pop().replace('.mp3', ''), url])),
  ...Object.fromEntries(Object.entries(VOICE).map(([p, url]) => [`v_${p.split('/').pop().replace('.mp3', '')}`, url])),
}

/** 샘플 재생. rate 로 음높이를 올린다. 0.9 는 효과음 전체 크기 */
export function playSample(name, { gain = 1, rate = 1, start = 0 } = {}) {
  playSfx(name, Math.min(1, gain * 0.9), rate, start)
  return true
}
