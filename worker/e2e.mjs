// 사이트 비번 흐름 시험(브라우저): node worker/e2e.mjs
// 러프 툴을 Chromium으로 열고, pass.js의 PROXY를 가짜 주소로 바꿔 끼운 뒤 그 주소로 가는 요청을 이 저장소의 worker.js가 직접 처리하게 함.
// worker 뒤의 Anthropic·NovelAI는 가짜(키가 제대로 붙는지 확인). 실제 키나 Cloudflare는 쓰지 않음.
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import worker from './worker.js';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// pass.js에 적힌 실제 주소를 그대로 씀(페이지 CSP가 그 주소만 허용). 요청은 Playwright가 가로채 이 worker.js로 처리 → 실제 서버로 나가지 않음
const PROXY = /const PROXY = '([^']+)'/.exec(fs.readFileSync(path.join(ROOT, 'rough/pass.js'), 'utf8'))?.[1] || 'https://parallax-api.test.workers.dev';
const env = { SITE_PASSWORD: 'open sesame 42', TOKEN_SECRET: 's'.repeat(48), ANTHROPIC_API_KEY: 'sk-ant-REAL-KEY', NOVELAI_TOKEN: 'pst-REAL-TOKEN' };
const PNG = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex');
const upstream = [];
globalThis.fetch = async (url, init) => { const h = new Headers(init.headers); upstream.push({ url: String(url), key: h.get('x-api-key'), auth: h.get('authorization') });
  if (String(url).includes('novelai')) return new Response(PNG, { headers: { 'content-type': 'image/png' } });
  return new Response(JSON.stringify({ id: 'claude-opus-5-5', type: 'model', display_name: 'Claude Opus 5.5' }), { headers: { 'content-type': 'application/json', 'request-id': 'req_t' } }); };

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const srv = await new Promise(ok => { const s = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); }).listen(0, () => ok(s)); });
const base = `http://127.0.0.1:${srv.address().port}`;
env.ALLOWED_ORIGINS = base;
const assert = (c, m) => { if (!c) throw new Error(m); };
const b = await chromium.launch(); const p = await b.newPage(); const errs = [];
p.on('pageerror', e => errs.push(e.message));
await p.route('**/rough/pass.js', async r => { const t = fs.readFileSync(path.join(ROOT, 'rough/pass.js'), 'utf8').replace(/const PROXY = '[^']*'/, `const PROXY = '${PROXY}'`); await r.fulfill({ body: t, contentType: 'text/javascript' }); });
await p.route(PROXY + '/**', async r => { const q = r.request();
  const res = await worker.fetch(new Request(q.url(), { method: q.method(), headers: q.headers(), body: ['GET', 'HEAD'].includes(q.method()) ? undefined : q.postDataBuffer() }), env);
  await r.fulfill({ status: res.status, headers: Object.fromEntries(res.headers), body: Buffer.from(await res.arrayBuffer()) }); });
let n = 0; const ok = m => { n++; console.log('✓', m); };
try {
  await p.goto(base + '/rough/index.html'); await p.waitForSelector('.passdlg[open]', { timeout: 8000 }); ok('처음 접속하면 비번 창');
  assert(!(await p.isVisible('.passdlg [data-own]')), '내 API 키 쓰기 없음'); ok('중계 서버 모드: 비번 창에 「내 API 키 쓰기」 없음');
  await p.fill('.passdlg input', 'wrong'); await p.click('.passdlg .go'); await p.waitForFunction(() => /맞지 않아요/.test(document.querySelector('.passdlg .perr').textContent));
  ok('틀린 비번 → 오류 글');
  await p.fill('.passdlg input', env.SITE_PASSWORD); await p.click('.passdlg .go'); await p.waitForSelector('.passdlg', { state: 'detached' });
  assert(await p.evaluate(() => AIKEY === 'pass:site' && NAIKEY === 'pass:site'), 'Claude·NovelAI 모두 중계로'); ok('맞는 비번 → Claude·NovelAI 중계로');
  await p.evaluate(() => showView('layout')); await p.waitForTimeout(600);
  assert(await p.evaluate(() => ![...document.querySelectorAll('[data-keybtn], .pkey, [data-act="naikey"]')].some(e => e.offsetParent !== null)), '키 입력 버튼이 안 보임'); ok('키 입력·NovelAI 연결 버튼 숨김');
  await p.evaluate(() => showView('write'));
  const stored = await p.evaluate(() => JSON.stringify({ ...localStorage }));
  assert(!stored.includes('REAL'), '브라우저 저장소에 키 없음'); assert(!(await p.evaluate(() => document.documentElement.outerHTML)).includes('REAL'), '페이지에 키 없음'); ok('브라우저에 진짜 키가 없음');
  assert(await p.evaluate(async () => { const m = await import('./claude.js'); return m.check(AIKEY); }), 'Claude 확인'); ok('Claude SDK가 중계 서버를 거쳐 응답 받음');
  const sz = await p.evaluate(async () => (await RoughNaiApi.generate(NAIKEY, { prompt: 'test' })).size); assert(sz === PNG.length, 'NovelAI 그림'); ok('NovelAI 생성이 중계 서버를 거쳐 그림 받음');
  assert(upstream.some(u => u.url.startsWith('https://api.anthropic.com/v1/models/') && u.key === env.ANTHROPIC_API_KEY), 'Claude에 키 붙음');
  assert(upstream.some(u => u.url === 'https://image.novelai.net/ai/generate-image' && u.auth === 'Bearer ' + env.NOVELAI_TOKEN), 'NovelAI에 토큰 붙음'); ok('중계 서버가 진짜 키를 붙여 보냄');
  await p.reload(); await p.waitForTimeout(1200);
  assert(!(await p.$('.passdlg[open]')) && await p.evaluate(() => AIKEY === 'pass:site'), '다시 열면 비번 안 물음'); ok('다시 열어도 기억(출입증)');
  await p.evaluate(() => localStorage.setItem('parallax-pass', JSON.stringify({ ...JSON.parse(localStorage.getItem('parallax-pass')), token: 'bad.token' })));
  const msg = await p.evaluate(async () => { const m = await import('./claude.js'); try { await m.check(AIKEY); return 'no error'; } catch (e) { return m.explain(e); } });
  assert(/만료/.test(msg), '만료 안내: ' + msg); assert(await p.evaluate(() => !localStorage.getItem('parallax-pass') && AIKEY === 'pass:site' && needKey()), '출입증 지우고 다음에 쓸 때 비번'); ok('출입증이 틀리면 지우고 다시 비번');
  assert(!errs.length, '페이지 오류: ' + errs.join(' | ')); ok('페이지 오류 없음');
  console.log(`사이트 비번 흐름 ${n}개 통과`);
} finally { await b.close(); srv.close(); }
