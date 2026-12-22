import allBook from '../../assets/hv/home/book.webp'

const art = {
  '../../assets/hv/shop/bk_basic@2x.webp': require('../../assets/hv/shop/bk_basic.webp'),
  '../../assets/hv/shop/bk_biz@2x.webp': require('../../assets/hv/shop/bk_biz.webp'),
  '../../assets/hv/shop/bk_daily@2x.webp': require('../../assets/hv/shop/bk_daily.webp'),
  '../../assets/hv/shop/bk_edu@2x.webp': require('../../assets/hv/shop/bk_edu.webp'),
  '../../assets/hv/shop/bk_exam@2x.webp': require('../../assets/hv/shop/bk_exam.webp'),
  '../../assets/hv/shop/bk_food@2x.webp': require('../../assets/hv/shop/bk_food.webp'),
  '../../assets/hv/shop/bk_jlpt@2x.webp': require('../../assets/hv/shop/bk_jlpt.webp'),
  '../../assets/hv/shop/bk_medical@2x.webp': require('../../assets/hv/shop/bk_medical.webp'),
  '../../assets/hv/shop/bk_suneung@2x.webp': require('../../assets/hv/shop/bk_suneung.webp'),
  '../../assets/hv/shop/bk_theme@2x.webp': require('../../assets/hv/shop/bk_theme.webp'),
  '../../assets/hv/shop/bk_toeic@2x.webp': require('../../assets/hv/shop/bk_toeic.webp'),
  '../../assets/hv/shop/bk_travel@2x.webp': require('../../assets/hv/shop/bk_travel.webp'),
  '../../assets/hv/shop/header@2x.webp': require('../../assets/hv/shop/header.webp'),
  '../../assets/hv/shop/it_adfree@2x.webp': require('../../assets/hv/shop/it_adfree.webp'),
  '../../assets/hv/shop/it_combo@2x.webp': require('../../assets/hv/shop/it_combo.webp'),
  '../../assets/hv/shop/it_emptybook@2x.webp': require('../../assets/hv/shop/it_emptybook.webp'),
  '../../assets/hv/shop/it_hint@2x.webp': require('../../assets/hv/shop/it_hint.webp'),
  '../../assets/hv/shop/it_potion@2x.webp': require('../../assets/hv/shop/it_potion.webp'),
  '../../assets/hv/shop/it_shield@2x.webp': require('../../assets/hv/shop/it_shield.webp'),
}
/** 단어장 표지 그림 — 키(bk_daily 등)가 없으면 '내 모든 단어' 책 그림 */
export const coverSrc = (k) => (k ? art[`../../assets/hv/shop/${k}@2x.webp`] : allBook)
