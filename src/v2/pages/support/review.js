import { Linking, Platform } from 'react-native'

// 스토어 식별자 — iOS 앱 ID 는 heyvoca_back/app/services/store_version.py, 패키지명은 android/app/build.gradle
const IOS_APP_ID = '6751544570'
const ANDROID_PACKAGE = 'com.ghmate.heyvoca'

/** 스토어의 별점·리뷰 화면 열기. 스토어 앱 주소를 못 열면 https 주소로. 둘 다 실패하면 던진다. */
export async function openStoreReview() {
  const [app, web] = Platform.OS === 'ios'
    ? [`itms-apps://itunes.apple.com/app/id${IOS_APP_ID}?action=write-review`, `https://apps.apple.com/app/id${IOS_APP_ID}?action=write-review`]
    : [`market://details?id=${ANDROID_PACKAGE}`, `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}`]
  try { await Linking.openURL(app) } catch { await Linking.openURL(web) }
}
