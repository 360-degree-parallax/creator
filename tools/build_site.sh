#!/usr/bin/env bash
# 사이트 파일 모으기(§209) — Cloudflare Worker(parallax-api)가 이 폴더를 정적 파일로 내줌
# wrangler deploy 때 wrangler.toml(저장소 맨 위) [build]가 자동으로 부름. 손으로: bash tools/build_site.sh [나갈 폴더]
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
# 브라우저가 예전 파일을 쥐고 있지 않게: js·css 주소 끝에 커밋 번호(?v=…)를 붙임(§206)
V="${WORKERS_CI_COMMIT_SHA:-$(git rev-parse HEAD 2>/dev/null || date +%s)}"; V="${V:0:8}"
sed -E -i "s#(src|href)=\"([A-Za-z0-9_./-]+\.(js|css))(\?v=[^\"]*)?\"#\1=\"\2?v=$V\"#g" "$OUT/rough/index.html"
echo "사이트 파일: $OUT ($(find "$OUT" -type f | wc -l)개, v=$V)"
