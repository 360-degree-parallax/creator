#!/usr/bin/env node
// PreToolUse(Edit|Write) — 파생 파일 직접 수정 · 키 값 · .env 쓰기를 막는다 (§241).
const path = require('path');
let raw = '';
process.stdin.on('data', d => raw += d).on('end', () => {
  let j; try { j = JSON.parse(raw); } catch { return; }
  const ti = j.tool_input || {};
  const root = process.env.CLAUDE_PROJECT_DIR || j.cwd || process.cwd();
  const rel = path.relative(root, path.resolve(root, ti.file_path || '')).split(path.sep).join('/');
  const deny = r => { process.stdout.write(JSON.stringify({ hookSpecificOutput: {
    hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: r } })); };
  const DERIVED = {
    'rough/app.js': 'rough/src/*.js를 고친 뒤 python3 tools/build_app.py',
    'rough/patterns.json': 'rough/db/db.json → python3 tools/build_patterns.py',
    'rough/nai-stats.js': 'rough/db/db.json → python3 tools/build_nai_stats.py',
    'rough/cuts/index.min.json': 'python3 tools/build_index_min.py',
    'rough/learned-actions.json': 'python3 tools/merge_learned.py 파일.json',
  };
  if (DERIVED[rel]) return deny(`${rel}은 파생 파일이라 직접 고치지 않음. 원본: ${DERIVED[rel]} (AGENTS.md 「원본과 파생」)`);
  if (/(^|\/)\.env(\.|$)/.test(rel) || /(^|\/)\.dev\.vars$/.test(rel)) return deny(`${rel}: 비밀값 파일은 저장소에 쓰지 않음. 키는 Cloudflare 비밀값에만 (§153)`);
  const body = [ti.content, ti.new_string].filter(Boolean).join('\n');
  const KEY = [/sk-ant-[A-Za-z0-9_-]{20,}/, /\bpst-[A-Za-z0-9_-]{40,}/, /\bsk-(proj-)?[A-Za-z0-9]{32,}/];
  if (KEY.some(re => re.test(body))) return deny('API 키로 보이는 값이 들어 있음. 키는 코드·문서·커밋 어디에도 넣지 않음 (§153)');
});
