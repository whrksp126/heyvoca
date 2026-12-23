// 학습 화면 신고(POST /report) 본문 — 어드민 '신고 관리'의 '신고 순간 화면'이 읽는 모양으로 담는다.
// test_type 'v2_*' 는 새 앱에서 온 신고라는 표시(어드민이 '새 앱'으로 구분한다).

export const REPORT_REASONS = [
  ['meaning', '뜻이 틀려요'],
  ['example', '예문이 이상해요'],
  ['audio', '발음·음성이 이상해요'],
  ['grading', '정답 판정이 틀려요'],
  ['question', '문제가 이상해요'],
  ['other', '기타'],
]

/** 지금 슬라이드에서 신고할 수 있는 단어들(안내 슬라이드는 없음) */
export const reportWords = (item) => {
  if (item?.kind === 'info') return [item.w]
  if (item?.kind !== 'q') return []
  const q = item.q
  if (q.type === 'match') return q.pairs
  return [q.type === 'sentence' ? q.key : q.word]
}

const questionType = (item) => {
  if (item.kind === 'info') return 'info'
  const q = item.q
  if (q.type === 'mc') return `mc_${q.dir || 'w2m'}`
  if (q.type === 'sentence') return `sentence_${q.blank}`
  return q.type
}

export function buildReportBody({ item, word, reason, result, mode, platform, appVersion }) {
  const q = item.q
  const type = questionType(item)
  const picked = result?.items?.find((x) => x.w?.id === word.id)?.picked
  const options = q?.type === 'mc'
    ? q.options.map((o) => (q.dir === 'm2w' ? { origin: o.word } : { origin: o.word, meanings: [o.meaning] }))
    : null
  const pickedAt = picked ? q?.options?.findIndex((o) => o.id === picked) : -1
  const ex = q?.type === 'sentence' ? { en: q.en, ko: q.ko } : word.ex
  return {
    reason,
    user_voca_id: Number(word.id) || null,
    dict_lang: word.language || 'en',
    word: word.word,
    question_type: type,
    test_type: `v2_${mode}`.slice(0, 16),
    platform,
    app_version: appVersion,
    snapshot: {
      source: 'app_v2',
      question_type: type,
      origin: word.word,
      reading: word.reading || null,
      meanings: word.meaning ? [word.meaning] : [],
      examples: ex?.en ? [{ origin: ex.en, meaning: ex.ko }] : [],
      options,
      result_index: options ? q.answer : null,
      user_answer_index: pickedAt >= 0 ? pickedAt : null,
      is_correct: result ? result.kind === 'correct' : null,
      is_retry: item.role === 'retry',
      set_words: q?.type === 'match' ? q.pairs.map((w) => w.word) : null,
    },
  }
}
