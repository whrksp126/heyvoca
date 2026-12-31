/* global localStorage */
import { useRef, useState } from 'react'
import { Keyboard, Platform, TextInput } from 'react-native'
import DeviceInfo from 'react-native-device-info'
import usePress from '../../components/usePress'
import { useOverlay } from '../../overlay'
import { useSupport, sendSupport } from '../../api'
import { useBackHandler } from '../../lib/back'
import { useEnv } from '../../../dom/env'
import { color } from '../../../dom/css'
import { familyOf } from '../../../dom/text'
import { SheetFrame } from '../common/Sheet'
import Backdrop from '../home/Backdrop'
import { INK, Slab, outlined } from '../home/HomeParts'
import { u, UNIT_STYLE, padTop, padBot, COL } from '../home/scale'
import { RoundBtn, IcBack } from '../common/TopBar'

const CARD = 'var(--c-FFFBF0,#FFFBF0)'
const EDGE = 'var(--c-CDB89C,#CDB89C)'
const BASE = 'var(--c-EEDDC2,#EEDDC2)'
const HEAD = 'var(--c-FCEDCE,#FCEDCE)'
const LINE = 'var(--c-E6DCC9,#E6DCC9)'
const SUB = 'var(--c-8C7466,#8C7466)'

const CATEGORIES = [
  ['payment', '결제·보석', ['결제했는데 보석이 안 들어왔어요', '환불하고 싶어요', '구매한 단어장이 안 보여요']],
  ['study', '학습·복습', ['복습할 단어가 이상해요', '학습 기록이 사라졌어요', '연속 학습이 끊겼어요', '정답인데 틀렸다고 나와요']],
  ['word', '단어·뜻·발음', ['뜻이 틀렸어요', '예문이 이상해요', '발음이 안 들려요', '없는 단어가 있어요']],
  ['book', '단어장·상점', ['단어장이 안 보여요', '담은 단어가 없어졌어요', '이런 단어장을 만들어 주세요']],
  ['account', '계정·로그인', ['로그인이 안 돼요', '기기를 바꿨는데 기록이 없어요', '계정을 삭제하고 싶어요']],
  ['notify', '알림·위젯·소리', ['알림이 안 와요', '위젯이 안 바뀌어요', '소리가 안 나요']],
  ['bug', '오류·느려짐', ['앱이 꺼져요', '화면이 멈춰요', '너무 느려요', '글자나 화면이 깨져요']],
  ['idea', '기능 제안', ['새 학습 방식을 원해요', '화면을 이렇게 바꿔 주세요', '새 콘텐츠를 원해요']],
  ['etc', '기타', ['사용 방법이 궁금해요', '제휴하고 싶어요', '칭찬하고 싶어요']],
]
const MIN = 5
const MAX = 1000

const statusOf = (q) => (q.status === 'open' ? '확인 중' : '답변 완료')
const dayOf = (v) => {
  const d = new Date(v)
  return v && !Number.isNaN(d.getTime()) ? `${d.getMonth() + 1}월 ${d.getDate()}일` : ''
}

/** 앱 버전·기기 정보 — 문의에 함께 보낸다(이메일 같은 개인정보는 넣지 않는다) */
const deviceInfo = () => ({
  app_version: `${DeviceInfo.getVersion()} (${DeviceInfo.getBuildNumber()})`,
  platform: Platform.OS,
  os_version: DeviceInfo.getSystemVersion(),
  device: DeviceInfo.getModel(),
})

function Panel({ children, style }) {
  return (
    <div className="relative" style={{ paddingBottom: u(4), ...style }}>
      <div aria-hidden className="absolute inset-x-0 bottom-0" style={{ top: u(4), borderRadius: u(16), background: BASE, border: `${u(2)} solid ${EDGE}` }} />
      <div className="relative overflow-hidden" style={{ borderRadius: u(16), background: CARD, border: `${u(2)} solid ${EDGE}` }}>{children}</div>
    </div>
  )
}

function Row({ children, onPress, last }) {
  const { pressed, handlers } = usePress(onPress, { minMs: 80 })
  return (
    <button type="button" {...handlers} className="relative flex w-full select-none touch-manipulation items-center text-left"
      style={{ minHeight: u(48), padding: `${u(7)} ${u(14)} ${u(7)} ${u(18)}`, gap: u(10), background: pressed ? 'rgba(180,150,110,.12)' : 'transparent' }}>
      {children}
      <svg viewBox="0 0 10 16" aria-hidden style={{ width: u(8), height: u(13) }}>
        <path d="M2 2 L8 8 L2 14" stroke="var(--c-A8968A,#A8968A)" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {!last && <span aria-hidden className="absolute bottom-0" style={{ left: u(14), right: u(14), height: u(1.5), background: LINE }} />}
    </button>
  )
}

function Status({ q }) {
  const done = q.status !== 'open'
  return (
    <span className="hv-body inline-flex shrink-0 items-center rounded-full" style={{ height: u(22), padding: `0 ${u(8)}`, fontSize: u(11.5), fontWeight: 600, background: done ? 'var(--c-E9F5E4,#E9F5E4)' : 'var(--c-FFF4E2,#FFF4E2)', border: `${u(1.2)} solid ${done ? 'var(--c-B9DAAE,#B9DAAE)' : 'var(--c-F2B866,#F2B866)'}`, color: done ? 'var(--c-4E8A3E,#4E8A3E)' : 'var(--c-C9663F,#C9663F)' }}>
      {statusOf(q)}
    </span>
  )
}

function Pill({ active, children, onPress }) {
  const { pressed, handlers } = usePress(onPress, { minMs: 60 })
  return (
    <button type="button" aria-pressed={active} {...handlers} className="select-none touch-manipulation rounded-full transition-transform duration-[80ms]"
      style={{ minHeight: u(34), padding: `${u(5)} ${u(13)}`, background: active ? 'var(--c-7A5240,#7A5240)' : 'var(--c-FFFDF8,#FFFDF8)', border: `${u(1.5)} solid ${active ? 'var(--c-7A5240,#7A5240)' : 'var(--c-E2CFB2,#E2CFB2)'}`, transform: pressed ? 'scale(.95)' : 'none' }}>
      <span className="hv-body" style={{ fontSize: u(13.5), fontWeight: active ? 700 : 500, color: active ? '#fff' : 'var(--c-5B4338,#5B4338)' }}>{children}</span>
    </button>
  )
}

// 읽은 답변 — 답변을 고쳐 저장하면(replied_at 이 바뀜) 다시 안 읽은 것이 된다
const SEEN = 'hv2:supportSeen'
const seen = () => { try { return JSON.parse(localStorage.getItem(SEEN) || '{}') } catch { return {} } }
export const isReplySeen = (q) => seen()[q.id] === q.replied_at
export const markReplySeen = (q) => { try { localStorage.setItem(SEEN, JSON.stringify({ ...seen(), [q.id]: q.replied_at })) } catch { /* noop */ } }

/** 문의 한 건의 전체 내용과 답변 */
export function InquirySheet({ q, close, title }) {
  const box = { marginTop: u(8), padding: `${u(12)} ${u(14)}`, borderRadius: u(14), border: `${u(1.5)} solid var(--c-E6D8C2,#E6D8C2)` }
  const text = { fontSize: u(14.5), lineHeight: 1.55, color: INK }
  return (
    <SheetFrame title={title || q.category_label || '내 문의'} close={close}>
      <div className="flex items-center" style={{ gap: u(8) }}>
        <Status q={q} />
        <span className="hv-body" style={{ fontSize: u(12.5), color: SUB }}>{dayOf(q.created_at)}</span>
      </div>
      {q.topic && <p className="break-keep" style={{ marginTop: u(10), fontSize: u(16) }}>{q.topic}</p>}
      <div style={{ ...box, background: 'var(--c-FFFDF8,#FFFDF8)' }}>
        <p className="hv-body whitespace-pre-line" style={text}>{q.content}</p>
      </div>
      {q.reply && (
        <>
          <p style={{ marginTop: u(16), fontSize: u(16) }}>답변 <span className="hv-body" style={{ fontSize: u(12.5), color: SUB }}>{dayOf(q.replied_at)}</span></p>
          <div style={{ ...box, background: 'var(--c-FFF4E2,#FFF4E2)' }}>
            <p className="hv-body whitespace-pre-line" style={text}>{q.reply}</p>
          </div>
        </>
      )}
    </SheetFrame>
  )
}

/**
 * 고객지원 풀시트 — 첫 화면(분류 · 내 문의) → 쓰기.
 * 키보드가 올라오면 화면이 그만큼 줄어, 아래 고정한 보내기 버튼은 키보드 위에 남는다.
 */
export default function SupportPage({ close }) {
  const ov = useOverlay()
  const env = useEnv()
  const list = useSupport().data?.inquiries || []
  const [category, setCategory] = useState(null) // null 이면 첫 화면
  const [last, setLast] = useState(null) // 쓰던 분류 — 같은 분류로 돌아오면 고른 항목을 남긴다
  const [topic, setTopic] = useState('')
  const [content, setContent] = useState('')
  const [busy, setBusy] = useState(false)
  const body = useRef(null)
  const inputY = useRef(0)
  const cat = CATEGORIES.find((c) => c[0] === category)
  const ok = content.trim().length >= MIN && !busy

  const toHome = () => { Keyboard.dismiss(); setCategory(null) }
  const pick = (key) => {
    if (key !== last) setTopic('')
    setLast(key)
    setCategory(key)
    body.current?.scrollTo({ y: 0, animated: false })
  }
  useBackHandler(toHome, !!cat)

  // 키보드가 올라온 뒤 입력칸이 보이는 자리로 올린다
  const onFocus = () => setTimeout(() => body.current?.scrollTo({ y: Math.max(0, inputY.current - 8), animated: true }), 300)

  const send = async () => {
    if (!ok) return
    setBusy(true)
    try {
      await sendSupport({ category, topic, content: content.trim(), ...deviceInfo() })
      ov.toast('보냈어요. 답변은 내 문의에서 볼 수 있어요')
      setContent('')
      setTopic('')
      toHome()
    } catch (e) {
      ov.toast(e?.message || '보내지 못했어요')
    }
    setBusy(false)
  }
  const openInquiry = (q) => {
    if (q.reply) markReplySeen(q)
    ov.openSheet(({ close: c }) => <InquirySheet q={q} close={c} />, { title: '내 문의', bare: true })
  }

  const k = env.unit
  return (
    <div className="relative flex h-[100dvh] w-full flex-col overflow-hidden font-hv" style={{ ...UNIT_STYLE, background: 'var(--hv-page)', color: INK }}>
      <Backdrop />
      <div className="relative mx-auto w-full shrink-0" style={{ maxWidth: u(560), padding: `${padTop(56)} ${u(23)} ${u(6)}` }}>
        <div className="relative flex items-center">
          <RoundBtn label="뒤로" onPress={cat ? toHome : close}><IcBack /></RoundBtn>
          <h1 className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap" style={{ fontSize: u(22), color: INK }}>{cat ? cat[1] : '고객지원'}</h1>
        </div>
      </div>

      <div ref={body} className="relative min-h-0 w-full flex-1 overflow-y-auto overflow-x-hidden">
        <div className="mx-auto flex flex-col" style={{ width: COL, padding: `${u(12)} 0 ${cat ? u(12) : padBot(24)}` }}>
          {!cat && (
            <>
              <h2 className="text-center" style={{ fontSize: u(20), marginBottom: u(12) }}>무엇을 도와드릴까요?</h2>
              <Panel>
                {CATEGORIES.map(([key, name], i) => (
                  <Row key={key} last={i === CATEGORIES.length - 1} onPress={() => pick(key)}>
                    <span className="flex-1" style={{ fontSize: u(16.5) }}>{name}</span>
                  </Row>
                ))}
              </Panel>
              {list.length > 0 && (
                <Panel style={{ marginTop: u(14) }}>
                  <div className="flex items-center" style={{ height: u(34), padding: `0 ${u(14)}`, background: HEAD, borderBottom: `${u(1.5)} solid ${LINE}` }}>
                    <span style={{ fontSize: u(16) }}>내 문의</span>
                  </div>
                  {list.map((q, i) => (
                    <Row key={q.id} last={i === list.length - 1} onPress={() => openInquiry(q)}>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span style={{ fontSize: u(15.5), lineHeight: 1.25 }}>{q.category_label}</span>
                        <span className="hv-body truncate" style={{ marginTop: u(2), fontSize: u(12.5), color: SUB }}>{String(q.content || '').replace(/\s+/g, ' ')}</span>
                      </span>
                      <Status q={q} />
                    </Row>
                  ))}
                </Panel>
              )}
            </>
          )}

          {cat && (
            <>
              <div className="flex flex-wrap" style={{ gap: u(7) }}>
                {cat[2].map((t) => <Pill key={t} active={topic === t} onPress={() => setTopic(topic === t ? '' : t)}>{t}</Pill>)}
              </div>
              <div onLayout={(e) => { inputY.current = e.nativeEvent.layout.y }}
                style={{ marginTop: u(14), padding: `${u(12)} ${u(14)} ${u(8)}`, borderRadius: u(14), background: 'var(--c-FFFFFF,#FFFFFF)', border: `${u(2)} solid var(--c-F2B866,#F2B866)` }}>
                <TextInput value={content} onChangeText={setContent} onFocus={onFocus} multiline maxLength={MAX}
                  placeholder="어떤 일이 있었는지 적어 주세요" placeholderTextColor={color('var(--c-B5A493,#B5A493)', env)}
                  selectionColor={color('var(--c-FD9F76,#FD9F76)', env)} keyboardAppearance={env.theme === 'night' ? 'dark' : 'light'}
                  underlineColorAndroid="transparent" allowFontScaling={false} accessibilityLabel="문의 내용"
                  style={{ height: 170 * k, padding: 0, textAlignVertical: 'top', includeFontPadding: false, fontFamily: familyOf({ family: 'body', weight: 500 }), fontSize: 15 * k, color: color(INK, env) }} />
                <div className="flex justify-end">
                  <span className="hv-body tabular-nums" style={{ fontSize: u(12.5), color: SUB }}>{content.length} / {MAX}</span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {cat && (
        <div className="relative flex shrink-0 flex-col items-center" style={{ padding: `${u(4)} 0 ${padBot(14)}` }}>
          <span className="hv-body" style={{ marginBottom: u(8), fontSize: u(12.5), color: SUB }}>앱 버전·기기 정보가 함께 전달돼요</span>
          <Slab label="보내기" face={ok ? 'var(--c-FD9F76,#FD9F76)' : 'var(--c-EAE1D5,#EAE1D5)'} edge={ok ? 'var(--c-D17552,#D17552)' : 'var(--c-D3C5B3,#D3C5B3)'} base={ok ? 'var(--c-E98660,#E98660)' : 'var(--c-DDD0BF,#DDD0BF)'}
            depth={ok ? 5 : 3} radius={16} onPress={ok ? send : undefined} style={{ width: COL, height: u(52) }}>
            <span className="flex h-full items-center justify-center" style={{ fontSize: u(19), ...(ok ? outlined('var(--c-C9663F,#C9663F)', 4) : { color: 'var(--c-B3A497,#B3A497)' }) }}>{busy ? '보내는 중…' : '보내기'}</span>
          </Slab>
        </div>
      )}
    </div>
  )
}
