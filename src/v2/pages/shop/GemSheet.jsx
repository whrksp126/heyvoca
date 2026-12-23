import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useOverlay } from '../../overlay'
import { useQuery, invalidateQuery } from '../../api/query'
import { v2Fetch } from '../../api/client'
import { INK, Slab, outlined } from '../home/HomeParts'
import { u } from '../home/scale'
import { SheetFrame } from '../common/Sheet'
import postMessageManager from '../../../webutils/postMessageManager'
import { getNativeEnv, nativeUnavailableReason, describeBridgeError } from '../../../webutils/nativeBridge'
import { feel } from '../../lib/feel'
import { trackCheckout, trackPurchase, trackPurchaseFail } from '../../lib/analytics'
import gem from '../../assets/hv/profile/ic_gem.webp'

const SUB = 'var(--c-8C7466,#8C7466)'
const ACK_MS = 15000 // 앱이 '결제 시작' 신호를 줄 때까지
const RESULT_MS = 5 * 60 * 1000 // 시작은 했는데 결과가 안 올 때 — 결제를 취소하지 않고 화면만 풀어 준다

const Img = ({ src, w, style }) => <img src={src} alt="" draggable={false} className="pointer-events-none select-none object-contain" style={{ width: u(w), ...style }} />
const won = (n) => `${(Number(n) || 0).toLocaleString('ko-KR')}원`

/** 보석 더미 — 많을수록 여러 개 겹쳐 그린다 */
function GemPile({ n }) {
  const k = n >= 1000 ? 3 : n >= 500 ? 2 : 1
  return (
    <span className="relative flex items-center justify-center" style={{ width: u(56), height: u(48) }}>
      {Array.from({ length: k }, (_, i) => (
        <Img key={i} src={gem} w={34 - i * 3} style={{ position: 'absolute', left: u(11 + (i - (k - 1) / 2) * 14), top: u(8 + (i % 2) * 6), transform: `rotate(${(i - 1) * 12}deg)` }} />
      ))}
    </span>
  )
}

/** 결제 상태 그림 — 기다림: 보석 둘레를 도는 고리 / 취소: 빛 잃은 보석 + 회색 X / 실패: 보석 + 빨간 느낌표 */
function PayState({ kind, n }) {
  const wait = kind === 'paying' || kind === 'late'
  const S = 104
  const badge = kind === 'cancel' ? 'var(--c-A8927F,#A8927F)' : 'var(--c-D0584A,#D0584A)'
  return (
    <span className="relative flex items-center justify-center" style={{ width: u(S), height: u(S) }}>
      <svg viewBox="0 0 104 104" aria-hidden className="absolute inset-0" style={{ width: u(S), height: u(S) }}>
        <circle cx="52" cy="52" r="46" fill={wait ? 'var(--c-EAF3FB,#EAF3FB)' : 'var(--c-F3E6D2,#F3E6D2)'} stroke={wait ? 'var(--c-DDEBFB,#DDEBFB)' : 'var(--c-E6D8C2,#E6D8C2)'} strokeWidth="7" />
      </svg>
      {wait && (
        <motion.div aria-hidden className="absolute inset-0" animate={{ rotate: [0, 360] }} transition={{ duration: 1.1, repeat: Infinity, ease: 'linear' }}>
          <svg viewBox="0 0 104 104" style={{ width: u(S), height: u(S) }}><path d="M52 6 A46 46 0 0 1 98 52" fill="none" stroke="var(--c-3F86C4,#3F86C4)" strokeWidth="7" strokeLinecap="round" /></svg>
        </motion.div>
      )}
      <motion.span key={kind} style={{ opacity: kind === 'cancel' ? 0.45 : 1, filter: kind === 'cancel' ? 'grayscale(1)' : 'none' }}
        initial={{ y: 0, x: 0 }} animate={wait ? { y: 0, x: 0 } : { y: [0, 5, 3], x: [0, -7, 7, -5, 5, 0] }} transition={{ duration: 0.42 }}><GemPile n={n} /></motion.span>
      {!wait && (
        <motion.span key={`${kind}b`} aria-hidden className="absolute flex items-center justify-center rounded-full" initial={{ scale: 0 }} animate={{ scale: [0, 1.25, 1] }} transition={{ duration: 0.3, delay: 0.12 }}
          style={{ right: u(2), bottom: u(4), width: u(34), height: u(34), background: badge, border: `${u(3)} solid var(--c-FFFBF0,#FFFBF0)` }}>
          <svg viewBox="0 0 16 16" style={{ width: u(16), height: u(16) }}>
            {kind === 'cancel' ? <path d="M4 4 L12 12 M12 4 L4 12" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" /> : <path d="M8 2.5 V9 M8 13 V13.2" stroke="#fff" strokeWidth="3" strokeLinecap="round" />}
          </svg>
        </motion.span>
      )}
    </span>
  )
}

/**
 * 보석 충전 — 기존 인앱 결제 그대로(상품: /v2/shop/gems → /mainpage/products, 결제: 네이티브 iapPurchase,
 * 지급: 앱이 /purchase/verify 로 검증한 뒤 결과를 postMessage 로 돌려준다).
 */
export default function GemSheet({ close, reason, onCharged }) {
  const ov = useOverlay()
  const env = getNativeEnv()
  const platform = env.platform === 'ios' ? 'ios' : 'android'
  const { data } = useQuery(['v2', 'shop-gems', platform], () => v2Fetch('/shop/gems', 'GET', { platform }), { staleTime: 300000 })
  const products = data?.products || []
  const [st, setSt] = useState({ phase: 'list' }) // list | paying | late(오래 걸림) | cancel | error | done
  const timers = useRef([])
  const paying = useRef(null) // 결제 중인 상품(분석용)
  const clear = () => { timers.current.forEach(clearTimeout); timers.current = [] }

  // 고른 상품(p)은 남겨 둔다 — '다시 결제하기'에 쓴다
  const fail = (next) => { feel.denied(); setSt((s) => ({ p: s.p, ...next })) }

  useEffect(() => {
    postMessageManager.setupIAPPurchaseSuccess((d) => {
      clear()
      const r = d?.data?.data
      if (r?.verified) {
        trackPurchase(paying.current, r)
        setSt({ phase: 'done', added: Number(r.gem_added) || 0, total: Number(r.total_gems) || 0 })
        invalidateQuery(['v2', 'shop']); invalidateQuery(['v2', 'me']); invalidateQuery(['v2', 'home'])
      } else {
        trackPurchaseFail(paying.current, 'not_verified')
        fail({ phase: 'error', msg: '결제 확인을 받지 못했어요. 보석이 안 들어왔으면 고객지원으로 알려 주세요.' })
      }
    })
    postMessageManager.setupIAPPurchaseError((d) => {
      clear()
      const m = typeof d?.data === 'string' ? d.data : d?.data?.message
      const cancelled = /cancel/i.test(String(d?.data?.error || d?.data?.code || ''))
      trackPurchaseFail(paying.current, cancelled ? 'cancelled' : d?.data?.error || d?.data?.code)
      fail(cancelled ? { phase: 'cancel' } : { phase: 'error', msg: m || '스토어에서 결제를 마치지 못했어요.' })
    })
    return () => { clear(); postMessageManager.removeIAPPurchaseSuccess(); postMessageManager.removeIAPPurchaseError() }
  }, [])

  const pay = (p) => {
    const blocked = nativeUnavailableReason('iapPurchase')
    if (blocked) { ov.toast(env.isApp ? describeBridgeError(blocked) : '보석 충전은 헤이보카 앱에서 할 수 있어요'); return }
    clear()
    setSt({ phase: 'paying', p })
    paying.current = p
    trackCheckout(p)
    let acked = false
    const off = postMessageManager.waitFor('iap_purchase_started', () => { acked = true })
    timers.current.push(setTimeout(() => { if (!acked) { off(); trackPurchaseFail(p, 'no_response'); setSt({ phase: 'error', msg: '앱이 응답하지 않아요. 앱을 최신 버전으로 업데이트해 주세요.', p }) } }, ACK_MS))
    timers.current.push(setTimeout(() => setSt((s) => (s.phase === 'paying' ? { phase: 'late', p } : s)), RESULT_MS))
    window.ReactNativeWebView?.postMessage(JSON.stringify({ type: 'iapPurchase', props: { itemId: p.product_id } }))
  }

  const btn = (label, onPress, main) => (
    <Slab label={label} face={main ? 'var(--c-FD9F76,#FD9F76)' : 'var(--c-FFFDF8,#FFFDF8)'} edge={main ? 'var(--c-D17552,#D17552)' : 'var(--c-D6C2A4,#D6C2A4)'} base={main ? 'var(--c-E98660,#E98660)' : 'var(--c-E6D5BA,#E6D5BA)'} depth={5} radius={16} onPress={onPress} style={{ width: u(main ? 180 : 130), height: u(52) }}>
      <span className="flex h-full items-center justify-center" style={{ fontSize: u(main ? 19 : 18), ...(main ? outlined('var(--c-C9663F,#C9663F)', 4) : { color: 'var(--c-7A6253,#7A6253)' }) }}>{label}</span>
    </Slab>
  )

  if (st.phase === 'done') {
    return (
      <SheetFrame title="충전 완료" close={close} footer={<div className="flex justify-center">{btn(onCharged ? '이어서 하기' : '좋아요', () => { close(); onCharged?.(st.total) }, true)}</div>}>
        <div className="flex flex-col items-center" style={{ paddingTop: u(6) }}>
          <motion.span initial={{ scale: 0.4, rotate: -10 }} animate={{ scale: [0.4, 1.2, 1], rotate: [-10, 6, 0] }} transition={{ duration: 0.45 }}><GemPile n={st.added} /></motion.span>
          <span style={{ marginTop: u(8), fontSize: u(26), ...outlined('var(--c-4E8FD0,#4E8FD0)', 5) }}>+{st.added}</span>
          <span className="hv-body" style={{ marginTop: u(6), fontSize: u(14.5), color: SUB }}>지금 보석 {st.total.toLocaleString('ko-KR')}개</span>
        </div>
      </SheetFrame>
    )
  }
  if (st.phase !== 'list') {
    const V = {
      paying: { title: '결제를 기다리고 있어요', head: '스토어 창에서 결제를 마무리해 주세요', body: '결제가 확인되면 보석이 바로 들어와요' },
      late: { title: '결제를 확인하고 있어요', head: '확인이 조금 늦어지고 있어요', body: '이 창을 닫아도 결제가 확인되면 보석이 들어와요' },
      cancel: { title: '결제를 취소했어요', head: '결제가 이뤄지지 않았어요', body: '보석이 필요할 때 언제든 다시 충전할 수 있어요' },
      error: { title: '결제하지 못했어요', head: st.msg },
    }[st.phase]
    const stopped = st.phase === 'cancel' || st.phase === 'error'
    return (
      <SheetFrame title={V.title} close={st.phase === 'paying' ? undefined : close}
        footer={stopped ? <div className="flex justify-center" style={{ gap: u(10) }}>{btn('닫기', close)}{st.p ? btn('다시 결제하기', () => pay(st.p), true) : btn('상품 보기', () => setSt({ phase: 'list' }), true)}</div>
          : st.phase === 'late' ? <div className="flex justify-center">{btn('확인', close, true)}</div> : null}>
        <div className="flex flex-col items-center text-center" style={{ padding: `${u(8)} 0 ${u(6)}` }}>
          <PayState kind={st.phase} n={st.p?.gems || 10} />
          {st.p && <span className="hv-body" style={{ marginTop: u(12), padding: `${u(4)} ${u(12)}`, borderRadius: u(12), background: 'var(--c-F3E6D2,#F3E6D2)', fontSize: u(13), fontWeight: 700, color: 'var(--c-7A6253,#7A6253)' }}>보석 {st.p.gems}개 · {won(st.p.price)}</span>}
          <p className="break-keep" style={{ marginTop: u(12), fontSize: u(17.5), lineHeight: 1.4, color: INK }}>{V.head}</p>
          {V.body && <p className="hv-body break-keep" style={{ marginTop: u(5), fontSize: u(13.5), lineHeight: 1.5, color: SUB }}>{V.body}</p>}
        </div>
      </SheetFrame>
    )
  }
  return (
    <SheetFrame title="보석 충전" close={close}>
      {reason && <p className="hv-body text-center break-keep" style={{ marginBottom: u(12), fontSize: u(14.5), lineHeight: 1.5, color: 'var(--c-B4552A,#B4552A)', fontWeight: 700 }}>{reason}</p>}
      <div className="flex flex-col" style={{ gap: u(10), paddingTop: u(2) }}>
        {!products.length && <p className="hv-body text-center" style={{ padding: `${u(20)} 0`, fontSize: u(14), color: SUB }}>상품을 불러오는 중…</p>}
        {products.map((p, i) => (
          <Slab key={p.product_id} label={`${p.name} ${won(p.price)}`} face="var(--c-FFFDF8,#FFFDF8)" edge="var(--c-D6C2A4,#D6C2A4)" base="var(--c-E6D5BA,#E6D5BA)" depth={4} radius={16} onPress={() => pay(p)} style={{ width: '100%', height: u(70) }}>
            <span className="flex h-full items-center" style={{ padding: `0 ${u(14)} 0 ${u(8)}`, gap: u(8) }}>
              <GemPile n={p.gems} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span style={{ fontSize: u(18), color: INK }}>보석 {p.gems}개</span>
                {i === products.length - 1 && products.length > 1 && <span className="hv-body" style={{ fontSize: u(12), color: 'var(--c-C26B3F,#C26B3F)', fontWeight: 700 }}>가장 넉넉해요</span>}
              </span>
              <span className="flex items-center justify-center" style={{ height: u(38), padding: `0 ${u(14)}`, borderRadius: u(12), background: 'var(--c-FFEDE0,#FFEDE0)', border: `${u(1.6)} solid var(--c-F4B98F,#F4B98F)`, fontSize: u(16), color: 'var(--c-B4552A,#B4552A)' }}>{won(p.price)}</span>
            </span>
          </Slab>
        ))}
      </div>
      <p className="hv-body text-center break-keep" style={{ marginTop: u(14), fontSize: u(12), lineHeight: 1.5, color: 'var(--c-A8927F,#A8927F)' }}>
        {env.isApp ? '결제는 스토어 계정으로 진행돼요.' : '보석 충전은 헤이보카 앱에서 할 수 있어요.'}
      </p>
    </SheetFrame>
  )
}
