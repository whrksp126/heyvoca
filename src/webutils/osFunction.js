import postMessageManager from './postMessageManager';

// 기기 타입 조회
export function getDevicePlatform() {
  const userAgent = navigator.userAgent || navigator.vendor || window.opera;
  const isAppWebView = userAgent.includes('HeyVoca');

  if (isAppWebView) {
    if (userAgent.includes('Android')) {
      return 'android';
    } else if (userAgent.includes('iOS')) {
      return 'ios';
    } else {
      return 'app';
    }
  } else {
    return 'web';
  }
}

// 앱 WebView의 userAgent에서 버전/빌드 번호 파싱
// - 앱: { platform: 'iOS'|'Android', version: '1.0.1', build: '14' }
// - 웹 브라우저: null
export function parseAppVersion() {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const m = ua.match(/HeyVoca (iOS|Android)\/([\d.]+)(?:\s*\(build\s*([^)]+)\))?/);
  if (!m) return null;
  return { platform: m[1], version: m[2], build: m[3] || null };
}

// "x.y.z" 단순 semver 비교: a >= b 면 true (빌드/프리릴리스 무시).
function isVersionGte(a, b) {
  const pa = String(a || '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff > 0;
  }
  return true; // 동일
}

// 현재 앱(WebView) 버전이 minVersion 이상인지. 순수 웹 브라우저면 false(네이티브 기능 없음).
// 웹앱 구조상, 웹이 의존하는 네이티브 기능이 특정 앱 버전부터 존재할 때 이 함수로 분기한다.
// (앱 심사/업데이트 지연으로 구버전 앱이 남아있을 수 있으므로, 버전 미달 시 구버전 동작으로 폴백)
export function isAppVersionAtLeast(minVersion) {
  const info = parseAppVersion();
  if (!info || !info.version) return false;
  return isVersionGte(info.version, minVersion);
}

// OS 알림 권한 네이티브 핸들러(checkNotificationPermission)가 포함된 최소 앱 버전.
// PushNotificationsNewFullSheet.jsx의 동일 상수와 맞춰야 함 — 네이티브 응답 포맷 변경 시 함께 확인.
const NOTIF_PERMISSION_MIN_APP_VERSION = '1.0.3';

// 현재 OS 알림 권한이 "이미 허용"된 상태인지 확인한다 (권한 요청 프롬프트 없이 상태만 조회).
// 반환값: true(허용됨) | false(거부/미허용) | null(확인 불가 — 구버전 앱, 응답 지연 등).
// 호출부는 null을 "확인 불가"로 취급해 안전하게 기존 동작(프롬프트 노출)을 유지해야 한다.
export function checkNotificationPermissionGranted() {
  return new Promise((resolve) => {
    const isRNWebView = typeof window !== 'undefined' && !!window.ReactNativeWebView;

    if (isRNWebView) {
      if (!isAppVersionAtLeast(NOTIF_PERMISSION_MIN_APP_VERSION)) {
        resolve(null); // 구버전 앱 — 네이티브 핸들러 없음
        return;
      }
      let settled = false;
      const finish = (value) => {
        if (settled) return;
        settled = true;
        postMessageManager.removeListener('notification_permission_status');
        resolve(value);
      };
      postMessageManager.addListener('notification_permission_status', (data) => {
        finish(!!data.granted);
      });
      postMessageManager.sendMessageToReactNative('checkNotificationPermission', {});
      // 네이티브 응답이 오지 않는 경우를 대비한 안전장치
      setTimeout(() => finish(null), 1500);
      return;
    }

    // 순수 웹(비앱) 환경 폴백: 브라우저 Notification API
    if (typeof Notification !== 'undefined' && Notification.permission) {
      resolve(Notification.permission === 'granted');
      return;
    }

    resolve(null);
  });
}

// 외부 브라우저로 URL 열기
// - 앱(WebView): 네이티브에 메시지 전달 → Linking.openURL
// - 웹: 새 탭으로 열기
export function openExternalUrl(url) {
  if (getDevicePlatform() !== 'web' && window.ReactNativeWebView) {
    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'openUrl', props: { url } }));
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

// 토스트 메시지 표시 함수 — 웹·앱 모두 위 웹 토스트로 그린다(네이티브 위임 없음)
export async function showToast(message) {
  // v2 화면 위에서는 v2 토스트로 그린다(모양·자리 통일)
  if (typeof window !== 'undefined' && window.__hvToast) { window.__hvToast(message); return; }
}

// 진동 함수
// 사용 예시:
// 1. 지정된 시간 진동 (예: 100ms):
//    vibrate({ duration: 100 });
//
// 2. 기본 진동 (400ms):
//    vibrate();  // 또는 vibrate({})
//
// 3. 진동 취소:
//    vibrate({ cancel: true });
let vibrateInterceptor = null;
// lib/feel/haptics.js 가 등록 — 앱 1.1.2+ 에서 vibrate() 를 새 패턴 시스템으로 돌린다(true 반환 시 처리 완료).
export function setVibrateInterceptor(fn) { vibrateInterceptor = fn; }

export async function vibrate(props = null) {
  if (vibrateInterceptor && window.ReactNativeWebView && getDevicePlatform() !== 'web') {
    try { if (vibrateInterceptor(props)) return; } catch (e) { /* 기존 경로로 */ }
  }
  if (getDevicePlatform() === 'web') {
    // 웹 환경에서는 navigator.vibrate API 사용
    if ('vibrate' in navigator) {
      if (props && props.cancel) {
        // 진동 취소
        navigator.vibrate(0);
      } else if (props && props.duration) {
        // 지정된 시간 진동
        navigator.vibrate(props.duration);
      } else {
        // 기본 진동 (400ms)
        navigator.vibrate(400);
      }
    }
  } else {
    // 앱 환경에서는 ReactNativeWebView를 통해 네이티브에 요청
    if (window.ReactNativeWebView) {
      // props가 없거나 빈 객체면 기본 진동
      const hasProps = props && (props.duration || props.cancel || props.type);

      if (hasProps) {
        // duration, cancel 또는 type이 있는 경우: props 포함
        await window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'vibrate',
          props: props
        }));
      } else {
        // 기본 진동: props 없이 type만 전송
        await window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'vibrate'
        }));
      }
    }
  }
}

