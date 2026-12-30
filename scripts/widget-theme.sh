#!/bin/bash
# 위젯·잠금 화면 시즌 디자인을 심사 없이 내보낸다(1.2.1 빌드 42 부터). 지금 내보낼 디자인 폴더를 모두 적는다 — 적지 않은 것은 사라진다.
#   scripts/widget-theme.sh check <폴더...>            검사만
#   scripts/widget-theme.sh dev|prod put <폴더...>     올리기
#   scripts/widget-theme.sh dev|prod list
#   scripts/widget-theme.sh dev|prod use <id|builtin>  되돌리기(builtin = 앱에 든 기본 디자인)
# 폴더 안 내용은 scripts/widget_theme.py 머리말 참고. 기기는 앱을 열거나 몇 시간 안에 스스로 받는다. 시작일 며칠 전에 올려 둔다.
set -euo pipefail
cd "$(dirname "$0")/.."
FORMAT=0.0.1   # HeyWidgetTheme.swift·kt 의 형식 번호와 같아야 한다
CH=${1:-}; ACT=${2:-}
BOX=${OTA_CONTAINER:-heyvoca_back_local}
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
if [[ $CH == check ]]; then shift; python3 scripts/widget_theme.py "$T" "$@"; exit; fi
[[ $CH == dev || $CH == prod ]] || { sed -n '2,7p' "$0"; exit 1; }
up() { docker exec -i "$BOX" python3 -c "$(cat scripts/ota_upload.py)" "$@"; }
if [[ $ACT == put ]]; then shift 2; python3 scripts/widget_theme.py "$T" "$@"; elif [[ $ACT != list && $ACT != use ]]; then sed -n '2,7p' "$0"; exit 1; fi
if [[ $CH == prod && $ACT != list ]]; then read -r -p "운영 사용자의 위젯이 바뀝니다. 계속하려면 prod 라고 입력: " a; [[ $a == prod ]] || exit 1; fi
for p in android ios; do
  echo "[$p]"
  if [[ $ACT == put ]]; then COPYFILE_DISABLE=1 tar -C "$T/$p" --no-xattrs -cf "$T/$p.tar" $(ls "$T/$p"); up "$CH" "$p" "$FORMAT" put < "$T/$p.tar"
  else up "$CH" "$p" "$FORMAT" "$ACT" "${3:-}" </dev/null; fi
done
