# heyvoca_app

React Native 0.80 앱. 화면은 웹 문법(JSX·Tailwind 클래스)으로 쓰고, `src/dom` 층이 네이티브로 그린다.

| 위치 | 내용 |
|---|---|
| `src/v2/` | 화면(`pages`), 공용 부품, API(`api`), 소리·진동(`lib/feel`), 시트·모달(`overlay`) |
| `src/dom/` | 웹 태그·애니메이션·라우터를 네이티브로 바꾸는 층 |
| `src/webutils/` | 통신·저장소·플랫폼 도우미 |
| `src/handlers/`, `src/oauth/` | 결제·사진·음성, 구글·애플 로그인 |
| `src/app/` | 시작 화면(`Root.jsx`)과 OTA 확인(`ota.js`) |

- `babel-dom.js` 가 `framer-motion`·`react-router-dom`·`@phosphor-icons/react` 를 `src/dom` 파일로 바꿔 넣는다. `src/dom/motion.js`·`icons.js` 는 직접 불러오는 곳이 없어 보여도 쓰인다.
- 처음부터 웹에 없던 문법은 `src/dom` 이 모른다. 새 CSS·태그를 쓰면 iOS·Android 둘 다 확인한다.
- 위젯은 `src/v2/lib/widgetPlan.js` 가 열흘 치 내용을 계산해 보내고, `ios/HeyWidget/HeyWidget.swift` 와 Android `HeyWidgetArt.kt` 가 같은 모양으로 그린다. 디자인은 두 곳을 함께 고친다. 권유·추가 안내는 `pages/home/WidgetPrompt.jsx`.
- 위젯 시즌 디자인은 심사 없이 바꾼다: `scripts/widget-theme.sh`(그림·색·배치·기간, 1.2.1 빌드 42 부터). iOS 는 위젯 면적의 약 1.44배보다 큰 그림이 있으면 위젯을 통째로 그리지 않는다. 시뮬레이터에서는 드러나지 않는다.
- 아이콘은 정해진 그림과 Phosphor 만. 이모지 금지. 마스코트는 탐험 모자를 쓴 평면 그림 "헤이".

## 실행

```bash
npm run android:dev      # .env.dev. local·prod 도 같은 이름
npm run ios:dev          # 처음이거나 네이티브 패키지를 더했으면 cd ios && pod install
npx jest
```

git 에 없는 파일: `.env*`, `android/app/google-services.json`, `keystore.properties`, `release-key.keystore`, `ios/GoogleService-Info.plist`.

## 내보내기

- **JS·그림만 바뀌면 OTA**: `scripts/ota.sh dev`, 확인 뒤 `scripts/ota.sh prod`. 되돌리기는 `scripts/ota.sh prod use <묶음 id>`. 버전이 같은 앱만 받는다. 네이티브 코드가 바뀌었는데 OTA 로 보내면 안 된다.
- **네이티브가 바뀌면 스토어 새 버전**: `/release` 스킬. Android 묶음은 `bundle/playRelease/` 에 나온다. Play 릴리스 이름은 `1.2.1` 처럼 버전만 쓴다(괄호를 붙이면 업데이트 안내가 뜨지 않는다).
- `Info.plist` 의 `ITSAppUsesNonExemptEncryption=false` 를 빼면 심사가 시작되지 않는다.
- 화면 하나를 고칠 때도 import 누락을 확인한다. 빌드가 통과해도 실행 때 빈 화면이 될 수 있다.

GA 이벤트를 바꾸면 `heyvoca_admin/frontend/src/features/gaGuide/gaCatalog.js` 도 고친다.
`docs/brand/` 는 로고·아이콘·SNS 이미지 원본, `docs/store/` 는 스토어 문구와 캡처 원본이다(공개 저장소라 git 에는 올리지 않는다).
