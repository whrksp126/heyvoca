// 새 단어 학습의 '단어장 고르러 가기'로 연 상점에서 단어장을 사면 할 일 — 학습 화면이 넣어 두고, 상점을 닫으면 비운다.
let fn = null
export const setAfterBook = (f) => { fn = f }
export const takeAfterBook = () => { const f = fn; fn = null; return f }
