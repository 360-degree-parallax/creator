// 실제 CORS 시험: node worker/e2e-cors.mjs
// worker/e2e.mjs는 Playwright가 요청을 가로채서 브라우저의 사전 요청(OPTIONS)을 건너뜀 → 허용 헤더 누락을 못 잡음.
// 여기서는 worker.js를 다른 포트(다른 출처)의 진짜 HTTP 서버로 띄워, 브라우저가 CORS 검사를 그대로 하게 함.
// 바깥 Anthropic·NovelAI만 가짜. Claude SDK 스트리밍(messages.stream)과 모델 확인, NovelAI 생성을 확인.
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import worker from './worker.js';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = { SITE_PASSWORD: 'cors test pass', TOKEN_SECRET: 'c'.repeat(48), ANTHROPIC_API_KEY: 'sk-ant-REAL', NOVELAI_TOKEN: 'pst-REAL' };
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
const sse = (e, d) => `event: ${e}\ndata: ${JSON.stringify(d)}\n\n`;
const upstream = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init = {}) => {
  const u = String(url);
  if (!/anthropic\.com|novelai\.net/.test(u)) return realFetch(url, init);
  upstream.push(u);
  if (u.includes('novelai')) return new Response(PNG, { headers: { 'content-type': 'image/png' } });
  if (u.endsWith('/v1/messages')) {
    const text = JSON.stringify({ ok: true });
    return new Response(sse('message_start', { type: 'message_start', message: { id: 'm', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content: [], stop_reason: null, usage: { input_tokens: 1, output_tokens: 0 } } })
      + sse('content_block_start', { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } })
      + sse('content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } })
      + sse('content_block_stop', { type: 'content_block_stop', index: 0 })
      + sse('message_delta', { type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 3 } }) + sse('message_stop', { type: 'message_stop' }),
      { headers: { 'content-type': 'text/event-stream' } });
  }
  return new Response('{"id":"claude-opus-5-5","type":"model"}', { headers: { 'content-type': 'application/json' } });
};
const listen = h => new Promise(ok => { const s = http.createServer(h).listen(0, '127.0.0.1', () => ok(s)); });
// 중계 서버(다른 출처)
const api = await listen(async (q, r) => {
  const body = await new Promise(ok => { const c = []; q.on('data', d => c.push(d)); q.on('end', () => ok(Buffer.concat(c))); });
  const res = await worker.fetch(new Request(`http://127.0.0.1${q.url}`, { method: q.method, headers: q.headers, body: ['GET', 'HEAD', 'OPTIONS'].includes(q.method) ? undefined : body }), env);
  r.writeHead(res.status, Object.fromEntries(res.headers)); r.end(Buffer.from(await res.arrayBuffer()));
});
const PROXY = `http://127.0.0.1:${api.address().port}`;
// 사이트(정적 파일). pass.js의 PROXY와 index.html의 CSP 주소만 시험 서버로 바꿔 냄
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const site = await listen((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f, (e, b) => {
    if (e) { r.writeHead(404); return r.end(); }
    if (f.endsWith(path.join('rough', 'pass.js'))) b = String(b).replace(/const PROXY = '[^']*'/, `const PROXY = '${PROXY}'`);
    if (f.endsWith(path.join('rough', 'index.html'))) b = String(b).replace(/https:\/\/parallax-api\.[\w.-]+\.workers\.dev/g, PROXY);
    r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(b);
  });
});
const base = `http://127.0.0.1:${site.address().port}`;
env.ALLOWED_ORIGINS = base;
const assert = (c, m) => { if (!c) throw new Error(m); };
const b = await chromium.launch(); const p = await b.newPage(); const errs = [];
p.on('pageerror', e => errs.push(e.message));
p.on('console', m => { if (m.type() === 'error' && /CORS|blocked/i.test(m.text())) errs.push(m.text()); });
let n = 0; const ok = m => { n++; console.log('✓', m); };
try {
  await p.goto(base + '/rough/index.html'); await p.waitForSelector('.passdlg[open]', { timeout: 8000 });
  await p.fill('.passdlg input', env.SITE_PASSWORD); await p.click('.passdlg .go'); await p.waitForSelector('.passdlg', { state: 'detached' });
  ok('비번 로그인(다른 출처 중계 서버)');
  assert(await p.evaluate(async () => { const m = await import('./claude.js'); return m.check(AIKEY); }), 'models.retrieve'); ok('Claude 모델 확인(SDK) — CORS 통과');
  const out = await p.evaluate(async () => { const m = await import('./claude.js'); const r = await m.requestComposition(AIKEY, 'sys', { type: 'object', properties: { ok: { type: 'boolean' } }, required: ['ok'], additionalProperties: false }, { a: 1 }); return r.out; });
  assert(out && out.ok === true, 'stream 결과: ' + JSON.stringify(out)); ok('Claude 스트리밍(messages.stream) — CORS 통과');
  const sz = await p.evaluate(async () => (await RoughNaiApi.generate(NAIKEY, { prompt: 'x' })).size); assert(sz === PNG.length, 'NovelAI'); ok('NovelAI 생성 — CORS 통과');
  assert(upstream.some(u => u.endsWith('/v1/messages')), 'Anthropic에 전달됨');
  assert(!errs.length, '오류: ' + errs.join(' | ')); ok('CORS·페이지 오류 없음');
  console.log(`실제 CORS 시험 ${n}개 통과`);
} finally { await b.close(); api.close(); site.close(); }
