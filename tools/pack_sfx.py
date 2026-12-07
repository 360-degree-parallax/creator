#!/usr/bin/env python3
"""효과음 그림 묶기(§209) — 배포본 sfx/png/번호/A~D.png를 묶음 파일로 합쳐 파일 수를 줄임
Cloudflare Worker 무료 요금제는 정적 파일 20,000개까지라서, 2,460개를 묶음 수십 개로 줄임
쓰기: python3 tools/pack_sfx.py 사이트폴더/rough/sfx   (tools/build_site.sh가 부름. 저장소 파일은 건드리지 않음)
결과: sfx/pack/번호.bin + sfx/pack/index.json {"png/001/A.png": [묶음 번호, 시작, 길이]} · sfx/png 폴더는 지움"""
import json, os, shutil, sys

PER = 40  # 묶음 하나에 그림 40장(효과음 10개) — 약 1MB
root = sys.argv[1]
src = os.path.join(root, 'png')
files = sorted(os.path.relpath(os.path.join(d, f), root).replace(os.sep, '/')
               for d, _, fs in os.walk(src) for f in fs if f.endswith('.png'))
out = os.path.join(root, 'pack'); os.makedirs(out, exist_ok=True)
index = {}
for n in range(0, len(files), PER):
    off = 0
    with open(os.path.join(out, f'{n // PER}.bin'), 'wb') as w:
        for rel in files[n:n + PER]:
            b = open(os.path.join(root, rel), 'rb').read(); w.write(b)
            index[rel] = [n // PER, off, len(b)]; off += len(b)
json.dump(index, open(os.path.join(out, 'index.json'), 'w'), separators=(',', ':'))
shutil.rmtree(src)
print(f'효과음 그림 {len(files)}장 → 묶음 {(len(files) + PER - 1) // PER}개')
