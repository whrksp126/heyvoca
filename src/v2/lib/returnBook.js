// 단어장 골라 학습을 마치거나 그만두면 홈이 아니라 그 단어장으로 — 학습 화면이 적어 두고 홈이 열리면서 한 번 읽는다
let bookId = null
export const setReturnBook = (id) => { bookId = id || null }
export const takeReturnBook = () => { const id = bookId; bookId = null; return id }
