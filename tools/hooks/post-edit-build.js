#!/usr/bin/env node
// PostToolUse(Edit|Write) — rough/src/*.js를 고치면 app.js를 바로 다시 만든다 (§241).
const path = require('path'), { spawnSync } = require('child_process');
let raw = '';
process.stdin.on('data', d => raw += d).on('end', () => {
  let j; try { j = JSON.parse(raw); } catch { return; }
  const root = process.env.CLAUDE_PROJECT_DIR || j.cwd || process.cwd();
  const f = (j.tool_input || {}).file_path || '';
  const rel = path.relative(root, path.resolve(root, f)).split(path.sep).join('/');
  if (!/^rough\/src\/[^/]+\.js$/.test(rel)) return;
  const r = spawnSync('python3', ['tools/build_app.py'], { cwd: root, encoding: 'utf8' });
  if (r.status !== 0) {
    const tail = ((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(-15).join('\n');
    process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse',
      additionalContext: `rough/app.js 빌드 실패(python3 tools/build_app.py):\n${tail}` } }));
  }
});
