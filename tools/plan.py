"""docs/rough-plan.md(변경 기록)를 섹션 단위로 읽는 도구. 에이전트가 큰 파일을 통째로 읽지 않게 한다.

    python3 tools/plan.py                 # 목차: 번호 · 제목 · 줄 수
    python3 tools/plan.py 147 150         # 섹션 본문
    python3 tools/plan.py --find 소품     # 제목·본문에 낱말이 든 섹션 (본문 일치 줄 수 순)
    python3 tools/plan.py --check-index   # docs/index.md의 §번호가 모두 있는 섹션인지, 최신 섹션이 index에 있는지
"""
import os, re, signal, sys

signal.signal(signal.SIGPIPE, signal.SIG_DFL)  # head 등으로 잘라 읽어도 오류 없이

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PLAN = os.path.join(ROOT, 'docs/rough-plan.md')
INDEX = os.path.join(ROOT, 'docs/index.md')
HEAD = re.compile(r'^#{2,3} (\d+)\. (.*)$')


def sections(path=PLAN):
    """섹션 번호는 1부터 차례로 늘어난다. '### 1.'처럼 섹션 안의 작은 번호 제목(예: §149 안)은 본문으로 둔다."""
    out, cur = [], None
    for line in open(path, encoding='utf-8').read().split('\n'):
        m = HEAD.match(line)
        if m and int(m.group(1)) == (out[-1]['n'] + 1 if out else 1):
            cur = {'n': int(m.group(1)), 'title': m.group(2).strip(), 'lines': [line]}
            out.append(cur)
        elif cur:
            cur['lines'].append(line)
    return out


def refs(text):
    """'§12', '§144·§147', '§30~§35' 같은 표기에서 섹션 번호를 모두 꺼낸다."""
    nums = set()
    for a, b in re.findall(r'§(\d+)(?:\s*~\s*§?(\d+))?', text):
        a = int(a)
        nums.update(range(a, int(b) + 1) if b else [a])
    return nums


def check_index(secs, index_path=INDEX):
    have = {s['n'] for s in secs}
    text = open(index_path, encoding='utf-8').read()
    used = refs(text)
    errors = [f'docs/index.md: §{n}는 rough-plan.md에 없음' for n in sorted(used - have)]
    last = max(have)
    if last not in used:
        errors.append(f'docs/index.md: 최신 섹션 §{last}가 index에 없음 (영역 줄이나 「최근 결정」에 추가)')
    return errors


def main(argv):
    secs = sections()
    if not argv:
        for s in secs:
            print(f"{s['n']:>4}  {s['title']}  ({len(s['lines'])}줄)")
        return 0
    if argv[0] == '--check-index':
        errors = check_index(secs)
        for e in errors:
            print(e)
        if not errors:
            print(f'index 검사 통과 (섹션 {len(secs)}개)')
        return 1 if errors else 0
    if argv[0] == '--find':
        word = ' '.join(argv[1:])
        hits = []
        for s in secs:
            n = sum(word in l for l in s['lines'][1:])
            if n or word in s['title']:
                hits.append((word in s['title'], n, s))
        for in_title, n, s in sorted(hits, key=lambda h: (-h[0], -h[1])):
            print(f"{s['n']:>4}  {s['title']}  (본문 {n}줄{' · 제목' if in_title else ''})")
        return 0
    want = {int(a) for a in argv if a.isdigit()}
    by = {s['n']: s for s in secs}
    for n in sorted(want):
        if n not in by:
            print(f'§{n} 없음', file=sys.stderr)
            continue
        print('\n'.join(by[n]['lines']).rstrip() + '\n')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
