#!/usr/bin/env bash
# 사이트 파일 모으기(§209·§210) — GitHub Pages(.github/workflows/pages.yml)가 이 폴더를 올림
# 손으로: bash tools/build_site.sh [나갈 폴더]
# 비공개 서브모듈(cuts/)·도구 전용 파일은 넣지 않음
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${1:-$ROOT/_site}"
rm -rf "$OUT"; mkdir -p "$OUT"
OUT="$(cd "$OUT" && pwd)"
cd "$ROOT"
cp -r rough docs README.md "$OUT/"
# 도구(학습·검수 스크립트)만 쓰고 브라우저는 읽지 않는 파일은 빼서 용량을 줄임
rm -f "$OUT/rough/db/cut-meta.json" "$OUT/rough/db/cut-lines.json" "$OUT/rough/db/verified.json"
rm -rf "$OUT/rough/src"
find "$OUT" \( -name '*.py' -o -name '__pycache__' -o -name 'test_*.js' -o -name '.DS_Store' \) -prune -exec rm -rf {} +
# 효과음 그림 2,460장을 묶음 파일로(무료 요금제 파일 20,000개 한도, §209)
python3 tools/pack_sfx.py "$OUT/rough/sfx"
printf '<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=rough/"><a href="rough/">러프 툴 열기</a>' > "$OUT/index.html"
# 받는 용량 줄이기(§235): js·css를 esbuild로 줄임(변환만 · 묶지 않음 → 파일끼리 함께 쓰는 전역 이름은 그대로). esbuild를 못 받으면 원본 그대로 올림
ESB="${ESBUILD:-npx --yes esbuild@0.24.0}"
if $ESB --version >/dev/null 2>&1; then
  n=0; for f in "$OUT"/rough/*.js "$OUT"/rough/app.css; do [ -f "$f" ] || continue
    [ "$(basename "$f")" = pass.js ] && continue  # 사이트 비번 설정(PROXY)은 원본 그대로 — planning site/pass.js와 같은 파일
    if $ESB "$f" --minify --charset=utf8 --log-level=error > "$f.min" 2>/dev/null; then mv "$f.min" "$f"; n=$((n+1)); else rm -f "$f.min"; echo "줄이기 건너뜀: $f"; fi; done
  echo "js·css $n개를 줄였어요"
else echo "esbuild 없음 — js·css를 줄이지 않고 올림"; fi
# 브라우저가 예전 파일을 쥐고 있지 않게: js·css 주소 끝에 커밋 번호(?v=…)를 붙임(§206)
V="${WORKERS_CI_COMMIT_SHA:-$(git rev-parse HEAD 2>/dev/null || date +%s)}"; V="${V:0:8}"
sed -E -i "s#(src|href)=\"([A-Za-z0-9_./-]+\.(js|css))(\?v=[^\"]*)?\"#\1=\"\2?v=$V\"#g" "$OUT/rough/index.html"
echo "사이트 파일: $OUT ($(find "$OUT" -type f | wc -l)개, v=$V)"
