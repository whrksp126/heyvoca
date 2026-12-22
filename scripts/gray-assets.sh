#!/bin/bash
# 흑백판 그림 만들기 — 웹의 filter: grayscale(1) 자리(네이티브에는 필터가 없다). dwebp·ffmpeg·cwebp 필요
cd "$(dirname "$0")/.." || exit 1
B=src/v2/assets/hv; T=$(mktemp -d); mkdir -p $B/gray
{ echo "// 흑백 그림 — 웹 filter: grayscale(1). scripts/gray-assets.sh 가 만든다(직접 고치지 말 것)."; echo "export const GRAY = {"; } > src/dom/gray.js
for f in home/fireball home/checklist home/book learn/ic_unknown learn/ic_hint streak/flame_check streak/gift_purple streak/gift_pink streak/gift_today $(cd $B && ls profile/badge_*.webp settings/tile_*.webp learn/ic_sentence_study.webp 2>/dev/null | sed 's/\.webp$//'); do
  [ -f $B/$f.webp ] || { echo "없음: $f"; continue; }
  o=$(echo $f | tr / _)
  dwebp -quiet $B/$f.webp -o $T/a.png && ffmpeg -loglevel error -y -i $T/a.png -vf "format=rgba,colorchannelmixer=.2126:.7152:.0722:0:.2126:.7152:.0722:0:.2126:.7152:.0722:0" $T/b.png && cwebp -quiet -q 82 $T/b.png -o $B/gray/$o.webp
  echo "  [require('../v2/assets/hv/$f.webp')]: require('../v2/assets/hv/gray/$o.webp')," >> src/dom/gray.js
done
echo "}" >> src/dom/gray.js; rm -r "$T"
