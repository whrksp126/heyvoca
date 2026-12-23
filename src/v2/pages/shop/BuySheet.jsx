import { useState } from 'react'
import { useOverlay } from '../../overlay'
import { useShop, buyShop } from '../../api'
import { getMyBooks, useMyBooks } from '../../api/books'
import { trackShopBuy } from '../../lib/analytics'
import { takeAfterBook } from '../../lib/afterBook'
import { playBookGet } from './BookGetFx'
import { INK, Slab, outlined } from '../home/HomeParts'
import { u } from '../home/scale'
import { SheetFrame } from '../common/Sheet'
import GemSheet from './GemSheet'
import gem from '../../assets/hv/profile/ic_gem.webp'
import { Spin, DoneCheck } from '../common/Spin'
import { feel } from '../../lib/feel'

const Img = ({ src, w }) => <img src={src} alt="" draggable={false} className="pointer-events-none select-none object-contain" style={{ width: u(w) }} />

/**
 * 구매 확인 바텀시트 — 상점·단어장 상세·연속 기록(보호권)에서 같이 쓴다.
 * item = { kind: 'book'|'item'|'empty_book', id, name, price, img(url), plus?(새 단어 수), words?(날아갈 단어 글자) }
 */
export default function BuySheet({ item, close, onDone }) {
  const ov = useOverlay()
  const gems = useShop().data?.gems
  const have = useMyBooks().data?.all_count
  const [busy, setBusy] = useState(false) // false | 'wait'(서버 답을 기다림) | 'done'(승인됨)
  const isEmpty = item.kind === 'empty_book'
  const [title, setTitle] = useState('내 단어장')
  const free = !item.price
  const lack = !busy && !free && gems != null && gems < item.price
  const charge = () => { close(); setTimeout(() => ov.openSheet(({ close: c }) => <GemSheet close={c} />, { title: '보석 충전', bare: true }), 260) }
  const buy = async () => {
    if (lack) { charge(); return }
    if (isEmpty && !title.trim()) { ov.toast('단어장 이름을 적어 주세요'); return }
    setBusy('wait')
    try {
      // 사기 전 내 단어 수 — 연출에서 여기부터 올라간다
      const before = item.kind === 'book' ? have ?? (await getMyBooks().catch(() => null))?.all_count ?? 0 : 0
      await buyShop({ kind: item.kind, id: item.id, ...(isEmpty ? { title: title.trim() } : {}) })
      trackShopBuy(item, item.price)
      // 승인된 순간 — 고리가 체크로 바뀌며 소리가 난다. 잠깐 보여 준 뒤 시트를 내린다
      setBusy('done'); feel.purchase()
      await new Promise((r) => setTimeout(r, 460))
      close()
      onDone?.()
      if (item.kind === 'book') {
        const next = takeAfterBook()
        // 시트가 내려간 뒤 — 산 단어장이 '내 단어'로 들어오는 연출
        setTimeout(async () => {
          await playBookGet({ img: item.img, name: item.name, words: item.words, plus: item.plus ?? 0, before })
          next?.() // 새 단어 학습에서 넘어왔으면 그 자리에서 바로 이어 배운다
        }, 240)
        return
      }
      ov.toast(isEmpty ? '새 단어장을 만들었어요!' : '구매했어요!')
    } catch (e) {
      setBusy(false); feel.denied()
      ov.toast(e.code === 'not_enough_gems' || e.message === 'not_enough_gems' ? '보석이 부족해요' : e.message || '사지 못했어요')
    }
  }
  return (
    <SheetFrame close={close}
      footer={(
        <div className="flex justify-center" style={{ gap: u(10) }}>
          <Slab label="취소" face="var(--c-FFFDF8,#FFFDF8)" edge="var(--c-D6C2A4,#D6C2A4)" base="var(--c-E6D5BA,#E6D5BA)" depth={5} radius={16} onPress={close} style={{ width: u(130), height: u(52) }}>
            <span className="flex h-full items-center justify-center" style={{ fontSize: u(18), color: 'var(--c-7A6253,#7A6253)' }}>취소</span>
          </Slab>
          <Slab label={lack ? '보석 충전하기' : isEmpty ? '만들기' : '구매하기'} face="var(--c-FDB660,#FDB660)" edge="var(--c-D98C34,#D98C34)" base="var(--c-E9A04B,#E9A04B)" depth={5} radius={16} onPress={busy ? undefined : buy} style={{ width: u(180), height: u(52) }}>
            <span className="flex h-full items-center justify-center" style={{ fontSize: u(19), ...outlined('var(--c-C77B26,#C77B26)', 4.5) }}>{busy === 'done' ? <DoneCheck /> : busy ? <Spin /> : lack ? '보석 충전하기' : isEmpty ? '만들기' : '구매하기'}</span>
          </Slab>
        </div>
      )}>
      <div className="flex flex-col items-center" style={{ paddingTop: u(10) }}>
        <span className="flex items-center justify-center rounded-full" style={{ width: u(96), height: u(96), background: 'var(--c-F6ECDC,#F6ECDC)' }}>
          {item.img && <Img src={item.img} w={66} />}
        </span>
        <span className="text-center" style={{ marginTop: u(10), fontSize: u(19), color: INK }}>{item.name}</span>
        {free
          ? <span className="hv-body" style={{ marginTop: u(6), fontSize: u(14.5), color: 'var(--c-6E5A4E,#6E5A4E)' }}>무료로 만들어요</span>
          : (
            <span className="hv-body flex items-center" style={{ marginTop: u(6), gap: u(4), fontSize: u(14.5), color: 'var(--c-6E5A4E,#6E5A4E)' }}>
              <Img src={gem} w={17} />{item.price}개로 살까요?
            </span>
          )}
        {isEmpty && (
          <input value={title} onChange={(e) => setTitle(e.target.value.slice(0, 20))} aria-label="단어장 이름" placeholder="단어장 이름"
            className="hv-body w-full text-center outline-none"
            style={{ marginTop: u(12), height: u(46), borderRadius: u(14), background: 'var(--c-FFFDF8,#FFFDF8)', border: `${u(1.8)} solid var(--c-E3D3BC,#E3D3BC)`, fontSize: u(16), color: INK }} />
        )}
        {lack && <span className="hv-body" style={{ marginTop: u(4), fontSize: u(12.5), color: 'var(--c-D0584A,#D0584A)' }}>보석이 {item.price - gems}개 모자라요</span>}
      </div>
    </SheetFrame>
  )
}
