# 웹뷰 → 네이티브 전환 기록 (rn/native-v2)

## 구조 결정
- **웹 v2 소스를 그대로 가져와(`src/v2`, 경로 동일) 네이티브 뷰로 그리는 층(`src/dom`)을 만들었다.** 웹뷰 아님 — View/Text/Image/svg/reanimated 로 그린다.
  배치·색·시간 값을 손으로 다시 적지 않으므로 웹과 어긋날 일이 적고, 웹 쪽이 바뀌면 파일을 비교해 옮기면 된다.
- `babel-dom.js`: src/v2·src/webutils 만 대상. 소문자 태그 → src/dom, framer-motion·router·portal·icons → src/dom, window/document/localStorage/타이머 → src/dom/web.js
- `u(n)` = 'Nu' 토큰, 그릴 때 min(폭/390, 높이/780) 을 곱한다(웹 --u 와 같은 식).
- 옛 구조(legacy root)는 타이머 안 setState 를 묶지 않는다 → web.js 의 setTimeout/setInterval·이벤트·주소 갱신이 묶어 준다.
- 라이브러리: reanimated 3.19.5(old arch), react-native-svg, AsyncStorage(접두사 ls:), 메모리 라우터(react-navigation 은 화면이 / · /login · /v2 셋이고 시트가 자체 스택이라 쓰지 않음)
- 인증: access token 은 AsyncStorage(cookie_userAccessToken, 예전 앱과 같은 키 → 업데이트해도 로그인 유지), refresh 는 HttpOnly 쿠키(OS 쿠키 저장소). **백엔드 수정 없음.**
- 흑백 그림: scripts/gray-assets.sh → src/dom/gray.js · 그림자: Android HeyShadow · 소리: HeyAudio 직접 호출(raw 자원)
- 상태 복원: HeyLaunch.restored(Android savedInstanceState / iOS stateRestorationActivity+부팅 시각) + src/v2/lib/restore.js
- 더미 모드: `HV_MOCK=1` 로 번들(+ --reset-cache). 개발: Metro 8082(`-PreactNativeDevServerPort=8082`)

## 화면·시트·연출 목록 (src/v2)
- components/Button.jsx
- components/Card.jsx
- components/HvArt.jsx
- components/HvEffect.jsx
- components/IconButton.jsx
- components/Modal.jsx
- components/Pill.jsx
- components/ProgressBar.jsx
- components/StampBadge.jsx
- components/Toggle.jsx
- overlay/OverlayHost.jsx
- overlay/OverlayProvider.jsx
- pages/books/BookWordsPage.jsx
- pages/common/IdleSaver.jsx
- pages/common/notice.jsx
- pages/common/Sheet.jsx
- pages/common/ShieldFx.jsx
- pages/common/SpriteActor.jsx
- pages/common/TopBar.jsx
- pages/common/Walk.jsx
- pages/dict/DictPage.jsx
- pages/dict/OcrPage.jsx
- pages/dict/SpeechSheet.jsx
- pages/Home.jsx
- pages/home/Backdrop.jsx
- pages/home/HomeParts.jsx
- pages/home/HomeScreen.jsx
- pages/home/NotifPrompt.jsx
- pages/learn/fx.jsx
- pages/learn/LearnScreen.jsx
- pages/learn/Questions.jsx
- pages/learn/Result.jsx
- pages/learn/Slides.jsx
- pages/Login.jsx
- pages/LoginView.jsx
- pages/profile/AchievementSheet.jsx
- pages/profile/AvatarFrame.jsx
- pages/profile/AvatarSheet.jsx
- pages/profile/ProfilePage.jsx
- pages/settings/SettingSheets.jsx
- pages/settings/SettingsPage.jsx
- pages/shop/BuySheet.jsx
- pages/shop/GemSheet.jsx
- pages/shop/ShopPage.jsx
- pages/Splash.jsx
- pages/Start.jsx
- pages/stats/StatsPage.jsx
- pages/streak/FarmScene.jsx
- pages/streak/StreakSheet.jsx

소리: 34개(효과음·음성·배경음) — lib/feel/samples.js, 진동 패턴 src/webutils/hapticPatterns.js

## 브릿지 기능 → 새 자리 (src/handlers/nativeMessages.ts, 메시지 이름 유지)
| 기능 | 처리 |
|---|---|
| requestFcmToken · requestNotificationPermission · checkNotificationPermission | fcmHandler |
| launchGoogleAuth/Logout/SheetAuth · launchAppleAuth | oauth |
| iapPurchase | iapHandler(토큰 갱신은 refreshAccessToken 직접) |
| openImagePicker · ocrPermissionAck · openAppSettings | OCR |
| startSpeech · stopSpeech | HeySpeech |
| haptic_* · vibrate | hapticPatternPlayer |
| widgetUpdate · setStatusBarStyle · setNativeTheme · openUrl · closeApp · setCookie · setAnalyticsUserId · getKeyboardStatus · openKeyboardSettings | 그대로 |
| audio_* | 삭제 — src/v2/lib/feel/nativeAudio.js 가 직접 |
| showToast · webSplashReady · listen_* · launchChatStudy | 삭제(웹 전용·v2 에서 안 씀) |

## 단계
- [x] 0 준비 · [x] 1 공용 기반
- [x] 2 일반 화면 · [x] 3 학습 · [x] 4 네이티브 연동 · [x] 5 OTA · [x] 6 QA 넘기기(1.2.0/35 — 사용자 QA 대기)

## 웹과 다른 점(최종 보고용)
- 사진 찾기 표시: 곱하기 섞기(mix-blend) 대신 옅은 반투명
- 예전 앱에서 고른 소리·진동 설정은 웹뷰 저장소에 있어 옮겨 오지 못함(기본값으로 시작)

## OTA (5단계) 결정
- 비교: hot-updater 1.2(전용 서버 규약·카탈로그가 필요해 노드 서버를 새로 띄워야 함) · CodePush 공개 서버(서비스 종료 뒤 관리가 약하고 Azure 저장소 기준) · expo-updates(Expo 모듈 전체를 들여와야 함).
- 선택: **직접 만든 HeyOta**(Android HeyOta.kt · iOS HeyOta.swift 각 200줄 안쪽). 새 서버·새 키가 필요 없고, 바뀐 파일만 받는다.
- 서버: heyvoca_back `/ota/check`, `/ota/file/<sha256>`(기존 읽기 키로 임시 주소). 저장: 버킷 heyvoca `ota/`.
- 규칙: 받은 묶음은 켤 때 바로 적용(빌드 36부터, 35는 다음 실행). 두 번 켜고도 5초를 못 버티면 직전 묶음/내장으로 자동 복귀. 앱 버전이 같고 빌드 번호가 묶음 이하일 때만 적용(새로 깐 앱이 옛 화면으로 돌아가지 않게).
- 배포: `scripts/ota.sh dev` / 보기 `list` / 되돌리기 `use <id|builtin>`. 네이티브 코드를 고쳤으면 versionName 을 올려 스토어로.
- 서명 키는 쓰지 않는다(HTTPS + 파일 해시 확인). 필요하면 나중에 키를 만들어 더한다.

## QA 1차 반영 (2026-12-23, 사용자 요청 16건)
- 키보드: `src/dom/keyarea.js`(판 하나가 모든 손가락을 받음) — 눌린 채 남음·연속 지우기 해결
- 시트 퇴장: `overlay/OverlayHost.jsx` exit(등장의 역동작), 로고 화면 절반, 학습 되살리기는 OS 가 정리했을 때만(이어 하기 시트 제거)
- 상점: 학습 화면 위에 얹음(`lib/afterBook.js`), 단어장 획득 연출 `shop/BookGetFx.jsx`, 결제 시트 기다림·취소·실패 그림
- 사전: 화면 기록(trail) 한 장씩 뒤로, 사진 목록 위에 단어 화면을 얹음, 연관 검색은 띄어쓰기·하이픈 무시
- 꾸미기: 선글라스를 코스튬으로, 얼굴마다 눈 높이(`avatars.js` HEAD.eye)
- 고객지원 `pages/support`(서버 `/v2/support`, 어드민 '고객 문의'), 별점·리뷰 `support/review.js`
- 남음: prod 배포 때 팀원용 마스킹 SQL 에 support_inquiry 추가

## QA 2차 (2026-12-23, 빌드 36)
- 근본 원인: `src/dom/box.js` 가 자식 이름(key)을 '남은 순서'로 붙여, 조건부 요소가 나타나면 뒤 형제가 새로 만들어져 등장 연출이 반복됐다(물뿌리개·결과 캐릭터). → '적힌 자리' 기준. 버튼은 꺼져도 Pressable 유지(도장 반복).
- 움직임은 기기의 '동작 줄이기'를 따르지 않는다(Root 의 ReducedMotionConfig) — iOS 에서 보석·빛이 순간이동하던 원인으로 추정(기기 확인 전).
- 외곽선 글자 그림자는 묶음 전체를 한 번만 옅게(dom/text.js). RN Text 의 textShadowColor 만 지우면 Android 기본 그림자가 남으니 offset·radius 도 지울 것.
- OTA: 켤 때 확인(4초)→받기(25초)→바로 다시 열기. Android 는 앱 통째 재시작(화면만 새로 만들면 vision-camera 가 죽음), iOS 는 RCTTriggerReload.
- iOS 말로 찾기: HeySpeech.swift 신설(빌드 36부터). 오타 기회: Questions.jsx slipOf(문제당 1회).
- 문제 화면은 스크롤 없음(FitBox·RoomCtx), 홈 선물은 weekfarm 의 gift.state==='ready'.

## QA 3차 (2026-12-23, OTA)
- `src/dom/anim.js` useMotion: 처음에 없던 키(x·y 등)가 나중에 생기면 무시되던 버그 수정 — 보석이 안 날던 원인.
- 날아가는 연출 공용: `pages/common/RewardFly.jsx`(학습 결과·선물). FlyOrb 는 출발 자리에 놓고 거리만 움직임. 자리 재기(measure.js)는 0 크기면 다른 방법으로 다시 재고, 안 되면 정해 둔 자리. iOS 원인은 미확정(기기 확인 필요).
- 로그인: 토큰 갱신이 통신 오류·429·5xx 로 실패하면 로그인 화면으로 보내지 않음(client.js lost()). 401/403 만 로그아웃.
- OTA: 적용은 켤 때 로딩 화면에서만. 돌아왔을 때는 받아 두기만.

## QA 4차 (2026-12-23)
- 정답 빛: iOS 그림자 층이 채움색이 없으면 흰색으로 칠하던 것이 흰 배경의 원인(`dom/shadow.js`). 빛은 `hv/streak/orb.png` 한 장으로 통일.
- 연속 학습: 시작한 날부터 7일 묶음(서버 `weekfarm.py cycle_start`), 3·5·7일째 선물, 7일이면 수확(`harvest_total`). 하루 인정 기준은 연속 일수와 같은 정답 5단어 또는 보호권. 앞 묶음의 못 연 선물은 `late_gift`.
- 결과의 물 주기와 연속 학습 화면은 `FarmScene` 하나를 같이 쓴다(`before` 를 주면 물 주기 연출). 문구·숫자도 `StreakCount` 공용.
- 업데이트: 확인·받기가 끝날 때까지 로딩 화면에 머문다. 끊기면 이어 받으며 재시도. 파일이 깨진 경우만 3번 뒤 진입. 더미 빌드는 업데이트하지 않는다.
