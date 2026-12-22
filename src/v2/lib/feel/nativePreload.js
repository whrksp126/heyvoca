// 로딩 화면에서 앱 재생기에 올려 둘 소리 — 효과음(zap·음성) + 배경음(루프 구간 포함)
import { byName } from './samples'
import { preloadNativeAudio } from './nativeAudio'
import { BGM_SRC, BGM_LOOP } from './bgm'

export const preloadFeelNative = () => preloadNativeAudio([
  ...Object.entries(byName).map(([key, src]) => ({ key, src })),
  { key: 'bgm', src: BGM_SRC, loopStart: BGM_LOOP[0], loopEnd: BGM_LOOP[1] },
])
