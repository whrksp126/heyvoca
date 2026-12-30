#!/bin/bash
# 화면 코드 즉시 업데이트(OTA) 배포 — 심사 없이 JS·그림만 바꾼다. 네이티브 코드를 고쳤으면 스토어 새 버전이 필요하다.
#   scripts/ota.sh dev [all|android|ios] ["메모"]      만들어서 올리기
#   scripts/ota.sh dev list                             올린 묶음 보기
#   scripts/ota.sh dev use <묶음 id|builtin> [android|ios]  되돌리기
# 받은 기기는 다음에 앱을 켤 때 새 화면으로 바뀐다. 로컬 도커의 백엔드 컨테이너가 떠 있어야 한다.
set -euo pipefail
cd "$(dirname "$0")/.."
CH=${1:-}; [[ $CH == dev || $CH == prod ]] || { echo "채널: dev 또는 prod"; exit 1; }
WHAT=${2:-all}
BOX=${OTA_CONTAINER:-heyvoca_back_local}
VER=$(sed -nE 's/^ *versionName "([^"]+)".*/\1/p' android/app/build.gradle | head -1)
BUILD_A=$(sed -nE 's/^ *versionCode ([0-9]+).*/\1/p' android/app/build.gradle | head -1)
BUILD_I=$(sed -nE 's/.*CURRENT_PROJECT_VERSION = ([0-9]+);.*/\1/p' ios/heyvoca.xcodeproj/project.pbxproj | sort -n | tail -1)
up() { docker exec -i "$BOX" python3 -c "$(cat scripts/ota_upload.py)" "$@"; }

if [[ $WHAT == list || $WHAT == use ]]; then
  for p in ${4:-android ios}; do echo "[$p $VER]"; up "$CH" "$p" "$VER" "$WHAT" "${3:-}" </dev/null; done; exit 0
fi
if [[ $CH == prod ]]; then read -r -p "운영 사용자에게 바로 나갑니다. 계속하려면 prod 라고 입력: " a; [[ $a == prod ]] || exit 1; fi
NOTE=${3:-$(git log -1 --format=%s)}
ID=$(date +%Y%m%d-%H%M%S)
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
HERMESC=node_modules/react-native/sdks/hermesc/osx-bin/hermesc
one() {
  local p=$1 name=index.android.bundle b=$BUILD_A
  [[ $p == ios ]] && { name=main.jsbundle; b=$BUILD_I; }
  mkdir -p "$T/$p/out" "$T/$p/tar"
  env -u HV_MOCK npx react-native bundle --platform "$p" --dev false --minify false --entry-file index.js \
    --bundle-output "$T/$p/js" --assets-dest "$T/$p/out" --reset-cache >"$T/$p/log" 2>&1 || { tail -30 "$T/$p/log"; return 1; }
  # 더미 데이터(HV_MOCK)로 만든 묶음은 절대 올리지 않는다
  if grep -qE 'VITE_V2_MOCK: *"[^"]' "$T/$p/js"; then echo "중단: $p 묶음에 더미 설정이 들어 있습니다"; return 1; fi
  "$HERMESC" -emit-binary -O -w -out "$T/$p/out/$name" "$T/$p/js" 2>/dev/null
  python3 - "$T/$p" "$ID" "$b" "$NOTE" <<'P'
import hashlib, json, os, shutil, sys
d, i, build, note = sys.argv[1:]
fs = []
for r, _, ns in os.walk(d + '/out'):
    for n in ns:
        p = os.path.join(r, n); b = open(p, 'rb').read(); h = hashlib.sha256(b).hexdigest()
        fs.append({'path': os.path.relpath(p, d + '/out'), 'sha256': h, 'size': len(b)}); shutil.copy(p, f'{d}/tar/{h}')
json.dump({'id': i, 'build': int(build), 'note': note, 'files': sorted(fs, key=lambda f: f['path'])}, open(d + '/tar/manifest.json', 'w'), ensure_ascii=False)
P
  COPYFILE_DISABLE=1 tar -C "$T/$p/tar" --no-xattrs -cf "$T/$p/all.tar" $(ls "$T/$p/tar")
  up "$CH" "$p" "$VER" put < "$T/$p/all.tar"
}
if [[ $WHAT == all ]]; then one android; one ios; else one "$WHAT"; fi
