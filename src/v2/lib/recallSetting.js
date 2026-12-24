// '먼저 떠올려 보기' 적용 여부 — 실험실 스위치(lab.recall_first)는 '쓸 수 있음', 이 값은 학습 설정의 '지금 적용'. 기본 켜짐.
// 서버 학습 설정(study.recall_apply)이 있으면 그 값, 아직 없으면 기기에 저장한 값.
/* global localStorage */
const KEY = 'hv2_recall_apply'

export function recallApply(st) {
  const v = st?.study?.recall_apply
  if (typeof v === 'boolean') return v
  try { return localStorage.getItem(KEY) !== '0' } catch { return true }
}

export function setRecallApply(v) {
  try { localStorage.setItem(KEY, v ? '1' : '0') } catch { /* noop */ }
}
