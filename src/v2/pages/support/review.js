import { Linking, Platform } from 'react-native'

// 스토어 식별자 — iOS 앱 ID 는 heyvoca_back/app/services/store_version.py, 패키지명은 android/app/build.gradle
const IOS_APP_ID = '6751544570'
const ANDROID_PACKAGE = 'com.ghmate.heyvoca'

/**
 * 스토어의 별점·리뷰 화면 열기. 열지 못하면 던진다.
 * Android 는 market:// 를 쓰지 않는다 — 갤럭시 스토어·원스토어도 받는 주소라 앱 선택 창이 뜬다. https 주소는 Google Play 로 바로 간다.
 */
export async function openStoreReview() {
  if (Platform.OS !== 'ios') { await Linking.openURL(`https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}`); return }
  const [app, web] = [`itms-apps://itunes.apple.com/app/id${IOS_APP_ID}?action=write-review`, `https://apps.apple.com/app/id${IOS_APP_ID}?action=write-review`]
  try { await Linking.openURL(app) } catch { await Linking.openURL(web) }
}
