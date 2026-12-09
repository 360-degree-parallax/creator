#!/usr/bin/env node
// PreToolUse(Bash) — 잘못된 저장소로 push · main 강제 push를 막는다 (§241).
const { execSync } = require('child_process');
let raw = '';
process.stdin.on('data', d => raw += d).on('end', () => {
  let j; try { j = JSON.parse(raw); } catch { return; }
  const cmd = String((j.tool_input || {}).command || '');
  if (!/\bgit\b[^\n;&|]*\bpush\b/.test(cmd)) return;
  const deny = r => process.stdout.write(JSON.stringify({ hookSpecificOutput: {
    hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: r } }));
  const root = process.env.CLAUDE_PROJECT_DIR || j.cwd || process.cwd();
  const seg = cmd.slice(cmd.search(/\bgit\b[^\n;&|]*\bpush\b/)).split(/&&|\|\||;|\n/)[0];
  const args = seg.trim().split(/\s+/).slice(seg.trim().split(/\s+/).indexOf('push') + 1);
  const remote = args.find(a => !a.startsWith('-')) || 'origin';
  let url = remote;
  try { url = execSync(`git remote get-url ${JSON.stringify(remote)}`, { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch {}
  if (/\/webtoon(\.git)?$/.test(url) || remote === 'webtoon-old')
    return deny(`push 대상 ${remote} = ${url}. 지금 저장소는 creator(https://github.com/360-degree-parallax/creator). 새 컨테이너는 origin이 webtoon으로 돌아가니 git remote set-url origin 으로 고친 뒤 push (§209)`);
  const force = args.some(a => a === '-f' || a === '--force' || /^\+/.test(a));
  if (force && (args.some(a => /(^|:|\+)main$/.test(a)) || args.filter(a => !a.startsWith('-')).length < 2))
    return deny('main에 강제 push 금지. Pages·Worker가 main에서 자동 배포됨. 꼭 필요하면 사용자가 직접');
});
