// 손맛 한 번에 쓰기 — 이벤트 하나가 소리 + 진동을 같이 낸다.
import { sfx, unlockAudio } from './sfx'
import { vibe } from './haptics'

export { sfx, unlockAudio, vibe }
export { bgm } from './bgm'
export { useFeelSettings, setSetting, getSettings } from './settings'
export * from './motion'

export const feel = {
  tap: () => { sfx.tap(); vibe.tap() },
  tab: () => { sfx.tab(); vibe.tap() },
  correct: () => { sfx.correct(); vibe.correct() },
  wrong: () => { sfx.wrong(); vibe.wrong() },
  // 콤보는 6~10번째 연속 정답 다섯 단계 — 소리·진동 세기는 예전 3~10 단계 표에 맞춰 늘려 쓴다
  combo: (n, voice) => { const level = 3 + Math.round((Math.min(Math.max(n, 6), 10) - 6) * 1.75); sfx.combo(level); if (voice) sfx.comboVoice(voice, 0.12, level); vibe.combo(level) },
  reward: () => { sfx.reward(); vibe.reward() },
  levelup: () => { sfx.levelup(); vibe.levelup() },
  modalOpen: () => { sfx.modalOpen() },
  pick: () => { sfx.pick(); vibe.tap() },
  place: (n) => { sfx.place(n); vibe.tap() },
  fanfare: () => { sfx.fanfare(); vibe.burst() },
  pop: () => { sfx.pop() },
  match: () => { sfx.match(); vibe.correct() },
  // 숫자 돌리기 — quiet 면 소리·진동을 건너뛴다(아주 빠를 때 뭉개지지 않게). 끝에 닿으면 묵직하게 한 번
  dial: (up, { ten = false, end = false, quiet = false } = {}) => { if (quiet && !ten && !end) return; sfx.dial(up, ten || end); if (end) vibe.combo(8); else if (ten) vibe.stamp(); else vibe.tap() },
  unplace: () => { sfx.unplace(); vibe.tap() },
  comboMilestone: () => { sfx.comboMilestone(); vibe.reward() },
  celebrate: () => { sfx.celebrate(); vibe.burst() },
  achievement: () => { sfx.achievement(); vibe.levelup() },
  gemFly: () => { sfx.gemFly() },
  orbArrive: () => { sfx.orbArrive() },
  guide: () => { sfx.guide() },
  // 설정의 켜기·끄기 — 켠 것만 반응한다. 효과음: 소리(+진동), 배경음: 음악만(+진동), 진동: 진동만.
  toggle: (on, kind) => { if (kind === 'vibe') { if (on) vibe.stamp(); return } if (kind !== 'music') { if (on) sfx.toggleOn(); else sfx.toggleOff() } vibe.tap() },
  water: () => { sfx.water(); vibe.tap() },
  giftOpen: () => { sfx.giftOpen(); vibe.reward() },
  purchase: () => { sfx.purchase(); vibe.reward() },
  hint: () => { sfx.hint(); vibe.tap() },
  shield: () => { sfx.shield(); vibe.reward() },
  denied: () => { sfx.denied(); vibe.wrong() },
}
