#!/usr/bin/env node
// 러프 툴 핵심 회귀 테스트(브라우저). 사용: node tests/e2e/run.js [이름 일부]
// 저장소 루트에서 정적 서버를 띄우고 Chromium으로 rough/index.html을 열어 주요 흐름을 확인함. 하나라도 실패하면 종료 코드 1
const {chromium} = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = process.env.E2E_ROOT ? path.resolve(process.env.E2E_ROOT) : path.resolve(__dirname, '..', '..');  // E2E_ROOT=_site: 배포용으로 모은(줄인) 파일로 시험
const TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.csv': 'text/csv; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2'};
function serve() {
  return new Promise(res => {
    const s = http.createServer((q, r) => {
      const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
      if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
      fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } if (f.endsWith(path.join('rough', 'pass.js'))) b = String(b).replace(/const PROXY\s*=\s*(['"])[^'"]*\1/, "const PROXY = ''"); /* 사이트 비번은 끔(worker/e2e.mjs가 따로 시험) */ r.writeHead(200, {'content-type': TYPES[path.extname(f)] || 'application/octet-stream'}); r.end(b); });
    }).listen(0, () => res(s));
  });
}
const assert = (ok, msg) => { if (!ok) throw new Error(msg); };
const T = [];
const test = (name, fn, o = {}) => T.push({name, fn, ...o});

// ---------- 시나리오 ----------
test('처음 열기: 오류 없음 · 단계 6개 · 씬 화면', async ({p, ev}) => {
  assert((await ev(() => [...document.querySelectorAll('.topnav [data-view]')].map(b => b.textContent.replace(/\d/g, '')).join(','))) === '설정집,구성,씬,작화,콘티,편집', '상단 단계');
  assert(await ev(() => VIEW === 'write'), '첫 화면은 씬');
  assert((await ev(() => CUTS.length)) > 0, '컷이 있음');
});
test('작화 단계: 씬과 콘티 사이 · 레시피 · 블록 강도(슬라이더 · 숫자) · 줄 끄기 · 공통 세팅 · 프롬프트에 붙음(§233)', async ({p, ev}) => {
  await ev(() => { localStorage.removeItem('rough-art'); ART = JSON.parse(JSON.stringify(ART_DEF)); showView('write'); }); await p.waitForTimeout(200);
  await p.click('.stepnav .sn-next'); await p.waitForTimeout(400);
  assert(await ev(() => VIEW === 'art'), '씬 다음은 작화');
  assert(await ev(() => document.querySelectorAll('#artboard [data-arttog]').length === 9 && document.querySelectorAll('#artboard .art-rec').length >= 6), '레인 8줄 · 레시피');
  assert(await ev(() => !!document.querySelector('#artcom [data-naicom="steps"]') && !!document.querySelector('#artmore #artcard #naiartist')), '공통 세팅 · 그림체 칸이 작화에');
  assert(await ev(() => { const t = withArtist('1girl'); return t.startsWith('2::artist:bloodybeni::') && t.indexOf('2::flat color::') < t.indexOf('1.2::oekaki::') && t.indexOf('0.7::desaturated::') < t.indexOf('2::detailed eyes::') && t.indexOf('-3::simple illustration::') < t.indexOf('masterpiece') && t.endsWith('very aesthetic, 1girl'); }), '기본 블록: 화풍 · 퀄리티 · 마무리 태그가 블록 줄에(작가 태그 → 줄 순서 → 컷, §239)');
  assert(await ev(() => ART.b.style[0].t === 'oekaki' && ART.b.style[0].w === 1.2 && ART.b.quality.some(b => b.t === 'simple illustration' && b.w === -3)), '가중치는 블록 강도로');
  await p.click('#artboard [data-artrec="water"]'); await p.waitForTimeout(200);
  assert(await ev(() => ART.b.quality.length === 12 && !(ART.b.style || []).some(b => b.t === 'oekaki')), '레시피는 퀄리티 줄만 남기고 바꿈');
  assert(await ev(() => /watercolor \(medium\)/.test(artTags()) && artTags().indexOf('watercolor (medium)') < artTags().indexOf('pastel colors')), '레시피 → 블록 · 레인 순서(매체가 색감보다 앞)');
  // §245 강도: 블록을 누르면 슬라이더 + 숫자 칸
  await p.click('#artboard [data-artw="medium"][data-k="0"]'); await p.waitForTimeout(150);
  assert(await ev(() => !!document.querySelector('#artboard .art-wed input[type=range][data-artwr="medium"]') && document.querySelector('#artboard [data-artwn="medium"]').value === '1'), '블록 누르면 강도 창(슬라이더 · 숫자)');
  await ev(() => { const r = document.querySelector('#artboard [data-artwr="medium"]'); r.value = '1.35'; r.dispatchEvent(new Event('input', {bubbles: true})); });
  assert(await ev(() => artTags().startsWith('1.35::watercolor (medium)::') && document.querySelector('#artboard [data-artwn="medium"]').value === '1.35' && /×1\.35/.test(document.querySelector('#artboard .art-bt[data-artw="medium"][data-k="0"]').textContent)), '슬라이더 → 숫자 칸 · 블록 표시 · 프롬프트');
  await p.fill('#artboard [data-artwn="medium"]', '-0.5'); await p.waitForTimeout(100);
  assert(await ev(() => artTags().startsWith('-0.5::watercolor (medium)::') && document.querySelector('#artboard [data-artwr="medium"]').value === '-0.5' && ART.b.medium[0].w === -0.5), '숫자 직접 입력 → 슬라이더');
  await p.click('#artboard [data-artw1="medium"]'); await p.waitForTimeout(100);
  assert(await ev(() => artTags().startsWith('watercolor (medium)')), '「1로」 되돌리기');
  await p.press('#artboard [data-artwn="medium"]', 'Escape'); await p.waitForTimeout(100);
  assert(await ev(() => !document.querySelector('#artboard .art-wed')), 'Esc로 닫기');
  // 처음 블록(작가 태그 줄)도 슬라이더
  await p.click('#artboard [data-artw="b-artist"][data-k="0"]'); await p.waitForTimeout(150);
  assert(await ev(() => document.querySelector('#artboard [data-artwn="b-artist"]').value === '2'), '작가 태그 블록도 강도 창(2::artist:… → 2)');
  await p.fill('#artboard [data-artwn="b-artist"]', '1.4'); await p.waitForTimeout(100);
  assert(await ev(() => NAIARTIST.startsWith('1.4::artist:bloodybeni::')), '작가 태그 강도 바꿈');
  await p.click('#artboard [data-artwclose]'); await p.waitForTimeout(100);
  await ev(() => artBaseSet('artist', NAI_ARTIST_DEF));
  await ev(() => { ART.b.medium[0].w = 1.3; saveArt(); renderArt(); });
  await p.click('#artboard [data-arttog="color"]'); await p.waitForTimeout(150);
  assert(await ev(() => !/pastel colors/.test(artTags())), '색감 줄 끄기');
  await p.click('#artboard [data-artopen="line"]'); await p.waitForTimeout(150);
  await p.fill('#artboard [data-artq]', '두꺼운'); await p.waitForTimeout(150);
  await p.click('#artboard [data-artadd="line"][data-t="thick lines"]'); await p.waitForTimeout(150);
  assert(await ev(() => /thick lines/.test(artTags()) && ART.recipe === ''), '서랍에서 찾아 붙임 · 레시피 표시 풀림');
  await p.fill('#artboard [data-artq]', 'sketchy lines, 1.2::rough::'); await p.waitForTimeout(150);
  assert(await ev(() => /그대로 넣기/.test(document.querySelector('#artboard [data-artcustom]')?.textContent || '')), '+ 서랍: 사전에 없으면 「그대로 넣기」');
  await p.press('#artboard [data-artq]', 'Enter'); await p.waitForTimeout(150);
  assert(await ev(() => (ART.b.line || []).some(b => b.t === 'sketchy lines') && (ART.b.line || []).some(b => b.t === 'rough' && b.w === 1.2) && /1\.2::rough::/.test(artTags()) && !!document.querySelector('#artboard .art-drawer')), '+ 서랍: 직접 쓰고 Enter → 블록(쉼표로 여러 개 · 서랍은 열린 채, §238)');
  assert(await ev(() => { const L = [...document.querySelectorAll('#artboard .art-lanes > .art-lane')].map(x => x.dataset.lane || (x.classList.contains('art-cutslot') ? 'cut' : '')); return L.join() === 'b-artist,medium,line,shade,style,mood,color,light,body,quality,cut' && /〔캐릭터·동작 프롬프트〕/.test(document.querySelector('#artboard .art-code').textContent); }), '판 줄 순서: 작가 태그 → 블록 9줄 → 컷');
  assert(await ev(() => { const t = document.querySelector('#artboard .art-tok')?.textContent || '', m = /어림 (\d+)토큰 · 컷 글 자리 약 (\d+)/.exec(t); return m && +m[1] > 50 && +m[1] + +m[2] === 512 && RoughNaiApi.promptTokens(RoughNaiApi.payload({ prompt: 'a', head: artHead() })) > 50; }), '작화 부분 길이 어림 · 컷 글 자리(§242)');
  assert(await ev(() => artSplit(NAI_ARTIST_DEF).includes('1::artist:soybean_(hisoybean),artist:wanke,artist:qianben_shan::') && artSplit('-3::a::, b').length === 2), '가중치 묶음은 블록 하나');
  await p.fill('#artboard [data-artbadd="color"]', '0.7::desaturated::, warm colors'); await p.press('#artboard [data-artbadd="color"]', 'Enter'); await p.waitForTimeout(150);
  assert(await ev(() => ART.b.color.some(b => b.t === 'desaturated' && b.w === 0.7) && ART.b.color.some(b => b.t === 'warm colors') && !!document.querySelector('#artboard [data-artbadd="color"]')), '블록 줄 칸에 쓰고 Enter로 더하기(기본 줄 UI)');
  await p.click('#artboard [data-artrm="color"][data-k="0"]'); await p.waitForTimeout(150);
  await p.click('#artboard [data-artbedit="quality"]'); await p.waitForTimeout(150);
  await p.fill('#artboard [data-artlanetxt="quality"]', 'masterpiece, 1.2::best quality::'); await p.waitForTimeout(300);
  assert(await ev(() => ART.b.quality.length === 2 && ART.b.quality[1].w === 1.2 && /1\.2::best quality::/.test(document.querySelector('#artboard .art-code').textContent)), '줄을 글로 고치기');
  assert(await ev(() => { const P = RoughNaiApi.payload({prompt: '1girl', head: artHead(), tail: artEnd()}).input; return (P.match(/masterpiece/g) || []).length === 1; }), '품질 토글 태그는 이미 있으면 안 겹침');
  assert(await ev(() => !/\bwebtoon\b/.test(artMid('1girl, webtoon, korean webtoon, smile')) && /smile/.test(artMid('1girl, webtoon, smile'))), '블록이 있으면 옛 화풍 태그 칸은 NovelAI에서 뺌');
  await p.click('#artboard [data-artbasereset]'); await p.waitForTimeout(200);
  assert(await ev(() => ART.b.quality.length === 12 && ART.b.style[0].t === 'oekaki' && NAIARTIST === NAI_ARTIST_DEF), '처음 값으로(기본 블록 · 작가 태그)');
  await p.selectOption('#artcom [data-naicom="sampler"]', 'Euler'); await p.waitForTimeout(150);
  assert(await ev(() => NAICOM.sampler === 'Euler'), '공통 세팅 바꾸기');
  await ev(() => showView('layout')); await p.waitForTimeout(500);
  assert(await ev(() => !document.querySelector('#conti [data-naicom]') && /작화/.test(document.querySelector('#conti .dw-artline')?.textContent || '') && !document.querySelector('#conti #artcard')), '콘티에는 공통 세팅·작화 설정 없이 요약 한 줄');
  await ev(() => { NAICOM = {...NAI_COM_DEF}; saveNaiCom(); ART = JSON.parse(JSON.stringify(ART_DEF)); saveArt(); showView('write'); });
}, {keepTab: true});
test('설정집: 하위 탭 · 마지막 탭 기억 · 이동 바', async ({p, ev}) => {
  await p.click('.topnav [data-view=setbook]'); await p.waitForTimeout(300);
  assert(await ev(() => VIEW === 'chars'), '설정집 → 캐릭터');
  await p.click('#v-chars .sbtabs [data-view=world]'); await p.waitForTimeout(300);
  await p.click('.topnav [data-view=plan]'); await p.waitForTimeout(300);
  await p.click('.topnav [data-view=setbook]'); await p.waitForTimeout(300);
  assert(await ev(() => VIEW === 'world'), '마지막 하위 탭(세계관) 기억');
  await p.click('.stepnav .sn-next'); await p.waitForTimeout(300);
  assert(await ev(() => VIEW === 'plan'), '이동 바 다음 → 구성');
  await p.keyboard.press('Alt+Shift+ArrowRight'); await p.waitForTimeout(300);
  assert(await ev(() => VIEW === 'write'), 'Alt+Shift+→ → 씬');
});
test('세계관 카드: 이미지를 맨 위 한 줄로(§215)', async ({p, ev}) => {
  await ev(() => { if (WORLD.off) delete WORLD.off; LORE.push({id: 'lt' + Date.now(), name: '저택', cat: 'place', keys: '', desc: '', tags: ''}); showView('world'); }); await p.waitForTimeout(400);
  const r = await ev(() => [...document.querySelectorAll('#v-world .wrows .cedit')].map(c => { const a = c.getBoundingClientRect(), b = c.querySelector('.ce-img').getBoundingClientRect(); return [b.width / a.width, b.width / b.height, b.bottom <= c.querySelector('.ce-f').getBoundingClientRect().top + 1]; }));
  assert(r.length >= 2 && r.every(([w, k, top]) => w > 0.9 && Math.abs(k - 16 / 9) < 0.1 && top), '세계관·설정 항목 카드: 이미지가 위 한 줄(16:9) ' + JSON.stringify(r));
  assert(await ev(() => !/보관함 저장/.test(document.querySelector('#lorest').textContent)), '보관함 저장 숫자 없음');
  assert(await ev(() => !/컷에 등장/.test(document.querySelector('#v-world').textContent)), '§219 설정 항목 카드에 「이 씬 n컷에 등장」 없음');
  await ev(() => { LORE.pop(); renderWorld(); showView('write'); });
});
test('씬 글 고치기 → 저장 → 다시 열어도 남음', async ({p, ev}) => {
  await ev(() => showView('write')); await p.waitForTimeout(400);
  const ta = await p.$('#cutlist li[data-i="0"] .cutin'); await ta.click(); await p.keyboard.press('End'); await p.keyboard.type(' 테스트문장');
  await p.waitForTimeout(800); await p.reload(); await p.waitForTimeout(2200);
  assert((await ev(() => SCENES[0].cuts[0])).includes('테스트문장'), '새로 고친 뒤에도 글이 남아 있음');
});
test('편집에서 지운 식자·컷이 씬 화면에 반영', async ({p, ev}) => {
  await ev(() => showView('webtoon')); await p.waitForTimeout(1500);
  const before = await ev(() => SCENES[0].cuts.length);
  await ev(() => RoughWS.deleteLetterEls([...document.querySelectorAll('#reader [data-slot-index]')].filter(g => pageKey(g) === '0:0').flatMap(g => [...g.querySelectorAll('[data-letter]')])));
  await ev(() => selectPageCut([...document.querySelectorAll('#reader [data-slot-index]')].find(g => pageKey(g) === '0:2'))); await p.keyboard.press('Delete'); await p.waitForTimeout(500);
  await p.click('.topnav [data-view=write]'); await p.waitForTimeout(600);
  assert((await ev(() => document.querySelectorAll('#cutlist li').length)) === before - 1, '씬 화면 컷 수가 줄어듦');
  assert(await ev(() => document.querySelector('#cutlist .cutin').value === SCENES[0].cuts[0]), '씬 화면 글 = 원고');
});
test('효과음 추천 칩 → 컷에 넣기', async ({p, ev}) => {
  await ev(() => showView('write')); await p.waitForTimeout(800);
  const li = await ev(() => [...document.querySelectorAll('#cutlist li')].find(l => l.querySelector('[data-sfxadd]'))?.dataset.i);
  assert(li != null, '추천 칩이 있는 컷');
  const w = await ev(i => document.querySelector(`#cutlist li[data-i="${i}"] [data-sfxadd]`).dataset.sfxadd, li);
  await p.click(`#cutlist li[data-i="${li}"] [data-sfxadd]`); await p.waitForTimeout(500);
  assert((await ev(i => CUTS[i], +li)).includes(`-${w}-`), '효과음이 글에 들어감');
});
test('쓰는 중 알림: 동작 2개 → 컷 나누기 · 그녀 → 누구', async ({p, ev}) => {
  await ev(() => showView('write')); await p.waitForTimeout(500);
  const n0 = await ev(() => CUTS.length);
  await ev(() => { const t = document.querySelector('#cutlist li[data-i="1"] .cutin'); t.value = '@나눔이가 문을 열고 방 안으로 들어선다.\n"다녀왔어."'; t.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.waitForTimeout(900);
  assert(await ev(() => !!document.querySelector('#cutlist li[data-i="1"] [data-cutsplit]')), '동작 2개 알림');
  await p.click('#cutlist li[data-i="1"] [data-cutsplit]'); await p.waitForTimeout(700);
  assert((await ev(() => CUTS.length)) === n0 + 1, '컷이 하나 늘어남');
  const [a, b] = await ev(() => [CUTS[1], CUTS[2]]);
  assert(a === '@나눔이가 문을 열다.' && b.startsWith('@나눔이 방 안으로 들어선다.') && b.includes('다녀왔어'), '앞 컷은 …다., 뒤 컷은 같은 인물+대사: ' + JSON.stringify([a, b]));
  await ev(() => { const t = document.querySelector('#cutlist li[data-i="2"] .cutin'); t.value = '그는 창가에 선다.'; t.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.waitForTimeout(900);
  assert(await ev(() => /나눔이/.test(document.querySelector('#cutlist li[data-i="2"] .readhint')?.textContent || '')), '그 → 앞 컷 인물로 읽음 알림');
});
test('설정집에 없는 인물 → 추가', async ({p, ev}) => {
  await ev(() => showView('write')); await p.waitForTimeout(500);
  const ta = await p.$('#cutlist li[data-i="1"] .cutin'); await ta.click(); await p.keyboard.press('End'); await p.keyboard.type(' @테스트인물은 웃는다.'); await p.waitForTimeout(900);
  await p.click('#cutlist li[data-i="1"] .newchar [data-sug]'); await p.waitForTimeout(400);
  assert(await ev(() => CHARS.some(c => c.name === '테스트인물')), '설정집에 추가됨');
});
test('편집: 말풍선 · 나레이션 기본 크기 = 예전 130% · 키우면 카드 %도 바뀜(§248)', async ({p, ev}) => {
  await ev(() => { CUTS.splice(0, CUTS.length, '[어느 봄날 오후]\n@준이 "(기쁨)오늘 날씨 좋다."'); compute(false); showView('webtoon'); }); await p.waitForTimeout(1500);
  assert(await ev(() => { const a = document.querySelector('#reader [data-letter^="dialog"] [data-balloon]'); return !!a && /scale\(1\.3\)/.test(a.getAttribute('transform')); }), '말풍선 100% = scale(1.3)');
  assert(await ev(() => { const c = document.querySelector('#reader [data-letter^="caption"] .lsc'); return !!c && /scale\(1\.3\)/.test(c.getAttribute('style')); }), '나레이션 100% = scale(1.3)');
  await ev(() => { const L = document.querySelector('#reader [data-letter^="dialog"]'); selectLetter(L); }); await p.waitForTimeout(300);
  assert(await ev(() => document.querySelector('.lcard2 [data-c=scalev]')?.textContent === '100%'), '카드는 100%');
  await ev(() => { const b = document.querySelector('#wballoonsize'); b.value = 150; b.dispatchEvent(new Event('input')); }); await p.waitForTimeout(200);
  assert(await ev(() => document.querySelector('.lcard2 [data-c=scalev]').textContent === '150%' && document.querySelector('.lcard2 [data-c=scale]').value === '150' && /scale\(1\.95\)/.test(document.querySelector('#reader [data-letter^="dialog"] [data-balloon]').getAttribute('transform'))), '캔버스에서 키우면 카드 % · 슬라이더도 150');
  await ev(() => { const b = document.querySelector('#wballoonsize'); b.value = 100; b.dispatchEvent(new Event('input')); selectLetter(null); });
});
test('편집: 효과선·배경 줄 → 수정 카드 · Esc로 풀기', async ({p, ev}) => {
  await ev(() => showView('webtoon')); await p.waitForTimeout(1500);
  await ev(() => { const st = pageSettings(true, '0:1'); st.transition = 2; st.materialLines = {focus: {kind: 'focus', x: .5, y: .5, angle: 0, color: '#27211e', density: 50}}; saveScenes(); renderWebtoon(); editTree(); });
  await p.click('#wtoc [data-tcut="0:1"]'); await p.waitForTimeout(300);
  await p.click('#wtoc [data-tlayer="0:1|line:focus"]'); await p.waitForTimeout(300);
  assert(await ev(() => document.querySelector('.lcard2')?.dataset.kind === 'line' && !document.querySelector('.lcard2').hidden), '효과선 카드');
  await p.click('.lcard2 [data-p=kind][data-v=speed]'); await p.waitForTimeout(300);
  assert(await ev(() => !!SCENES[0].pageEdits[1].materialLines.speed), '집중선 → 속도선');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  assert(await ev(() => !selectedLetter && !window.layerPart), 'Esc로 선택 풀림');
});
test('콘티 GPT(기본): 캐릭터 시트 참고 · 인물 없는 컷 · 컷마다 NovelAI로 바꾸기', async ({p, ev}) => {
  await ev(() => { CUTS.splice(0, CUTS.length, '빈 저택 복도에 달빛이 비친다. {설정}', '@에드가가 달리지 않고 뒤에서 @준을 끌어안는다. {중경}');
    delete SCENES[SCUR].gen; SCENES[SCUR].pageEdits = []; compute(false); showView('layout'); });
  await p.locator('#conti .ccard').nth(1).waitFor();
  const g = await ev(() => [...document.querySelectorAll('#conti .ccard')].map(c => ({ on: c.querySelector('.ct-gen [aria-pressed="true"]')?.dataset.v, pre: [...c.querySelectorAll('.ct-prompt pre')].map(x => x.textContent), refs: c.querySelector('.ct-refs')?.textContent || '' })));
  assert(g.every(x => x.on === 'gpt') && g.every(x => x.pre.length === 1), '기본은 GPT 프롬프트 하나');
  assert(/사람은 그리지 않음/.test(g[0].pre[0]) && !/■ 인물과 연기/.test(g[0].pre[0]), '인물 없는 컷');
  assert(/■ 인물과 연기/.test(g[1].pre[0]) && /hug from behind/.test(g[1].pre[0]) && /그리지 말 것: 에드가의 running/.test(g[1].pre[0]), '위치 관계·안 한 동작');
  const hasImg = await ev(() => ['에드가', '준'].map(n => !!IMG.char[n]));
  assert(hasImg.every((h, k) => h ? g[1].refs.includes(['에드가', '준'][k]) && /함께 올릴 캐릭터 시트/.test(g[1].refs) : /시트 없음/.test(g[1].refs)), '캐릭터 시트 안내: ' + g[1].refs);
  assert(!hasImg.some(Boolean) || /■ 참고 이미지/.test(g[1].pre[0]), '시트가 있으면 참고 이미지 지시');
  // §214 시트 만들기·넣기는 설정집 캐릭터 카드로: 콘티에는 없는 인물 알림 + 설정집 가기만
  await ev(() => { delete IMG.char['준']; renderConti(); });
  assert(await ev(() => !document.querySelector('#conti .ct-sheet') && /캐릭터 시트 없음: .*준/.test(document.querySelector('#conti .ct-sheetn').textContent)), '콘티: 시트 없는 인물 알림만');
  assert(await ev(() => !!document.querySelector('#artcard #nsec-style') && !!document.querySelector('#nsec-chars').closest('[hidden]') && ![...document.querySelectorAll('#artcard section')].filter(x => !x.closest('[hidden]')).some(x => /인물 태그/.test(x.textContent))), '§217 작화 설정에 인물 태그 없음');
  await p.click('#conti [data-act="gosheet"]'); await p.waitForTimeout(400);
  const sh = await ev(() => VIEW === 'chars' && [...document.querySelectorAll('#chars .cedit')].map(x => [x.dataset.old, x.querySelector('.ce-sheet pre')?.textContent || '']));
  assert(sh && ['에드가', '준'].every(n => sh.some(x => x[0] === n && /2::straight-on::/.test(x[1]) && /white background/.test(x[1]))) && await ev(() => document.querySelectorAll('#chars .cedit')[0].querySelectorAll('.ce-sheet pre').length === 3), '설정집 카드에 캐릭터 시트 줄(2장 프롬프트 + 제외 태그)');
  assert(await ev(() => { const r = document.querySelector('#chars .cedit .ce-img').getBoundingClientRect(), c = document.querySelector('#chars .cedit').getBoundingClientRect(); const g = document.querySelector('#chars').getBoundingClientRect(); return r.width > c.width * 0.9 && c.width < g.width * 0.6 && Math.abs(r.width / r.height - 1) < 0.1 && !document.querySelector('#chars [data-badge]') && !/보관함과/.test(document.querySelector('#v-chars').textContent); }), '§216 카드 2열 · 시트 칸은 카드 가로 전체(§221 1:1) · 보관함과 같음 표시 없음');
  assert(await ev(() => !/이 씬 \d+컷 · 대사/.test(document.querySelector('#chars').textContent)), '§218 캐릭터 카드에 「이 씬 n컷 · 대사 n」 없음');
  await p.click('#chars .cedit[data-old="준"] [data-cimg]').catch(() => {});
  await p.setInputFiles('#file', { name: 'jun.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64') });
  await p.waitForTimeout(900); await ev(() => showView('layout')); await p.waitForTimeout(300);
  assert(await ev(() => !!IMG.char['준'] && /번 이미지 = 준/.test(gptOf(naiCuts()[1]))), '시트를 넣으면 GPT 컷에 참고 이미지로 연결');
  await p.click('#conti .ccard:nth-of-type(2) [data-ctgen="1"][data-v="nai"]'); await p.waitForTimeout(400);
  assert(await ev(() => genOf(1) === 'nai' && genOf(0) === 'gpt' && document.querySelectorAll('#conti .ccard')[1].querySelectorAll('.ct-prompt pre').length >= 2), '그 컷만 NovelAI');
  assert(/\[컷 1 · GPT\][\s\S]*\[컷 2 · NovelAI\]/.test(await ev(() => naiText())), '저장 파일에 컷마다 방식');
});
test('NovelAI 연결: 캐릭터 시트·NovelAI 컷을 바로 생성해 칸에 넣음', async ({p, ev}) => {
  const zip = require('zlib'); const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  // ZIP(저장 방식) 한 파일
  const name = Buffer.from('image_0.png'), crc = (b => { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } let x = 0xFFFFFFFF; for (const v of b) x = t[(x ^ v) & 0xFF] ^ (x >>> 8); return (x ^ 0xFFFFFFFF) >>> 0; })(png);
  const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(png.length, 18); lh.writeUInt32LE(png.length, 22); lh.writeUInt16LE(name.length, 26);
  const body = Buffer.concat([lh, name, png]); const sent = [];
  await p.route('https://image.novelai.net/**', route => { const r = route.request(); const h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' };
    if (r.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: h });
    sent.push({ auth: r.headers()['authorization'], body: JSON.parse(r.postData()) }); return route.fulfill({ status: 200, headers: { ...h, 'content-type': 'application/zip' }, body }); });
  await ev(() => { CUTS.splice(0, CUTS.length, '@준이 창가에 선다. {중경}'); delete SCENES[SCUR].gen; SCENES[SCUR].pageEdits = []; delete IMG.char['준']; CHARS.find(c => c.name === '준').sheetMode = 'ref'; compute(false); showView('chars'); });
  await p.locator('#chars .ce-sheet').first().waitFor();
  await p.click('#chars [data-naigensheet="준"]'); await p.waitForSelector('#naikeydlg[open]');
  await p.fill('#naikin', 'pst-test'); await p.click('#naikeydlg [data-r=go]');
  await p.waitForFunction(() => !!IMG.char['준'], null, { timeout: 15000 });
  const pp = sent.map(x => x.body.parameters);
  assert(sent.length === 2 && sent.every((x, k) => x.auth === 'Bearer pst-test' && pp[k].width === 704 && pp[k].height === 1408 && pp[k].seed === pp[0].seed && x.body.model === 'nai-diffusion-4-5-full') && /straight-on/.test(sent[0].body.input) && !(pp[0].director_reference_images || []).length && /from behind/.test(sent[1].body.input) && (pp[1].director_reference_images || []).length === 1, '시트 요청(§221 전신 정면 먼저 → 뒷모습은 정면 참고 · 같은 크기 · 같은 시드)');
  assert(await ev(() => CHARS.find(c => c.name === '준').sheetSeed) === pp[0].seed && await ev(() => IMG.char['준'].front instanceof Blob), '시드 저장 · 정면 보관');
  await ev(() => renderChars());
  assert(await ev(() => IMG.char['준'].orig instanceof Blob && IMG.char['준'].ow === 2 && IMG.char['준'].oh === 1 && !document.querySelector('#chars [data-origdl], #chars [data-naiup], #chars [data-act="sheetcopy"]') && !/캐릭터 시트\s*NovelAI|원본 받기|시트 프롬프트 복사/.test(document.querySelector('#chars .cedit[data-old="준"] .ce-sheet').innerText) && !!document.querySelector('#chars .cedit[data-old="준"] .ce-sheetrow [data-naigensheet]')), '§222 시트 줄은 팔레트 · 생성만(원본 받기 · 2배 · 복사 없음) · NovelAI 시트 원본 PNG 보관 · 원본 받기');
  await ev(() => { window._dl = []; window._ac = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { window._dl.push([this.download, this.href.slice(0, 5)]); }; });
  await ev(() => origDownload('char', '준')); await p.waitForTimeout(200);
  const dl = await ev(() => { HTMLAnchorElement.prototype.click = window._ac; return window._dl; });
  assert(dl.length === 1 && /준-시트-2x1\.png$/.test(dl[0][0]) && dl[0][1] === 'blob:', '원본 받기: 원본 PNG 파일 ' + JSON.stringify(dl));
  await ev(() => showView('layout')); await p.waitForTimeout(300);
  await p.click('#conti [data-ctgen="0"][data-v="nai"]'); await p.waitForTimeout(300);
  assert(await ev(() => /Anlas/.test(document.querySelector('#conti [data-naigencut="0"] .ct-cost')?.textContent || '') && NAI_REF === false), '캐릭터 참고 기본 끔 · 긴 쪽 1408이라 Anlas 표시');
  const sz = await ev(() => { const a = RoughNaiApi.size(896, 1088), b = RoughNaiApi.size(1009, 2048), c = RoughNaiApi.size(832, 1216); return [a, b, c]; });
  assert(sz.every(([w, h]) => Math.max(w, h) === 1408 && w % 64 === 0 && h % 64 === 0) && Math.abs(sz[1][0] / sz[1][1] - 0.49) < 0.03, 'NovelAI 크기: 긴 쪽 1408(64 배수) · 비율 유지 ' + JSON.stringify(sz));

  await p.click('#conti [data-nairef]'); await p.waitForTimeout(300);
  assert(await ev(() => NAI_REF === true && /Anlas/.test(document.querySelector('#conti [data-naigencut="0"] .ct-cost')?.textContent || '')), '캐릭터 참고 켜면 Anlas 표시');
  await p.click('#conti [data-naigencut="0"]');
  await p.waitForFunction(() => !!cutImg(SCUR, 0, state.panels[0]), null, { timeout: 8000 });
  const b2 = sent[2].body.parameters;
  assert(b2.v4_prompt.caption.char_captions.length === 1 && /^girl/.test(b2.v4_prompt.caption.char_captions[0].char_caption) && (b2.director_reference_images || []).length === 1, '컷 요청: 인물 칸 + 캐릭터 시트 참고');
  assert(b2.width % 64 === 0 && b2.height % 64 === 0, '64 배수 크기');
  assert(sent[0].body.input.includes('2::artist:bloodybeni::') && sent[0].body.input.includes('1::artist:soybean_(hisoybean),artist:wanke,artist:qianben_shan::') && /very aesthetic/.test(sent[0].body.input), '그림체(작가 태그)를 적은 그대로 붙임');
  assert(await ev(() => naiCopy(naiCuts()[0].o).includes('2::artist:96yottea::') && !gptOf(naiCuts()[0]).includes('artist:')), '복사본에는 그림체, GPT 프롬프트에는 없음');
  // §220·§221 다시 생성: 시드 고정 + 정면 프롬프트 그대로 → 정면은 다시 안 뽑고 뒷모습만, 같은 시드
  const n0 = sent.length, seed0 = pp[0].seed;
  await ev(() => { NAI_REF = false; showView('chars'); }); await p.waitForTimeout(300);
  assert(await ev(() => /정면 고정됨/.test(document.querySelector('#chars .cedit[data-old="준"] .ce-sheetc').textContent)), '정면 고정됨 표시');
  await ev(() => naiGenSheet('준')); await p.waitForFunction(n => !NAI_GEN.size, n0, { timeout: 15000 });
  const re = sent.slice(n0).map(x => x.body);
  assert(re.length === 1 && re[0].parameters.seed === seed0 && (re[0].parameters.director_reference_images || []).length === 1 && /from behind/.test(re[0].input), '다시 생성: 정면 재사용 · 뒷모습만 · 같은 시드');
  // §223 시트 줄 버튼: 정면이 고정돼 있으면 「정면 다시」 · 「뒷모습 다시」
  assert(await ev(() => { const b = [...document.querySelectorAll('#chars .cedit[data-old="준"] .ce-sheetrow [data-naigensheet]')].map(x => x.dataset.sheetmode + ':' + x.textContent); return b.length === 2 && /^front:정면 다시/.test(b[0]) && /^back:뒷모습 다시/.test(b[1]); }), '정면 다시 · 뒷모습 다시 버튼');
  // 뒷모습 다시 → 정면 그대로 · 뒷모습만 새 시드
  const nb = sent.length; await p.click('#chars .cedit[data-old="준"] [data-sheetmode="back"]'); await p.waitForFunction(() => !NAI_GEN.size, null, { timeout: 15000 });
  const rb = sent.slice(nb).map(x => x.body);
  assert(rb.length === 1 && /from behind/.test(rb[0].input) && rb[0].parameters.seed !== seed0 && (rb[0].parameters.director_reference_images || []).length === 1 && await ev(s => CHARS.find(c => c.name === '준').sheetSeed === s, seed0), '뒷모습 다시: 1장 · 새 시드 · 정면 시드는 그대로');
  // 정면 다시 → 새 시드로 2장, 저장된 시드도 바뀜
  const n1 = sent.length; await p.click('#chars .cedit[data-old="준"] [data-sheetmode="front"]'); await p.waitForFunction(() => !NAI_GEN.size, null, { timeout: 15000 });
  const seed1 = sent[n1]?.body.parameters.seed;
  assert(sent.length - n1 === 2 && /straight-on/.test(sent[n1].body.input) && seed1 !== seed0 && await ev(s => CHARS.find(c => c.name === '준').sheetSeed === s && IMG.char['준'].frontSeed === s, seed1), '정면 다시: 새 시드로 2장 · 시드 저장');
  // 시드 고정 끄면 새 시드
  await ev(() => { const c = CHARS.find(c => c.name === '준'); c.sheetLock = false; saveChars(); });
  const n2 = sent.length; await ev(() => naiGenSheet('준')); await p.waitForFunction(() => !NAI_GEN.size, null, { timeout: 15000 });
  assert(sent.length - n2 === 2 && sent[n2].body.parameters.seed !== seed1, '고정 끄면 새 시드로 2장');
  // §224 무료 방식(기본): 정면 512×1024 → 1024×1024 오른쪽 반 인페인트, 둘 다 Opus 무료 · 캐릭터 참고 없음
  await ev(() => { const c = CHARS.find(c => c.name === '준'); delete c.sheetLock; delete c.sheetMode; delete c.sheetSeed; delete IMG.char['준']; saveChars(); renderChars(); }); await p.waitForTimeout(200);
  assert(await ev(() => /Opus/.test(document.querySelector('#chars .cedit[data-old="준"] [data-naigensheet] .ct-cost')?.textContent || '') && document.querySelector('#chars [data-sheetmode-sel="준"]').value === 'free'), '무료 방식이 기본 · Opus 무료 표시');
  const nf = sent.length; await p.click('#chars [data-naigensheet="준"]'); await p.waitForFunction(() => !NAI_GEN.size && !!IMG.char['준'], null, { timeout: 15000 });
  const fr = sent.slice(nf).map(x => x.body), q = fr.map(b => b.parameters);
  assert(fr.length === 2 && fr[0].action === 'generate' && q[0].width === 512 && q[0].height === 1024 && /straight-on/.test(fr[0].input)
    && fr[1].action === 'infill' && fr[1].model === 'nai-diffusion-4-5-full-inpainting' && q[1].width === 1024 && q[1].height === 1024 && !!q[1].image && !!q[1].mask && q[1].add_original_image === true && /from behind/.test(fr[1].input)
    && fr.every(b => !(b.parameters.director_reference_images || []).length) && await ev(pl => pl.every(x => RoughNaiApi.cost(x).opusFree), fr), '무료 시트: 정면 512×1024 + 인페인트 1024×1024 · 참고 없음 · 둘 다 무료 ' + JSON.stringify(q.map(x => [x.width, x.height])));
  assert(await ev(() => IMG.char['준'].front instanceof Blob && /^free\|/.test(IMG.char['준'].frontPrompt)), '무료 방식 정면 보관(방식 구분)');
  const nb2 = sent.length; await p.click('#chars .cedit[data-old="준"] [data-sheetmode="back"]'); await p.waitForFunction(() => !NAI_GEN.size, null, { timeout: 15000 });
  assert(sent.length - nb2 === 1 && sent[nb2].body.action === 'infill', '무료 방식 뒷모습 다시: 인페인트 1장');
  // 고품질로 바꾸면 무료 정면은 다시 쓰지 않음
  await ev(() => { const s = document.querySelector('#chars [data-sheetmode-sel="준"]'); s.value = 'ref'; s.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(200);
  assert(await ev(() => CHARS.find(c => c.name === '준').sheetMode === 'ref' && document.querySelectorAll('#chars .cedit[data-old="준"] .ce-sheetrow [data-naigensheet]').length === 1 && /24 Anlas/.test(document.querySelector('#chars .cedit[data-old="준"] [data-naigensheet]').textContent)), '고품질: 버튼 하나 · 뒷모습 값만 약 24 Anlas');
  await ev(() => { const c = CHARS.find(c => c.name === '준'); delete c.sheetMode; saveChars(); showView('layout'); });
});
test('콘티 프롬프트 수정: 저장 → 복사·저장 파일에 반영 · 자동으로 되돌리기', async ({p, ev}) => {
  await ev(() => { CUTS.splice(0, CUTS.length, '@준이 창가에 선다. {중경}', '빈 복도. {설정}'); delete SCENES[SCUR].gen; SCENES[SCUR].pageEdits = []; compute(false); showView('layout'); });
  await p.locator('#conti .ccard').first().waitFor();
  assert(await ev(() => document.querySelector('#conti [data-pe="0|gpt"]').textContent === '수정'), '버튼 이름 수정');
  await p.click('#conti .ccard:nth-of-type(1) [data-pe="0|gpt"]'); await p.waitForSelector('[data-pein="0|gpt"]');
  await p.fill('[data-pein="0|gpt"]', '직접 쓴 GPT 프롬프트'); await p.click('[data-pesave="0|gpt"]'); await p.waitForTimeout(300);
  assert(await ev(() => gptOf(naiCuts()[0]) === '직접 쓴 GPT 프롬프트' && /직접 쓴 GPT/.test(naiText()) && !!document.querySelector('#conti .ct-pe-on')), 'GPT 프롬프트 고침 반영');
  await p.click('#conti [data-ctgen="0"][data-v="nai"]'); await p.waitForTimeout(300);
  await p.click('#conti [data-pe="0|char|준"]'); await p.fill('[data-pein="0|char|준"]', 'girl, red dress'); await p.keyboard.press('Control+Enter'); await p.waitForTimeout(300);
  assert(await ev(() => naiCuts()[0].o.chars[0].prompt === 'girl, red dress' && naiCopy(naiCuts()[0].o).includes('girl, red dress')), '인물 칸 고침 → 복사본');
  await p.click('#conti [data-pereset="0|char|준"]'); await p.waitForTimeout(300);
  assert(await ev(() => naiCuts()[0].o.chars[0].prompt !== 'girl, red dress'), '자동으로 되돌림');
  assert(await ev(() => naiCuts()[1].o.edited !== true), '다른 컷은 그대로');
});
test('러프 원고 불러오기: 덩어리 나눔 → 분석 → 새 씬 → 콘티 GPT 프롬프트에 러프', async ({p, ev}) => {
  await p.route('**/claude.js', route => route.fulfill({contentType: 'text/javascript', body:
    "export async function analyzeRough(k,a){window._rparts=a.parts;return {cuts:[" +
    "{kind:'caption',blocks:['p1-2'],shot:'',angle:'',who:[],action:'',dialogs:[],sfx:[],caption:'제 4장',note:'',gradient:'',background:'있음',frame:'네모',effects:'',emphasis:false,props:[]}," +
    "{kind:'cut',blocks:['p1-1'],shot:'전신',angle:'아이레벨',who:['하루'],action:'해바라기 밭에 뒷짐 지고 서 있다',dialogs:[{who:'하루',text:'어때 마음에 들어?'}],sfx:['훅'],caption:'',note:'강조 컷. 옆모습.',gradient:'아래로',background:'있음',frame:'네모',effects:'',emphasis:true,props:['복숭아 꽃가지']}," +
    "{kind:'cut',blocks:['p1-3'],shot:'',angle:'하이앵글',who:['하루'],action:'해바라기 밭을 가로질러 걷는다',dialogs:[],sfx:['저벅'],caption:'',note:'하이앵글, 풀 샷',gradient:'',background:'생략',frame:'사선',effects:'',emphasis:false,props:[]}],chars:[{name:'하루',look:''}],model:'test'}}" +
    "export function explain(e){return String(e)}"}));
  // 흰 바탕에 컷 두 개(테두리 + 사람 모양) · 사이에 메모 글 한 줄
  const png = await ev(() => { const c = document.createElement('canvas'); c.width = 300; c.height = 1200; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 300, 1200); g.strokeStyle = '#000'; g.lineWidth = 3;
    g.strokeRect(10, 50, 280, 400); g.beginPath(); g.arc(150, 150, 30, 0, 7); g.moveTo(150, 180); g.lineTo(150, 380); g.stroke();
    g.fillStyle = '#000'; g.font = '14px sans-serif'; g.fillText('강조 컷. 옆모습.', 90, 480);
    g.strokeRect(10, 600, 280, 500); g.beginPath(); g.arc(150, 760, 20, 0, 7); g.moveTo(150, 780); g.lineTo(150, 900); g.stroke(); return c.toDataURL('image/png').split(',')[1]; });
  await ev(() => { setKey('sk-test', 'session'); showView('write'); });
  await p.click('[data-act="roughimp"]'); await p.waitForSelector('#rimp:not([hidden])');
  await p.setInputFiles('#rimp [data-r="file"]', { name: 'rough-1.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await p.waitForSelector('#rimp .rimp-b');
  const kinds = await ev(() => RIMP.pages[0].seg.blocks.map(b => b.kind).join(','));
  assert(kinds === 'panel,text,panel', '덩어리: 그림 컷·글·그림 컷 → ' + kinds);
  await p.click('#rimp [data-r="analyze"]'); await p.waitForSelector('#rimp .rimp-cut');
  assert(await ev(() => window._rparts.length >= 1 && /p1-1 그림 컷/.test(window._rparts[0].label) && window._rparts[0].data.length > 100), 'Claude에 그림 조각과 덩어리 번호를 보냄');
  assert((await ev(() => document.querySelectorAll('#rimp .rimp-cut').length)) === 3, '컷 3개(식자 1 + 그림 2)');
  await p.fill('#rimp .rimp-cut[data-k="2"] [data-f="action"]', '해바라기 밭을 가로질러 천천히 걷는다');
  await p.click('#rimp [data-r="make"]'); await p.waitForTimeout(800);
  const sc = await ev(() => ({ cuts: SCENES[SCUR].cuts, pe: SCENES[SCUR].pageEdits, view: VIEW, rough: Object.keys(IMG.rough).filter(k => k.includes(SCENES[SCUR].id)).length }));
  assert(sc.cuts.length === 3 && sc.cuts[0] === '[제 4장]', '식자 컷: ' + sc.cuts[0]);
  assert(/^@하루 해바라기 밭에 뒷짐 지고 서 있다 \{전신, 아이레벨, 하이라이트, 길이 [\d.]+/.test(sc.cuts[1]) && sc.cuts[1].includes('@하루 "어때 마음에 들어?"') && sc.cuts[1].includes('-훅-'), '컷 글(씬 문법): ' + sc.cuts[1]);
  assert(sc.cuts[2].includes('천천히 걷는다') && sc.cuts[2].includes('하이앵글'), '표에서 고친 동작 반영');
  assert(sc.pe[1].rough.gradient === '아래로' && sc.pe[2].rough.background === '생략' && sc.rough === 2 && sc.view === 'layout', '러프 메모·러프 그림 저장, 콘티로 이동');
  await p.locator('#conti .ccard').nth(1).waitFor();
  const gp = await ev(() => gptOf(naiCuts()[1]));
  assert(/이 컷의 러프/.test(gp) && /그라데이션: 이 컷 아래쪽/.test(gp) && /작가 메모: 강조 컷/.test(gp), 'GPT 프롬프트에 러프 그림·메모·그라데이션');
  assert(await ev(() => !!document.querySelector('#conti .ccard:nth-of-type(2) a[download*="러프"]') && !!document.querySelector('#conti img.ct-rough')), '콘티에 러프 그림·저장 링크');
});
// NovelAI 흉내: 1×1 PNG를 zip으로 돌려줌(생성·인페인트·업스케일)
async function naiMock(p, sent) {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  const name = Buffer.from('image_0.png'), crc = (b => { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } let x = 0xFFFFFFFF; for (const v of b) x = t[(x ^ v) & 0xFF] ^ (x >>> 8); return (x ^ 0xFFFFFFFF) >>> 0; })(png);
  const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(png.length, 18); lh.writeUInt32LE(png.length, 22); lh.writeUInt16LE(name.length, 26);
  const zip = Buffer.concat([lh, name, png]);
  const h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
  const fn = (route) => { const r = route.request(); if (r.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: h }); const b = JSON.parse(r.postData()); b._url = r.url(); sent.push(b); return route.fulfill({ status: 200, headers: { ...h, 'content-type': 'application/zip' }, body: zip }); };
  await p.route('https://image.novelai.net/**', fn); await p.route('https://api.novelai.net/ai/upscale', fn);
}
test('콘티 그림 작업: 진행 막대 · 그리기 옆 인페인트 버튼 · 고른 키워드 연파랑 · 대사 인물 입 벌림(§246)', async ({p, ev}) => {
  const sent = []; await naiMock(p, sent);
  await p.route('https://image.novelai.net/**', async route => { await new Promise(r => setTimeout(r, 1500)); return route.fallback(); });
  await p.route('**/claude.js', route => route.fulfill({contentType: 'text/javascript', body:
    "export async function refineNai(k,pl,o){await new Promise(r=>setTimeout(r,600));return {cuts:[],props:[],actions:[],places:[],model:'test'}}export async function refineNaiCuts(k,pl,ns,o){await new Promise(r=>setTimeout(r,600));return {cuts:[],props:[],actions:[],places:[],model:'test'}}export function explain(e){return String(e)}"}));
  await ev(() => { setKey('sk-test', 'session'); NAIKEY = 'pst-test'; CUTS.splice(0, CUTS.length, '@준이 창가에 앉아 있다. {중경}', '@준이 "(기쁨)오늘 날씨 좋다."'); delete SCENES[SCUR].gen; SCENES[SCUR].pageEdits = []; delete AIN[SCENES[SCUR].id]; for (const M of [IMG.cut, IMG.draft]) for (const k in M) if (k.includes(':' + SCENES[SCUR].id + ':')) delete M[k]; compute(false); CT_TAB = 'draw'; DW_OPEN.add('0|pl|screen'); showView('layout'); });
  await p.waitForSelector('#conti .dcard');
  assert(await ev(() => { const a = document.querySelector('#conti .dcard[data-ct="0"] .dw-acts'); return !a.querySelector('.ct-cost') && !/Opus|Anlas/.test(a.textContent) && !!a.querySelector('[data-dwinp="0"]') && /인페인트/.test(a.querySelector('[data-dwinp="0"]').textContent) && !document.querySelector('#conti .dw-orig [data-dwinp]'); }), '그리기 · 다듬기에 Opus 무료 표시 없음 · 인페인트 버튼이 옆에');
  await p.click('#conti [data-naivis="0"][data-f="naiang"][data-v="low angle"]'); await p.waitForTimeout(200);
  assert(await ev(() => { const b = document.querySelector('#conti [data-naivis="0"][data-f="naiang"][data-v="low angle"]'), bg = getComputedStyle(b).backgroundColor, soft = (() => { const d = document.createElement('i'); d.style.color = 'var(--blue-soft)'; document.querySelector('#conti').appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; })(); return b.getAttribute('aria-checked') === 'true' && bg === soft; }), '고른 키워드는 연파랑 바탕');
  await ev(() => { cutEdit(0, 'naiang') && setCutEdit(0, 'naiang', null); renderConti(); });
  await p.click('#conti [data-naifin="0"][data-stage="draw"]'); await p.waitForTimeout(300);
  assert(await ev(() => { const r = document.querySelector('#conti [data-dwrun="0"]'); return !!r && r.querySelectorAll('.dw-steps li').length === 3 && !!r.querySelector('.ct-prog i') && /초$/.test(r.querySelector('[data-re]').textContent) && !!r.querySelector('.dw-steps li.now'); }), '그리기 누르면 진행 막대(단계 3개 · 걸린 시간)');
  await p.waitForTimeout(900);
  await p.waitForFunction(() => /NovelAI 그리기/.test(document.querySelector('#conti [data-dwrun="0"] .dw-steps li.now')?.textContent || ''), null, {timeout: 6000}); await p.waitForTimeout(300);
  assert(await ev(() => /NovelAI 그리기/.test(document.querySelector('#conti [data-dwrun="0"] .dw-steps li.now')?.textContent || '') && parseFloat(document.querySelector('#conti [data-dwrun="0"] .ct-prog i').style.width) > 30), '그리는 중 단계 · 막대가 찬다');
  await p.waitForFunction(() => !document.querySelector('#conti [data-dwrun="0"]') && !!pickedOf(0), null, {timeout: 8000});
  assert(await ev(() => { const o = naiCuts()[1].o; const c = (o.chars || [])[0]; return !!c && (o.talk || []).includes(c.name) && /open mouth/.test(c.prompt) && !/closed mouth/.test(c.prompt); }), '대사가 있는 인물은 open mouth');
  assert(await ev(() => { const o = naiCuts()[0].o; return !(o.chars || []).some(c => /open mouth/.test(c.prompt)); }), '대사가 없는 컷은 입 태그 안 붙임');
});
test('콘티 탭: 「프롬프트」는 숨김 · 기본은 그림 작업(§229)', async ({p, ev}) => {
  assert(await ev(() => CT_TAB === 'draw'), '처음 기본 탭은 그림 작업');
  await ev(() => { showView('layout'); }); await p.waitForSelector('#conti .ct-tabs');
  assert(await ev(() => [...document.querySelectorAll('#conti [data-cttab]')].map(b => b.dataset.cttab).join(',') === 'draw,inpaint,info' && !!document.querySelector('#conti .dcard')), '탭은 그림 작업 · 인페인트 · 정보만');
  await ev(() => localStorage.setItem('rough-ct-tab', 'prompt')); await p.reload(); await p.waitForTimeout(2000);
  assert(await ev(() => CT_TAB === 'draw'), '예전에 프롬프트 탭을 보던 사람도 그림 작업으로 열림');
  await ev(() => localStorage.setItem('rough-ct-tab', 'inpaint')); await p.reload(); await p.waitForTimeout(2000);
  assert(await ev(() => CT_TAB === 'inpaint'), '다른 탭은 기억함');
}, {keepTab: true});
test('사전: 단보루 태그 · NovelAI 태그 · NovelAI 팁만 · 예전 작업 가이드 데이터 없음(§212 · §227 · §231)', async ({p, ev}) => {
  await ev(() => showView('conti')); await p.waitForTimeout(400);
  await ev(() => { DW_OPEN.add('dict'); CT_TAB = 'info'; DW_DQ = ''; DW_DT = 'dan'; renderConti(); });
  assert(await ev(() => Object.keys(NAI_DB).join() === 'ver,nai' && [...document.querySelectorAll('#conti [data-dictt]')].map(b => b.dataset.dictt).join() === 'dan,nai,naitip' && !/캐릭터|톤 보정|제외 태그|쓰지 말|캐릭터 블록/.test(document.querySelector('#conti .dw-info').textContent.replace(/추천 프리셋[^|]*/g, ''))), '사전 탭은 단보루 태그 · NovelAI 태그 · NovelAI 팁 · DB는 NovelAI 가이드만');
  // 단보루 태그: DB를 불러와 한국어로 찾기 · 복사 칩
  await p.waitForFunction(() => !!window.DANBOORU_KO && !!document.querySelector('#conti .dw-dtbl tbody tr code'), null, { timeout: 15000 });
  await ev(() => { DW_DQ = '미소'; renderConti(); }); await p.waitForTimeout(200);
  assert(await ev(() => { const r = [...document.querySelectorAll('#conti .dw-dtbl tbody tr')]; return r.length > 0 && r.length <= 200 && r.some(x => x.querySelector('[data-sdcp="smile"]')) && !r.some(x => /성인용/.test(x.textContent)); }), '단보루 태그 찾기(미소 → smile) · 성인용 빼기');
  await ev(() => { document.querySelector('#conti [data-dictt="nai"]').click(); DW_DQ = 'cowboy shot'; renderConti(); }); await p.waitForTimeout(200);
  assert(await ev(() => { const r = [...document.querySelectorAll('#conti .dw-dtbl tbody tr')]; return r.length === 1 && /무릎/.test(r[0].textContent) && !!r[0].querySelector('[data-sdcp="cowboy shot"]'); }), 'NovelAI 태그 탭 · 찾기 · 복사 칩');
  await ev(() => { document.querySelector('#conti [data-dictt="naitip"]').click(); DW_DQ = '프리셋'; renderConti(); }); await p.waitForTimeout(200);
  assert(await ev(() => document.querySelectorAll('#conti .dw-dtbl tbody tr').length === 2 && NAI_DB.nai.tags.length > 300), 'NovelAI 팁 탭 · 추천 프리셋');
  await ev(() => { DW_DQ = ''; DW_DT = 'dan'; CT_TAB = 'prompt'; renderConti(); });
});
test('콘티 그림 작업: 그리기 → 후보 고르기 → 다듬기(하나로 합침) · 키워드 버튼으로 고르기 · 그리기 전에 확인 4줄(§227 · §244)', async ({p, ev}) => {
  const sent = []; await naiMock(p, sent);
  await p.route('**/claude.js', route => route.fulfill({contentType: 'text/javascript', body:
    "export async function refineNai(k,pl,o){return {cuts:pl.cuts.map(c=>({n:c.n,base:'1girl, solo, sitting, upper body, window, '+c.n,chars:[],scene:''})),props:[],actions:[],places:[],model:'test'}}" +
    "export async function refineNaiCuts(k,pl,ns,o){return {cuts:ns.map(n=>({n,base:'1girl, solo, sitting, upper body, window',chars:[],scene:''})),props:[],actions:[],places:[],model:'test'}}export function explain(e){return String(e)}"}));
  await ev(() => { setKey('sk-test', 'session'); CUTS.splice(0, CUTS.length, '@준이 창가에 앉아 있다. {중경}'); delete SCENES[SCUR].gen; SCENES[SCUR].pageEdits = []; delete AIN[SCENES[SCUR].id]; for (const M of [IMG.cut, IMG.draft]) for (const k in M) if (k.includes(':' + SCENES[SCUR].id + ':')) delete M[k]; compute(false); NAIKEY = 'pst-test'; CT_TAB = 'draw'; showView('layout'); });
  await p.waitForSelector('#conti .dcard');
  assert(await ev(() => !document.querySelector('#conti [data-dslot="0|sketch"],#conti [data-dslot="0|draft"],#conti [data-dslot="0|final"],#conti [data-naipick]') && !!document.querySelector('#conti [data-dslot="0|cand"]') && !/레퍼런스|② 초안|③ 완성/.test(document.querySelector('#conti .dcard').textContent) && !!document.querySelector('#conti .dw-nfin') && !!document.querySelector('#conti .dw-artline') && !document.querySelector('#conti [data-naicom]')
    && !document.querySelector('#conti [data-dwfin],#conti [data-dwfindef],#conti [data-sdgen],#conti [data-sdcheck],#conti [data-sdcom],#conti [data-dwsdp],#conti [data-sdmetadrop]') && !/\bSD\b|WebUI/.test(document.querySelector('#conti').textContent.replace(/SD 작업/g, ''))), '그림 칸 하나(후보) · 예전 ②③ · ① 레퍼런스 · SD 칸 없음');
  // 그리기 전에 확인 4줄 · 줄마다 출처 · 키워드 버튼(샷 7 · 앵글 6 · 몸 방향 3 · 시선 4 · 조명 8 · 색감 3 · 배경 양 4 + 자동)
  assert(await ev(() => { const rows = [...document.querySelectorAll('#conti .dcard[data-ct="0"] .dw-plan .dw-det')]; return rows.length === 4 && rows.map(r => r.querySelector('.pl-k').textContent).join() === '인물,화면,빛·색,배경' && rows.every(r => r.querySelector('.pl-src').textContent.trim()); }), '4줄(인물 · 화면 · 빛·색 · 배경) · 출처 표시');
  assert(await ev(() => { const n = f => document.querySelectorAll(`#conti [data-naivis="0"][data-f="${f}"]`).length; return n('naishot') === 8 && n('naiang') === 7 && n('naidir') === 4 && n('naigaze') === 5 && n('nailight') === 9 && n('naicolor') === 4 && n('naibg') === 5 && document.querySelectorAll('#conti svg.vis').length === 0 && document.querySelector('#conti [data-naivis="0"][data-v="low angle"]').textContent.trim() === 'low angle' && document.querySelectorAll('#conti [data-naifx="0"]').length >= 15 && !!document.querySelector('#conti .dw-nfin [data-kocut="0"]'); }), '그림 고르기 칸 수 · SVG · 효과 칩 · 한글 태그');
  assert(await ev(() => !!document.querySelector('#conti [data-naivis="0"][data-f="naishot"].auto') && /DB · 규칙|작가 지시/.test(document.querySelector('#conti .dcard[data-ct="0"] .dw-plan .dw-det:nth-of-type(2) .pl-src').textContent)), '자동으로 고른 샷이 점선으로 · 화면 줄 출처');
  assert(await ev(() => { const d = document.querySelector('#conti [data-naifin="0"][data-stage="draw"]'), f = document.querySelector('#conti [data-naifin="0"][data-stage="refine"]'); return /그리기/.test(d.textContent) && !/Opus|Anlas/.test(d.textContent) && !d.disabled && f.disabled && d.classList.contains('done'); }), '그리기는 바로 켜짐(파랑) · 다듬기는 그림 전엔 꺼짐 · 비용 표시 없음(§246)');
  await ev(() => { ['screen', 'light', 'bg'].forEach(r => DW_OPEN.add('0|pl|' + r)); renderConti(); });
  await p.click('#conti [data-naivis="0"][data-f="naiang"][data-v="low angle"]'); await p.click('#conti [data-naivis="0"][data-f="nailight"][data-v="rim lighting"]'); await p.click('#conti [data-naifx="0"][data-v="bokeh"]'); await p.click('#conti [data-naivis="0"][data-f="naidir"][data-v="from side"]');
  assert(await ev(() => cutEdit(0, 'naiang') === 'low angle' && cutEdit(0, 'nailight') === 'rim lighting' && cutEdit(0, 'naifx').join() === 'bokeh' && document.querySelector('#conti [data-naivis="0"][data-f="naiang"][data-v="low angle"]').getAttribute('aria-checked') === 'true' && /직접 고름/.test(document.querySelector('#conti .dcard[data-ct="0"] .dw-plan .dw-det:nth-of-type(2) .pl-src').textContent)), '그림 눌러 고르기 → 저장 · 파랑 · 출처 「직접 고름」');
  await p.click('#conti [data-naifin="0"][data-stage="draw"]');
  await p.waitForFunction(() => !!pickedOf(0) && !NAI_GEN.size, null, { timeout: 15000 });
  const b = sent[0], q = b.parameters;
  assert(sent.length === 1 && b.action === 'generate' && !q.image && q.strength == null && q.width * q.height <= 1048576 && q.width % 64 === 0 && /low angle/.test(b.input) && !/from below/.test(b.input) && /rim lighting/.test(b.input) && /bokeh/.test(b.input) && /from side/.test(b.input) && q.steps === 28 && q.scale === 5, '그리기 요청: 바로 그림(txt2img) · 무료 크기 · 고른 앵글(같은 그룹은 바꿔 끼움)·조명·효과·몸 방향 → ' + JSON.stringify({ a: b.action, w: q.width, h: q.height, s: q.strength }));
  assert(/^(upper body|bust shot|cowboy shot|close-up|full body|wide shot|extreme close-up), low angle, /.test(b.input) && (b.input.match(/\b(upper body|cowboy shot|bust shot|full body)\b/g) || []).length === 1 && b.input.indexOf('low angle') < b.input.indexOf('artist:'), '샷 · 앵글은 프롬프트 맨 앞(작가 태그보다 앞, §247) ' + b.input.slice(0, 60));
  assert(await ev(s => cutEdit(0, 'naiseed') === s && candsOf(0).length === 1 && pickedOf(0).cid === candsOf(0)[0].cid && pickedOf(0).seed === s && !!cutImg(SCUR, 0, state.panels[0]), q.seed), '그린 그림 = 후보 1장 · 바로 골라짐(편집 그림) · 시드 저장');
  // 다듬기: 고른 그림을 바탕으로 · 세기 0.4 · 같은 시드 → 후보 2장, 새 그림이 골라짐
  await p.click('#conti [data-naifin="0"][data-stage="refine"]');
  await p.waitForFunction(() => candsOf(0).length === 2 && !NAI_GEN.size, null, { timeout: 15000 });
  const f = sent[1].parameters;
  assert(sent.length === 2 && sent[1].action === 'img2img' && Math.abs(f.strength - 0.4) < 0.001 && f.seed === q.seed && !!f.image, '다듬기 요청: 고른 그림을 바탕으로 · 세기 0.4 · 같은 시드 → ' + JSON.stringify({ s: f.strength, seed: f.seed === q.seed }));
  assert(await ev(() => pickedOf(0).from === 'refine' && pickedOf(0).base === candsOf(0)[1].cid && document.querySelectorAll('#conti .dcard[data-ct="0"] .dw-cand').length === 2 && !!document.querySelector('#conti .dcard[data-ct="0"] .dw-cand.on')), '다듬은 그림이 골라짐 · 바탕 그림 기억 · 후보 줄 2장');
  // 후보 고르기: 앞 그림을 누르면 편집 그림이 그걸로
  await ev(() => { document.querySelectorAll('#conti .dcard[data-ct="0"] [data-cand]')[1].click(); }); await p.waitForTimeout(200);
  assert(await ev(() => pickedOf(0).cid === candsOf(0)[1].cid && pickedOf(0).from === 'draw'), '후보 누르면 그 그림으로 바꿈');
  await ev(() => { document.querySelectorAll('#conti .dcard[data-ct="0"] [data-cand]')[0].click(); }); await p.waitForTimeout(200);
  // 다듬기 세기 많이
  await p.click('#conti [data-naifinlv="0"][data-v="0.5"]'); await p.waitForTimeout(100);
  assert(await ev(() => cutEdit(0, 'naifstr') === 0.5 && document.querySelector('#conti [data-naifinlv="0"][data-v="0.5"]').getAttribute('aria-checked') === 'true'), '다듬기 세기는 이 컷에 저장');
  // 결과 보고 조절하기: 고른 그림이 다듬은 그림이면 그 바탕에서 다시 다듬기
  await ev(() => { document.querySelector('#conti [data-dwdet="0|nfix"]').open = true; });
  await p.click('#conti [data-naifix="0"][data-k="hand"]'); await p.waitForFunction(() => !NAI_GEN.size, null, { timeout: 15000 }); await p.waitForTimeout(200);
  assert(sent.length === 3 && sent[2].action === 'img2img' && /detailed hands/.test(sent[2].input) && /bad hands/.test(sent[2].parameters.negative_prompt) && Math.abs(sent[2].parameters.strength - 0.5) < 0.001 && await ev(() => candsOf(0).length === 3 && pickedOf(0).base === candsOf(0)[2].cid), '손 고치기: 프롬·제외 태그 · 다듬은 그림의 바탕에서 다시(세기 0.5)');
  // 크게 보기: 후보 넘기기 · Enter로 고르기
  await ev(() => dwViewOpen(0)); await p.waitForSelector('#dwview[open] .dwv-tabs button');
  assert(await ev(() => document.querySelectorAll('#dwview .dwv-tabs button').length === 3 && document.querySelector('#dwview .dwv-pick').disabled), '크게 보기: 후보 3장 · 고른 그림은 「고른 그림」');
  await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
  assert(await ev(() => pickedOf(0).cid === candsOf(0)[1].cid), '→ 다음 후보 · Enter로 고르기');
  await p.keyboard.press('Escape'); await p.waitForTimeout(100);
  // 시드 고정 · 총정리 퀄리티 프리셋 · 모든 컷 초안
  await ev(() => { setCutEdit(0, 'naiseedlock', true); NAICOM.quality = 'arca'; renderConti(); });
  const s0 = await ev(() => cutEdit(0, 'naiseed')); await p.click('#conti [data-naifin="0"][data-stage="draw"]'); await p.waitForFunction(() => !NAI_GEN.size, null, { timeout: 15000 }); await p.waitForTimeout(200);
  assert(sent.length === 4 && sent[3].action === 'generate' && sent[3].parameters.seed === s0 && /best illustration/.test(sent[3].input) && sent[3].parameters.qualityToggle === false, '시드 고정 · 총정리 퀄리티 프리셋');
  // C 키: 이 컷 NovelAI 프롬프트 복사
  const cp = await ev(async () => { let got = ''; const cb = navigator.clipboard; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async t => { got = t; } } }); CT_CUR = 0; document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'c', bubbles: true })); await new Promise(z => setTimeout(z, 50)); Object.defineProperty(navigator, 'clipboard', { configurable: true, value: cb }); return got; });
  assert(/rim lighting/.test(cp) && /low angle/.test(cp) && !/Negative prompt|Steps:/.test(cp), 'C 키는 NovelAI 프롬프트 복사 ' + cp.slice(0, 80));
  await ev(() => { NAICOM.quality = 'nai'; saveNaiCom(); });
});
test('그림 작업: 인물 유지(같은 인물 시드 이어 쓰기) · 그리기가 러프 구도 따르기(§234 · §244)', async ({p, ev}) => {
  const sent = []; await naiMock(p, sent);
  await p.route('**/claude.js', route => route.fulfill({contentType: 'text/javascript', body:
    "export async function refineNai(k,pl,o){return {cuts:pl.cuts.map(c=>({n:c.n,base:'1boy, solo, upper body, '+c.n,chars:[],scene:''})),props:[],actions:[],places:[],model:'test'}}" +
    "export async function refineNaiCuts(k,pl,ns,o){return {cuts:ns.map(n=>({n,base:'1boy, solo',chars:[],scene:''})),props:[],actions:[],places:[],model:'test'}}export function explain(e){return String(e)}"}));
  await ev(() => { setKey('sk-test', 'session'); CUTS.splice(0, CUTS.length, '@준이 창가에 앉아 있다. {중경}', '@준이 고개를 든다. {클로즈업}'); delete SCENES[SCUR].gen; SCENES[SCUR].pageEdits = []; delete AIN[SCENES[SCUR].id]; for (const M of [IMG.cut, IMG.draft]) for (const k in M) if (k.includes(':' + SCENES[SCUR].id + ':')) delete M[k]; compute(false); NAIKEY = 'pst-test'; NAICOM = {...NAI_COM_DEF}; CT_TAB = 'draw'; showView('layout'); });
  await p.waitForSelector('#conti .dcard');
  await p.click('#conti [data-naifin="0"][data-stage="draw"]');
  await p.waitForFunction(() => !!pickedOf(0) && !NAI_GEN.size, null, { timeout: 15000 });
  const s0 = sent[0].parameters.seed;
  assert(await ev(() => /인물 유지: 1번 컷/.test(document.querySelector('#conti .dcard[data-ct="1"]').textContent)), '2번 컷 카드에 인물 유지 안내');
  await p.click('#conti [data-naifin="1"][data-stage="draw"]');
  await p.waitForFunction(() => !!IMG.draft[draftId(SCENES[SCUR].id, 1)] && !NAI_GEN.size, null, { timeout: 15000 });
  assert(sent[1].parameters.seed === s0 && sent[1].action === 'generate', '같은 인물 2번 컷 초안 = 1번 컷 시드 · 바로 그림');
  // 러프 구도: 러프 그림이 있으면 체크 칸 → ② 초안이 img2img(세기 0.75)
  await ev(async () => { const c = document.createElement('canvas'); c.width = 64; c.height = 64; const src = c.toDataURL('image/png'); const id = roughId(SCENES[SCUR].id, 1); IMG.rough[id] = {id, kind: 'rough', src}; NAICOM.keepseed = 'off'; renderConti(); });
  assert(await ev(() => !document.querySelector('#conti [data-nairough="0"]') && !!document.querySelector('#conti [data-nairough="1"]')), '러프가 있는 컷에만 「러프 구도 따르기」');
  await p.check('#conti [data-nairough="1"]'); await p.waitForTimeout(200);
  await p.click('#conti [data-naifin="1"][data-stage="draw"]');
  await p.waitForTimeout(300);
  await p.waitForFunction(() => !NAI_GEN.size, null, { timeout: 15000 });
  const r = sent[2];
  assert(r && r.action === 'img2img' && Math.abs(r.parameters.strength - 0.75) < 0.001 && !!r.parameters.image, '러프 구도: ② 초안이 러프에서 img2img 세기 0.75 → ' + JSON.stringify(r && {a: r.action, s: r.parameters.strength}));
  await ev(() => { delete IMG.rough[roughId(SCENES[SCUR].id, 1)]; NAICOM = {...NAI_COM_DEF}; saveNaiCom(); });
}, {keepTab: true});
test('콘티 인페인트 · 업스케일: NovelAI만(§226 · §227)', async ({p, ev}) => {
  const sent = []; await naiMock(p, sent);
  await ev(async () => { CUTS.splice(0, CUTS.length, '@준이 창가에 앉아 있다. {중경}', '@준이 웃는다. {클로즈업}'); delete SCENES[SCUR].gen; SCENES[SCUR].pageEdits = []; compute(false); NAIKEY = 'pst-test'; CT_TAB = 'draw'; showView('layout');
    const c = document.createElement('canvas'); c.width = 600; c.height = 800; const g = c.getContext('2d'); g.fillStyle = '#8ac'; g.fillRect(0, 0, 600, 800); const b = await new Promise(ok => c.toBlob(ok)); await drawAttach(new File([b], 'f.png', { type: 'image/png' }), '0|final'); });
  await ev(async () => { CT_TAB = 'inpaint'; renderConti(); await inpPick(0); });
  await p.waitForFunction(() => !!INP.img && INP.w === 600, null, { timeout: 8000 });
  assert(await ev(() => !document.querySelector('#conti [data-inpeng],#conti .inp-ad,#conti [data-inpstop]') && /NovelAI/.test(document.querySelector('#conti [data-inpgo]').textContent) && document.querySelector('#conti [data-inpgo]').disabled && !!INP.nprompt && document.querySelectorAll('#conti [data-inpup]').length === 2), '엔진 고르기·ADetailer 없음 · NovelAI 인페인트 · 업스케일 ×2·×4');
  await ev(() => { INP.strokes.push({ m: 'b', r: 60, p: [[200, 300], [320, 380]] }); inpRedrawMask(); inpToolsSync(); });
  assert(await ev(() => !document.querySelector('#conti [data-inpgo]').disabled && /Opus/.test(document.querySelector('#conti [data-inpgo]').textContent)), '칠하면 켜짐 · 무료 표시');
  await ev(() => { INP.nprompt = 'closed eyes, smile'; });
  await p.click('#conti [data-inpgo]'); await p.waitForFunction(() => INP.res.length === 1 && !INP.busy, null, { timeout: 15000 });
  const b = sent[0], q = b.parameters;
  assert(sent.length === 1 && b.action === 'infill' && b.model === 'nai-diffusion-4-5-full-inpainting' && !!q.mask && q.width * q.height <= 1048576 && q.width % 64 === 0 && Math.abs(q.strength - 0.7) < 0.001 && /closed eyes, smile/.test(b.input), 'NovelAI 인페인트 요청 → ' + JSON.stringify({ w: q.width, h: q.height, s: q.strength }));
  assert(await ev(() => INP.res[0].im.naturalWidth === 600 && INP.strokes.length === 0 && INP.lastMask.length === 1), '결과는 원본 크기 그대로 · 마스크 풀림');
  // 업스케일 ×2 → NovelAI 업스케일 · 바탕·마스크·붓이 같이 커짐 · 내보내면 키운 크기
  await ev(() => { INP.strokes.push({ m: 'b', r: 60, p: [[300, 400]] }); inpRedrawMask(); });
  await ev(() => inpUpscale(2));
  const u = sent[1];
  assert(u && /ai\/upscale/.test(u._url) && u.scale === 2 && u.width === 600 && await ev(() => INP.w === 1200 && INP.h === 1600 && INP.up === 2 && INP.mask.width === 1200 && INP.strokes[0].r === 120), 'NovelAI 업스케일 ×2 → 1200×1600 ' + JSON.stringify(u && { s: u.scale, w: u.width }));
  await ev(async () => { const oc = window.confirm; window.confirm = () => true; await inpApply(); window.confirm = oc; });
  assert(await ev(() => { const cf = dImg(0, 'final'); return cf.ow === 1200 && cf.oh === 1600 && cf.up === 2; }), '키운 크기로 컷에 내보내기');
  // §200 편집 컷 업스케일: 보이는 컷 모양대로 잘라 NovelAI로 ×2 · 되돌리기
  await ev(() => showView('webtoon')); await p.waitForTimeout(1500);
  const cup = await ev(async () => { const grp = () => [...document.querySelectorAll('#reader [data-slot-index]')].find(e => e.closest('section')?.dataset.pageScene == String(SCUR) && e.dataset.p === '1');
    const v = document.createElement('canvas'); v.width = 400; v.height = 400; v.getContext('2d').fillRect(0, 0, 400, 400);
    const f = await new Promise(ok => v.toBlob(b => ok(new File([b], 'q.png', { type: 'image/png' })))); f.naiOrig = { w: 400, h: 400 }; await attachCut(f, 1); renderWebtoon(); await new Promise(r => setTimeout(r, 300)); selectPageCut(grp());
    const r = { ctx: !!document.querySelector('.ctxbar [data-ctx=cutupk]') && !!document.querySelector('.ctxbar [data-ctx=cutup]') && !document.querySelector('.ctxbar [data-ctx=cutupad]') && !document.getElementById('wcutupad') };
    const c = await cutUpCrop(grp()); CUTUP_OPT.k = 2; await cutUpGo(); const rec = IMG.cut[cutId(SCENES[SCUR].id, 1)]; r.rec = [rec.ow === c.cv.width * 2, rec.cutup]; await cutUpUndo(); r.undone = IMG.cut[cutId(SCENES[SCUR].id, 1)].ow; return r; });
  assert(cup.ctx && cup.rec[0] && cup.rec[1] === 1 && cup.undone === 400 && /ai\/upscale/.test(sent[2]?._url), '편집 컷 업스케일(NovelAI) · 되돌리기 ' + JSON.stringify(cup));
  // §235 레이어 모드: 레이어 배경을 통째로 ×2 · 되돌리기
  const lup = await ev(async () => { const grp = () => [...document.querySelectorAll('#reader [data-slot-index]')].find(e => e.closest('section')?.dataset.pageScene == String(SCUR) && e.dataset.p === '1');
    const v = document.createElement('canvas'); v.width = 300; v.height = 200; v.getContext('2d').fillRect(0, 0, 300, 200);
    const id = lybId(SCENES[SCUR].id, 1); IMG.lybg[id] = {id, kind: 'layerbg', scene: SCENES[SCUR].id, idx: 1, src: v.toDataURL('image/png'), w: 300, h: 200}; LAYER_MODE = true;
    const c = cutUpRec(grp()); CUTUP_OPT.k = 2; await cutUpGo(); const r = {layer: c.layer, ow: IMG.lybg[id].ow, oh: IMG.lybg[id].oh}; await cutUpUndo(); r.undone = IMG.lybg[id].ow; LAYER_MODE = false; delete IMG.lybg[id]; idb.del(id); return r; });
  assert(lup.layer && lup.ow === 600 && lup.oh === 400 && lup.undone === undefined, '레이어 모드 배경 업스케일 · 되돌리기 ' + JSON.stringify(lup));
  await ev(() => showView('layout'));
});
test('콘티 인페인트: 다른 컷으로 내보내기 · 그림 직접 넣기 · 한글 태그(§193 · §202)', async ({p, ev}) => {
  await ev(async () => { CUTS.splice(0, CUTS.length, '@준이 창가에 앉아 있다. {중경}', '@준이 웃는다. {클로즈업}'); delete SCENES[SCUR].gen; SCENES[SCUR].pageEdits = []; compute(false); CT_TAB = 'draw'; showView('layout');
    const c = document.createElement('canvas'); c.width = 600; c.height = 840; c.getContext('2d').fillRect(0, 0, 600, 840); const b = await new Promise(ok => c.toBlob(ok)); await drawAttach(new File([b], 'f.png', { type: 'image/png' }), '1|final'); });
  await p.waitForSelector('#conti .dcard');
  // §193 인페인트 결과 → 다른 컷으로 내보내기(픽스처 컷이 2개라 1번 컷으로) · 되돌리기 · 파일로 받기 버튼
  const ix = await ev(async () => { const v = document.createElement('canvas'); v.width = 600; v.height = 840; v.getContext('2d').fillRect(0, 0, 600, 840); const b = await new Promise(ok => v.toBlob(ok)); const url = URL.createObjectURL(b), im = new Image(); im.src = url; await im.decode(); const had = !!dImg(0, 'final'); CT_TAB = 'inpaint'; renderConti(); await inpPick(1); INP.res = [{ blob: b, url, im }]; INP.pick = 0; renderConti();
    const r = { dl: !!document.querySelector('#conti [data-inpdl]'), btn: document.querySelector('#conti [data-inpapply]').textContent.trim() }; const s = document.querySelector('#conti [data-inpto]'); s.value = '0'; s.dispatchEvent(new Event('change', { bubbles: true })); const oc = window.confirm; window.confirm = () => true;
    try { await inpApply(); const c = dImg(0, 'final'); r.to = c && [c.ow, c.oh]; r.sent = INP.sent; r.undo = !!document.querySelector('#conti [data-inprevert]'); await inpRevert(); r.back = !!dImg(0, 'final') === had; } finally { window.confirm = oc; CT_TAB = 'draw'; renderConti(); } return r; });
  assert(ix.dl && /^컷으로 내보내기/.test(ix.btn) && ix.to && ix.to[0] === 600 && ix.to[1] === 840 && ix.sent === 0 && ix.undo && ix.back, '인페인트 결과 → 다른 컷(1번)으로 내보내기(원본 크기) · 되돌리기 ' + JSON.stringify(ix));
  // §202 인페인트 그림 직접 넣기: ③이 없는 컷에도 · 넣은 그림이 결과 1 → 바로 컷으로 내보내기 · 파일로 받기
  const iadd = await ev(async () => { const v = document.createElement('canvas'); v.width = 500; v.height = 700; const g = v.getContext('2d'); g.fillStyle = '#0f0'; g.fillRect(0, 0, 500, 700); const b = await new Promise(ok => v.toBlob(ok, 'image/png')); const f = new File([b], 'x.png', { type: 'image/png' });
    const n = naiCuts().length, j = naiCuts()[n - 1].i, had = !!dImg(j, 'final'); CT_TAB = 'inpaint'; renderConti(); const r = { btn: !!document.querySelector('#conti [data-inpadd]'), sel: document.querySelectorAll('#conti [data-inpaddto] option').length === n, drop: !!document.querySelector('#conti [data-inpdrop]') };
    await inpAddFile(f, j); r.tile = !!document.querySelector('#conti .inp-addtile') && !!document.querySelector('#conti .inp-tools [data-inpadd]'); r.wh = [INP.w, INP.h]; r.i = INP.i === j; r.res = INP.res.length; r.exp = !!document.querySelector('#conti [data-inpapply]') && !!document.querySelector('#conti [data-inpdl]'); r.strip = !!document.querySelector(`#conti [data-inpcut="${j}"]`);
    await inpApply(); const c = dImg(j, 'final'); r.cut = c && [c.ow, c.oh]; r.left = Object.keys(INP.file).length; return r; });
  await ev(() => { CT_TAB = 'draw'; renderConti(); }); await p.waitForTimeout(200);
  // §193 한글 → 단보루 태그: 번역 · 「한글로 태그」 칸 → 포지티브 끝 · 영역 「+ 추가」 칸 한글도
  const ko = await ev(async () => { await koLoad(); const T = s => koTranslate(s).text; const r = { n: (window.DANBOORU_KO || []).length, a: T('뒷모습, 벚꽃'), b: T('(감은 눈:1.2), 1boy'), c: T('교실 창가에 앉은 소녀') };
    const box = document.querySelector('#conti .ko-box[data-kocut="0"]'); r.box = !!box; const i = box.querySelector('.ko-in'); i.value = '노을, 역광'; i.dispatchEvent(new Event('input', { bubbles: true })); const to = box.querySelector('.ko-to'); if (to) to.value = ''; box.querySelector('.ko-go').click(); await new Promise(z => setTimeout(z, 400)); r.add = (cutEdit(0, 'sdadd') || {}).__끝; const x = naiCuts()[0]; r.pos = /sunset, backlighting/.test(naiFinOpts(x, 'draft').prompt); r.end = !!document.querySelector('#conti .dcard[data-ct="0"] .ko-end'); setCutEdit(0, 'sdadd', null); renderConti(); return r; });
  assert(ko.n > 20000 && ko.a === 'from behind, cherry blossoms' && ko.b === '(closed eyes:1.2), 1boy' && /sitting/.test(ko.c) && /1girl/.test(ko.c) && ko.box && ko.add === 'sunset, backlighting' && ko.pos && ko.end, '한글 → 단보루 태그 · NovelAI 프롬프트 끝에 붙음 ' + JSON.stringify(ko));
});
test('레퍼런스 필터(인물 수·시선)', async ({p, ev}) => {
  await ev(() => showView('webtoon')); await p.waitForTimeout(1200);
  await ev(() => selectPageCut([...document.querySelectorAll('#reader [data-slot-index]')][0])); await ev(() => document.querySelector('[data-at="ref"]')?.click()); await p.waitForTimeout(600);
  const n = async () => +(await ev(() => document.querySelector('.rf-count')?.textContent || '0')).replace(/[^\d]/g, '');
  const all = await n(); await p.selectOption('select[data-f="np"]', '2'); await p.waitForTimeout(300); const two = await n();
  await p.selectOption('select[data-f="gz"]', 'L'); await p.waitForTimeout(300); const gz = await n();
  assert(all > two && two > gz && gz > 0, `필터가 줄어듦 ${all} > ${two} > ${gz}`);
});
test('콘티 NovelAI: 화면에 보이는 대상을 컷마다 다르게 구성', async ({p, ev}) => {
  await ev(() => {
    CUTS.splice(0, CUTS.length,
      '빈 저택 복도에 달빛이 비친다. {설정}\n@에드가 "(화면 밖)여기로 와."',
      '준의 청동 거울 표면만 보인다. {인서트}',
      '@준의 손끝이 거울에 닿는다. {인서트}',
      '복도 끝 멀리 @에드가가 서 있다. {설정}',
      '섬광과 집중선. {효과만}',
      '@준은 놀라 @에드가를 돌아본다. {클로즈업}',
    );
    AIN[SCENES[SCUR].id] = {sig: 'old', cuts: [{n: 1, base: '1boy, portrait', chars: []}]};
    SCENES[SCUR].gen = 'nai'; compute(false);
    showView('layout');
  });
  await p.locator('#conti .ccard').first().waitFor();
  const cards = await ev(() => [...document.querySelectorAll('#conti .ccard')].map(c => ({
    meta: c.querySelector('.ct-beat small').textContent,
    prompts: [...c.querySelectorAll('.ct-prompt pre')].map(pre => pre.textContent),
  })));
  assert(cards.length === 6, '컷 수');
  assert(cards[0].meta.startsWith('배경 ·') && /^(no humans, scenery).*hallway.*moonlight/.test(cards[0].prompts[0]) && cards[0].prompts.length === 1, '화면 밖 화자와 구형 프롬프트 제외');
  assert(/^no humans, mirror, object focus/.test(cards[1].prompts[0]) && cards[1].prompts[0].includes('bronze') && cards[1].prompts.length === 1, '소유자 없이 소품과 재질');
  assert(cards[2].prompts[0].startsWith('hands focus, head out of frame') && cards[2].prompts.length === 1, '신체 디테일에서 외형 전체 제외');
  assert(/^indoors, hallway, scenery, wide shot/.test(cards[3].prompts[0]) && /^boy, far away/.test(cards[3].prompts[1]), '장소 먼저, 인물은 원경');
  assert(cards[4].prompts[0].startsWith('no humans, abstract background, radial lines') && cards[4].prompts.length === 1, '효과만 표시');
  assert(cards[5].prompts.length === 3 && cards[5].prompts[0].includes('face focus'), '인물마다 개별 캐릭터 칸');
  assert(await ev(() => {
    const output = RoughNAI.refine(naiRuleCuts()[0].o, {
      base: '1boy, portrait, black hair, stone floor',
      chars: [{name: '에드가', cell: 'A1', prompt: '1boy'}],
    });
    return output.base.includes('stone floor') && !/1boy|portrait|black hair/.test(output.base) && !output.chars.length;
  }), 'Claude 결과에도 배경 컷 초점 유지');
});
test('콘티: 컷 프롬프트 생성 중·완료가 버튼에 보임', async ({p, ev}) => {
  // claude.js를 가짜로 바꿔 응답을 늦춤(실제 API 키 없이)
  let release; const gate = new Promise(r => release = r); let fail = false;
  await p.route('**/claude.js', async route => { await gate; route.fulfill({contentType: 'text/javascript', body: fail
    ? "export async function refineNai(){const e=new Error('x');e.status=500;throw e}export function explain(){return '서버 오류'}"
    : "export async function refineNai(k,p,{onStatus}){onStatus&&onStatus('Claude가 쓰는 중');return {cuts:p.cuts?p.cuts.map(()=>({p:'test'})):[],model:'test'}}export function explain(){return 'x'}"}); });
  await ev(() => { setKey('sk-test', 'session'); showView('layout'); }); await p.waitForTimeout(800);
  await p.click('#conti [data-act=nairefine]'); await p.click('#refinedlg [data-r=go]'); await p.waitForTimeout(200);
  assert((await p.textContent('#conti [data-act=nairefine]')).includes('생성 중'), '생성 중 표시');
  assert(await p.isDisabled('#conti [data-act=nairefine]'), '생성 중에는 버튼 잠김');
  assert((await p.textContent('#conti .ct-naist')).length > 0, '진행 글자');
  release(); await p.waitForTimeout(500);
  assert((await p.textContent('#conti [data-act=nairefine]')).includes('생성 완료'), '생성 완료 표시');
  assert((await p.textContent('#conti .ct-naist')).includes('만들었어요'), '완료 글자');
  await p.waitForTimeout(4300);
  assert((await p.textContent('#conti [data-act=nairefine]')).trim() === '컷 프롬프트 생성', '4초 뒤 원래대로');
});
test('콘티: 컷 지우기 → 씬·편집에 반영 · Ctrl+Z', async ({p, ev}) => {
  await ev(() => showView('layout')); await p.waitForTimeout(800);
  const before = await ev(() => SCENES[SCUR].cuts.slice()); const n = await ev(() => state.panels.length);
  const slot = await ev(() => cutSlot(state.panels[1], 1));
  await p.click('#conti .ccard[data-ct="1"] [data-ctdel]'); await p.waitForTimeout(500);
  const after = await ev(() => SCENES[SCUR].cuts.slice());
  assert(after.length === before.length - 1 && !after.includes(before[slot]), '원고에서 그 컷이 빠짐');
  assert((await ev(() => document.querySelectorAll('#conti .ccard').length)) < n, '콘티 카드가 줄어듦');
  await p.click('.topnav [data-view=write]'); await p.waitForTimeout(500);
  assert((await ev(() => document.querySelectorAll('#cutlist li').length)) === after.length, '씬 화면 컷 수 반영');
  await ev(() => showView('webtoon')); await p.waitForTimeout(1200);
  assert((await ev(() => SCENES[SCUR].cuts.length)) === after.length, '편집 화면도 같은 원고');
  await ev(() => showView('layout')); await p.waitForTimeout(500);
  await p.keyboard.press('Control+z'); await p.waitForTimeout(600);
  assert(JSON.stringify(await ev(() => SCENES[SCUR].cuts)) === JSON.stringify(before), 'Ctrl+Z로 되돌림');
});
test('구성안 → 설정집 제안 창 → 고른 대로 추가', async ({p, ev}) => {
  await ev(() => setKey('sk-test', 'session'));
  const n0 = await ev(() => [CHARS.length, LORE.length]);
  // 가짜 Claude 응답: 엑스트라 하녀(캐릭터 제안)와 시장 상인들(세계관 제안), 이미 있는 에드가는 걸러져야 함
  await ev(() => { window._fake = { findEntities: async () => ({ items: [
    { name: '하녀1', suggest: 'char', where: '2번 씬 「마차 소리」 2컷 — 떠나냐고 묻는 하녀', reason: '대사가 있음', body: 'female', aliases: '', look: '갈색 단발, 하녀복', cat: 'term', keys: '', desc: '', tags: '' },
    { name: '시장 상인들', suggest: 'lore', where: '1번 씬 배경', reason: '배경 무리', body: 'other', aliases: '', look: '', cat: 'faction', keys: '상인', desc: '광장 시장의 상인들', tags: 'merchants' },
    { name: '에드가', suggest: 'char', where: 'x', reason: 'x', body: 'male', aliases: '', look: '', cat: 'term', keys: '', desc: '', tags: '' } ] }), explain: e => String(e) };
    suggestEntities({ cards: [{ n: 1, title: 't', cuts: ['a'] }] }, () => {}, window._fake); });
  await p.waitForSelector('#entdlg[open]');
  assert((await ev(() => document.querySelectorAll('#entdlg .entl li').length)) === 2, '이미 있는 인물은 빠지고 2개');
  await p.click('#entdlg [data-r=go]'); await p.waitForTimeout(300);
  const n1 = await ev(() => [CHARS.length, LORE.length, CHARS.some(c => c.name === '하녀1'), LORE.some(l => l.name === '시장 상인들' && l.cat === 'faction')]);
  assert(n1[0] === n0[0] + 1 && n1[1] === n0[1] + 1 && n1[2] && n1[3], '캐릭터 1명·세계관 1개 추가');
  await p.reload(); await p.waitForTimeout(2000);
  assert(await ev(() => CHARS.some(c => c.name === '하녀1')), '저장됨');
});
test('콘티: 컷 비율 기준(작품별) 바꾸면 칸 길이가 따라감', async ({p, ev}) => {
  await ev(() => showView('layout')); await p.waitForTimeout(1500);
  const med = async () => ev(() => { const h = state.panels.map(c => c.h).sort((a, b) => a - b); return h[Math.floor(h.length / 2)]; });
  await p.selectOption('#conti [data-ratioref]', '이두나!'); await p.waitForTimeout(400); const a = await med();
  await p.selectOption('#conti [data-ratioref]', '호수의 백조'); await p.waitForTimeout(400); const b = await med();
  assert(a < b, `넓은 작품(${a}) < 세로 긴 작품(${b})`);
  await p.reload(); await p.waitForTimeout(2500); await ev(() => showView('layout')); await p.waitForTimeout(800);
  assert((await p.inputValue('#conti [data-ratioref]')) === '호수의 백조', '고른 기준이 남음');
});
test('콘티: 컷 하나 상세 수정(샷·감정) · 이 컷만 프롬프트 다시 생성', async ({p, ev}) => {
  let req = null;
  await p.route('**/claude.js', route => route.fulfill({contentType: 'text/javascript', body:
    "export async function refineNaiCut(k,p,n,r){window._req={n,r};return {cut:{n,base:'REGEN base',chars:[]},model:'test'}}export function explain(e){return String(e)}"}));
  await ev(() => { setKey('sk-test', 'session'); showView('layout'); }); await p.waitForTimeout(800);
  await p.click('#conti .ccard[data-ct="1"] [data-ctedit]'); await p.waitForTimeout(200);
  assert(await ev(() => !!document.querySelector('#conti .ct-edit[data-i="1"]')), '수정 칸 열림');
  await p.selectOption('#conti .ct-edit[data-i="1"] [data-ctf=shot]', '디테일'); await p.waitForTimeout(400);
  assert(await ev(() => state.panels[1].shot === '디테일'), '샷 바뀜');
  await p.selectOption('#conti .ct-edit[data-i="1"] [data-ctf=emo]', '분노'); await p.waitForTimeout(400);
  assert(await ev(() => state.panels[1].emo === '분노'), '감정 바뀜');
  await p.fill('#conti .ct-edit[data-i="1"] textarea', '역광으로'); await p.click('#conti [data-ctregen="1"]'); await p.waitForTimeout(800);
  assert(await ev(() => window._req && window._req.n === 2 && window._req.r === '역광으로'), '이 컷 번호와 요청을 보냄');
  assert((await p.textContent('#conti .ct-edit[data-i="1"] .ct-edst')).includes('새로 만들었어요'), '완료 표시');
  await p.click('#conti [data-ctauto="1"]'); await p.waitForTimeout(400);
  assert(await ev(() => state.panels[1].shot !== '디테일' || !Object.keys(state.panels[1].lock).length), '엔진 값으로 되돌림');
});
test('컷 프롬프트 생성: DB 근거 전송 · 빠진 컷 다시 받기 · 자동 보정 표시', async ({p, ev}) => {
  await p.route('**/claude.js', route => route.fulfill({contentType: 'text/javascript', body:
    "export async function refineNai(k,pl){window._pl=pl;return {cuts:pl.cuts.slice(1).map(c=>({n:c.n,base:'AI base, \\\"대사\\\", AI base',chars:[]})),props:[],actions:[],places:[],model:'test'}}" +
    "export async function refineNaiCuts(k,pl,ns){window._retry=ns;return {cuts:ns.map(n=>({n,base:'AI retry',chars:[]})),props:[],actions:[],places:[],model:'test'}}export function explain(e){return String(e)}"}));
  await ev(() => { setKey('sk-test', 'session'); showView('write'); CUTS.splice(0, CUTS.length, '@준이 복도를 달린다.', '@준이 멈춘다.', '@준 "왜?"'); saveScenes(); renderCuts(); cutChanged(); });
  await p.waitForTimeout(700); await ev(() => showView('layout')); await p.waitForTimeout(600);
  await p.click('#conti [data-act=nairefine]'); await p.click('#refinedlg [data-r=go]'); await p.waitForTimeout(1500);
  const pl = await ev(() => window._pl);
  assert(pl && pl.cuts.every(c => 'dbRef' in c && 'ruleDropped' in c), 'DB 근거·규칙 해석이 같이 감');
  assert(pl.cuts.every(c => c.gen === 'gpt'), '컷마다 생성 방식(gen)을 같이 보냄');
  assert(pl.cuts.some(c => c.dbRef && c.dbRef.id && typeof c.dbRef.text === 'string'), 'DB 원본 컷 내용');
  assert(JSON.stringify(await ev(() => window._retry)) === '[1]', '빠진 1번 컷만 다시 받음');
  assert(await ev(() => naiCuts().every(x => x.o.ai)), '모든 컷이 Claude 결과');
  assert(await ev(() => !!document.querySelector('#conti .tag.fix')), '자동 보정 표시');
  assert(await ev(() => !/대사/.test(naiCuts()[1].o.base) && naiCuts()[1].o.base.split('AI base').length === 2), '한글·중복 태그를 뺌');
});
test('#소품: 처음 적은 형태로 세계관에 고정 → 콘티 모든 컷에 같은 태그', async ({p, ev}) => {
  await p.route('**/claude.js', route => route.fulfill({contentType: 'text/javascript', body:
    "export async function refineNai(k,pl){window._pl=pl;return {cuts:pl.cuts.map(c=>({n:c.n,base:'AI base',chars:[]})),props:[{name:'회중시계',tags:'gold pocket watch, rose engraving'}],model:'test'}}export function explain(e){return String(e)}"}));
  await ev(() => { setKey('sk-test', 'session'); showView('write');
    CUTS.splice(0, CUTS.length, '@에드가 #회중시계(금색, 뚜껑에 장미 문양)를 꺼낸다. {디테일}', '#회중시계가 바닥에 떨어진다', '@준 "그 시계…"');
    saveScenes(); renderCuts(); cutChanged(); });
  await p.waitForTimeout(700);
  const it = await ev(() => { const e = LORE.find(x => x.name === '회중시계'); return e && [e.cat, e.desc, e.tags]; });
  assert(it && it[0] === 'item' && it[1] === '금색, 뚜껑에 장미 문양' && !it[2], '세계관 물건으로 등록, 형태 고정');
  const hl = await ev(() => [!!document.querySelector('.cuthl .h-prop'), !!document.querySelector('.cutparse .propfix')]);
  assert(hl[0] && hl[1], '글 강조 · 고정 표시');
  assert(await ev(() => state.panels.length && state.panels[1].props?.[0]?.name === '회중시계' && !state.panels[0].act.includes('#')), '컷 글에서 소품 읽음');
  await ev(() => { CUTS[1] = '#회중시계(은색)가 바닥에 떨어진다'; saveScenes(); renderCuts(); cutChanged(); }); await p.waitForTimeout(600);
  assert(await ev(() => LORE.find(x => x.name === '회중시계').desc === '금색, 뚜껑에 장미 문양' && !!document.querySelector('.cutparse .propclash')), '다른 형태는 경고만, 처음 형태 유지');
  await ev(() => showView('layout')); await p.waitForTimeout(600);
  await p.click('#conti [data-act=nairefine]'); await p.click('#refinedlg [data-r=go]'); await p.waitForTimeout(1200);
  const pl = await ev(() => window._pl && [window._pl.props, window._pl.cuts.map(c => c.props)]);
  assert(pl && pl[0].length === 1 && pl[0][0].look === '금색, 뚜껑에 장미 문양' && pl[1][0][0] === '회중시계' && pl[1][1][0] === '회중시계', 'Claude에 소품과 컷별 소품 전달');
  const r = await ev(() => [LORE.find(x => x.name === '회중시계').tags, naiRuleCuts().slice(0, 2).map(x => x.o.base), !!ainFor() && ainFor().stale]);
  assert(r[0] === 'gold pocket watch, rose engraving', 'Claude가 정한 태그를 설정집에 고정');
  assert(r[1].every(b => b.includes('gold pocket watch, rose engraving')), '두 컷 모두 같은 소품 태그');
  assert(r[2] === false, '태그 저장 뒤에도 생성 결과가 최신');
  assert(await ev(() => document.querySelectorAll('#conti .ct-prop').length >= 2), '콘티 카드에 고정 소품 표시');
});
test('요소별 레이어: 배경·인물·소품 프롬프트 따로 → 넣은 그림이 편집 레이어로', async ({p, ev}) => {
  await ev(() => { showView('write');
    CUTS.splice(0, CUTS.length, '@에드가가 복도 의자에 앉아 #회중시계(금색)를 꺼낸다.', '@에드가가 복도 끝을 바라본다.', '@준 "누구세요?"', '@에드가가 복도 끝을 바라본다.');
    saveScenes(); renderCuts(); cutChanged(); });
  await p.waitForTimeout(600);
  await ev(() => { LORE.find(x => x.name === '회중시계').tags = 'gold pocket watch'; showView('layout'); }); await p.waitForTimeout(500);
  await p.click('#conti [data-layermode]'); await p.waitForTimeout(400);
  const rowsOf = () => ev(() => [...document.querySelectorAll('#conti .ccard[data-ct="0"] .ly-row')].map(r => [r.dataset.ly, r.dataset.key, [...r.querySelectorAll('pre')].map(x => x.textContent).join(' || ')]));
  let rows = await rowsOf();
  assert(rows.map(r => r[0]).join() === 'prop,char,bg', '소품·인물·배경 줄');
  assert(!rows[0][2] && rows[1][2].includes('gold pocket watch') && !/gold pocket watch|clock/.test(rows[2][2]), '꺼내 든 소품은 인물 레이어에 녹여 넣음');
  const bg = rows[2][2], ch = rows[1][2];
  assert(bg.startsWith('no humans, scenery') && !/1boy/.test(bg), '배경: 사람 없이');
  assert(ch.includes('white background') && !/hallway/.test(ch), '인물: 흰 배경에 인물만');
  await p.selectOption('#conti .ccard[data-ct="0"] [data-lyatt]', 'bg'); await p.waitForTimeout(300);
  rows = await rowsOf();
  assert(rows[2][2].includes('gold pocket watch') && !rows[1][2].includes('gold pocket watch'), '배경에 넣기로 바꾸면 배경 프롬프트로');
  await p.selectOption('#conti .ccard[data-ct="0"] [data-lyatt]', 'layer'); await p.waitForTimeout(300);
  rows = await rowsOf(); const pr = rows[0][2];
  assert(pr.includes('gold pocket watch') && pr.includes('white background') && !rows[1][2].includes('gold pocket watch') && !rows[2][2].includes('gold pocket watch'), '따로 레이어: 설정집 태그 그대로, 인물·배경에서는 뺌');
  // 흰 바탕에 빨간 네모 그림을 만들어 넣기
  const mk = `(async()=>{const c=document.createElement('canvas');c.width=80;c.height=100;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,80,100);g.fillStyle='#c00';g.fillRect(20,20,40,60);const b=await new Promise(r=>c.toBlob(r,'image/png'));return new File([b],'x.png',{type:'image/png'})})()`;
  await ev(`(async()=>{await layerPut(await ${mk},0,'char','에드가');await layerPut(await ${mk},0,'prop','회중시계');await layerPut(await ${mk},0,'bg','')})()`);
  await p.waitForTimeout(400);
  const r = await ev(async () => { const sid = SCENES[SCUR].id, LP = layerPlan(SCUR), ed = SCENES[SCUR].pageEdits[LP[0].slot];
    const a = charOf(LP[0], LP[0].chars[0], sid), im = await loadImg(a.src), c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
    return { ov: (ed.overlays || []).map(v => v.layer + ':' + v.key), corner: g.getImageData(0, 0, 1, 1).data[3], mid: g.getImageData(Math.floor(im.width / 2), Math.floor(im.height / 2), 1, 1).data[3],
      bg: IMG.lybg[lybId(sid, 0)]?.layerBg != null, same: LP[0].bg.key === LP[1].bg.key, bg1: !!IMG.lybg[lybId(sid, 1)] }; });
  assert(r.ov.includes('char:에드가') && r.ov.includes('prop:회중시계'), '컷 소재에 인물·소품 레이어');
  assert(r.corner === 0 && r.mid === 255, '흰 배경만 투명');
  assert(r.bg && (!r.same || r.bg1), '배경 등록 · 같은 장소 컷은 같은 배경');
  assert(await ev(() => document.querySelectorAll('#conti .ccard[data-ct="0"] .ly-prev img').length === 3), '미리보기에 세 레이어');
  // 같은 자세(1·4번 컷)는 인물 그림 하나를 같이 씀, 다른 자세 컷은 '다른 컷 그림 쓰기'로 고를 수 있음
  await ev(`(async()=>{await layerPut(await ${mk},1,'char','에드가')})()`); await p.waitForTimeout(300);
  const sh = await ev(() => { const LP = layerPlan(SCUR), ov = k => (SCENES[SCUR].pageEdits[LP[k].slot]?.overlays || []).find(v => v.layer === 'char' && v.key === '에드가')?.asset;
    return { same: LP[1].chars[0].pose === LP[3].chars[0].pose, diff: LP[0].chars[0].pose !== LP[1].chars[0].pose, a1: ov(1), a3: ov(3), a0: ov(0) }; });
  assert(sh.same && sh.a1 && sh.a1 === sh.a3, '같은 자세 컷은 같은 인물 그림');
  assert(sh.diff && sh.a0 !== sh.a1, '다른 자세는 따로');
  assert(await ev(() => !!document.querySelector('#conti .ccard[data-ct="0"] [data-lypick]')), '다른 컷 그림 고르기');
  // 기본 크기: 그림 비율·칸 높이에 맞춤(인물은 샷별 높이, 칸 아래에 붙임)
  const fit = await ev(() => { const L = layerPlan(SCUR)[1], v = SCENES[SCUR].pageEdits[L.slot].overlays.find(o => o.layer === 'char'), a = IMG.overlay[v.asset], F = RoughLayerFit[L.p.shot];
    const hf = v.scale / 100 * a.h / a.w / L.p.h; return {auto: v.auto, hf, bottom: v.y / 100 + hf / 2, F, w: a.w, h: a.h}; });
  assert(fit.auto && fit.F && Math.abs(fit.bottom - (fit.F.bottom)) < .02 && (Math.abs(fit.hf - fit.F.h) < .02 || fit.hf < fit.F.h), `인물 레이어: DB 실측 높이·아래끝에 맞춤 (${JSON.stringify(fit)})`);
  assert(fit.w < 80 && fit.h < 100, '흰 여백을 지운 뒤 투명 여백도 잘라 냄');
  await ev(() => showView('webtoon')); await p.waitForTimeout(1200);
  // 편집: 레이어를 눌러 고르고 끌어서 옮김
  await ev(() => { if (!pageEditing) document.querySelector('#wedit').click(); }); await p.waitForTimeout(600);
  const ovSel = '[data-overlay-layer="char"]';
  await p.locator(ovSel).first().scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  const bb = await p.locator(ovSel + ' image').first().boundingBox();
  const before = await ev(sel => { const g = document.querySelector(sel), grp = g.closest('[data-slot-index]'); return {key: pageKey(grp), i: +g.dataset.overlay}; }, ovSel);
  const x0 = await ev(b => pageSettings(true, b.key).overlays[b.i].x, before);
  await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.mouse.down(); await p.mouse.move(bb.x + bb.width / 2 + 40, bb.y + bb.height / 2, {steps: 5}); await p.mouse.up(); await p.waitForTimeout(500);
  const after = await ev(b => { const L = pageSettings(true, b.key).overlays[b.i]; return [L.x, L.auto, window.RoughOverlayPanel.index, pageSelection]; }, before);
  assert(after[0] > x0 && !after[1], '끌어서 옮기면 위치가 바뀌고 자동 크기 표시가 빠짐');
  assert(after[2] === before.i && after[3] === before.key, '누른 레이어가 이미지 패널에서 골라짐');
  assert(await ev(() => !document.querySelector('[data-layercut]')), '흰색 자동 투명 선택창 없음');
  // 크기: 모서리 손잡이 끌기 · 상단 「레이어 크기」
  assert(await ev(() => !!document.querySelector('.ovh [data-ovh="br"]') && !!document.querySelector('[data-ctx="ovscale"]')), '고른 레이어에 모서리 손잡이·상단 레이어 크기');
  const s0 = await ev(b => pageSettings(true, b.key).overlays[b.i].scale, before);
  const hb = await p.locator('.ovh [data-ovh="br"]').boundingBox();
  await p.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2); await p.mouse.down(); await p.mouse.move(hb.x + 60, hb.y + 60, {steps: 6}); await p.mouse.up(); await p.waitForTimeout(500);
  const s1 = await ev(b => pageSettings(true, b.key).overlays[b.i].scale, before);
  assert(s1 > s0, `모서리를 끌면 레이어가 커짐 (${s0}→${s1})`);
  await ev(() => { const r = document.querySelector('[data-ctx="ovscale"]'); r.value = 40; r.dispatchEvent(new Event('change', {bubbles: true})); }); await p.waitForTimeout(400);
  assert(await ev(b => pageSettings(true, b.key).overlays[b.i].scale === 40, before), '상단 레이어 크기로 바꿈');
  assert(await ev(() => !!document.querySelector('[data-overlay-layer="char"][data-label^="인물 에드가"]') && !!document.querySelector('[data-overlay-layer="prop"]')), '편집 화면에 레이어로 그려짐');
  // 레이어를 끄면 편집·씬 미리보기가 한 컷 그림으로(레이어 배경이 한 컷 그림을 덮어쓰지 않음)
  const single = await ev(async () => { const c = document.createElement('canvas'); c.width = 60; c.height = 60; c.getContext('2d').fillStyle = '#0a0'; c.getContext('2d').fillRect(0, 0, 60, 60);
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg')); await attachCut(new File([b], 's.jpg', {type: 'image/jpeg'}), 0); return IMG.cut[cutId(SCENES[SCUR].id, 0)].src; });
  await ev(() => setLayerMode(false)); await p.waitForTimeout(800);
  const off = await ev(() => [document.querySelectorAll('[data-overlay-layer]').length, document.querySelectorAll('[data-layer-bg]').length, cutImg(SCUR, 0, state.panels[0])?.src]);
  assert(off[0] === 0 && off[1] === 0 && off[2] === single, '끄면 레이어 없이 한 컷 그림');
  await ev(() => setLayerMode(true)); await p.waitForTimeout(800);
  const on = await ev(() => [document.querySelectorAll('[data-overlay-layer]').length, cutImg(SCUR, 0, state.panels[0])?.layerBg != null, IMG.cut[cutId(SCENES[SCUR].id, 0)].src]);
  assert(on[0] > 0 && on[1] && on[2] === single, '켜면 레이어 배경·레이어로, 한 컷 그림은 그대로 보관');
  await ev(() => setLayerMode(false));
});
test('회차마다 등장인물 따로 · 설정한 인물은 보관함에 자동 → 다른 회차에서 불러오기', async ({p, ev}) => {
  await ev(() => { CHARS.push({name: '리나', aliases: '', body: 'female', look: '은발 단발, 검은 망토'}); saveChars(); }); await p.waitForTimeout(900);
  const a = await ev(() => { const L = LIB.find(x => x.name === '리나'); return L && [L.look, (L.eps || []).length, LIB.some(x => x.name === '에드가')]; });
  assert(a && a[0] === '은발 단발, 검은 망토' && a[1] === 1 && a[2], '설정한 인물이 보관함에 자동으로(나온 회차 기록)');
  await ev(() => { CHARS.find(c => c.name === '리나').look = '은발 단발, 붉은 망토'; saveChars(); }); await p.waitForTimeout(900);
  assert(await ev(() => LIB.filter(x => x.name === '리나').length === 1 && LIB.find(x => x.name === '리나').look === '은발 단발, 붉은 망토'), '고치면 보관함도 갱신');
  const ep1 = await ev(() => RoughEpisodes.cur.id);
  await ev(() => { setTimeout(() => RoughEpisodes.add(), 0); }); await p.waitForTimeout(3000);
  assert(await ev(() => RoughEpisodes.cur.id) !== ep1, '새 회차');
  assert(await ev(() => CHARS.some(c => c.name === '리나')), '새 회차는 지금 인물로 시작');
  await ev(() => { CHARS.splice(CHARS.findIndex(c => c.name === '리나'), 1); CHARS.push({name: '카이', aliases: '', body: 'male', look: '흑발, 안경'}); saveChars(); }); await p.waitForTimeout(900);
  await ev(id => { setTimeout(() => RoughEpisodes.go(id), 0); }, ep1); await p.waitForTimeout(3000);
  const b = await ev(() => [RoughEpisodes.cur.id, CHARS.map(c => c.name)]);
  assert(b[0] === ep1 && b[1].includes('리나') && !b[1].includes('카이'), '1화로 돌아오면 1화 인물 그대로');
  assert(await ev(() => { const L = LIB.find(x => x.name === '카이'); return !!L && (L.eps || []).length === 1; }), '2화 인물도 보관함에');
  await ev(() => showView('chars')); await p.waitForTimeout(500);
  const kai = await ev(() => LIB.find(x => x.name === '카이').id);
  await p.click(`#libgrid [data-libuse="${kai}"]`); await p.waitForTimeout(400);
  assert(await ev(() => CHARS.some(c => c.name === '카이' && c.look === '흑발, 안경')), '보관함에서 이 회차로 불러오기');
});
test('레이어: 두 인물이 함께 나오면 각자 + 함께(상호작용) 레이어', async ({p, ev}) => {
  await ev(() => { showView('write'); CUTS.splice(0, CUTS.length, '@에드가가 @준을 껴안는다.', '@준이 창가에 서 있다.'); saveScenes(); renderCuts(); cutChanged(); }); await p.waitForTimeout(700);
  await ev(() => { showView('layout'); setLayerMode(true); }); await p.waitForTimeout(500);
  const L = await ev(() => { const x = layerPlan(SCUR); return x.map(l => ({g: l.group && {names: l.group.names, blocks: l.group.blocks.map(b => b.text), inter: l.group.interact}, chars: l.chars.map(c => c.prompt)})); });
  assert(L[0].g && L[0].g.names.length === 2 && L[0].g.inter.includes('hug') && /1boy/.test(L[0].g.blocks[0]) && /1girl/.test(L[0].g.blocks[0]) && L[0].g.blocks.length === 3, '함께: 인원·상호작용 + 인물 칸 둘');
  assert(L[0].chars.length === 2 && L[0].chars.every(c => !/\bhug\b/.test(c)), '개별 인물에는 상호작용 태그 없음');
  assert(!L[1].g, '혼자 나오는 컷은 함께 레이어 없음');
  assert(await ev(() => !!document.querySelector('#conti .ccard[data-ct="0"] .ly-row[data-ly="group"]')), '콘티에 함께 줄');
  const mk = `(async()=>{const c=document.createElement('canvas');c.width=80;c.height=100;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,80,100);g.fillStyle='#c00';g.fillRect(20,20,40,60);const b=await new Promise(r=>c.toBlob(r,'image/png'));return new File([b],'x.png',{type:'image/png'})})()`;
  await ev(`(async()=>{const l=layerPlan(SCUR)[0];await layerPut(await ${mk},0,'char','준');await layerPut(await ${mk},0,'group',l.group.key)})()`); await p.waitForTimeout(400);
  const ov = await ev(() => (SCENES[SCUR].pageEdits[layerPlan(SCUR)[0].slot].overlays || []).map(v => v.layer + ':' + v.key));
  assert(ov.some(v => v.startsWith('group:')) && !ov.some(v => v.startsWith('char:')), '함께 그림을 넣으면 그 컷은 개별 인물 대신 함께 그림');
  await ev(() => setLayerMode(false));
});
test('레이어: 흰색 자동 투명(테두리 흰 배경 + 안쪽 완전 흰 빈틈, 작은 흰 점은 남김)', async ({p, ev}) => {
  const a = await ev(() => { const c = document.createElement('canvas'); c.width = 100; c.height = 100; const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 100, 100); g.fillStyle = '#c00'; g.fillRect(10, 10, 80, 80); g.fillStyle = '#fff'; g.fillRect(30, 30, 40, 40); g.fillRect(14, 14, 3, 3);
    g.fillStyle = '#f0eee8'; g.fillRect(75, 75, 10, 10);
    const d = whiteCutout(g.getImageData(0, 0, 100, 100), 100, 100), A = (x, y) => d.data[(y * 100 + x) * 4 + 3];
    return [A(3, 3), A(50, 50), A(15, 15), A(20, 20), A(80, 80)]; });
  assert(a[0] === 0, '테두리 흰 배경 투명');
  assert(a[1] === 0, '안쪽 완전 흰 빈틈도 투명');
  assert(a[2] === 255, '작은 흰 점(하이라이트)은 남김');
  assert(a[3] === 255 && a[4] === 255, '그림과 안쪽의 연한 색(완전 흰색 아님)은 남김');
});
test('레이어: 소품은 나온 컷에만 · 소품 중심 컷에도 인물 레이어', async ({p, ev}) => {
  await p.route('**/claude.js', route => route.fulfill({contentType: 'text/javascript', body:
    "export async function refineNai(k,pl){return {cuts:pl.cuts.map(c=>({n:c.n,base:'gold pocket watch, golden pocket watch with chain, indoors',chars:[]})),props:[],model:'test'}}export function explain(e){return String(e)}"}));
  await ev(() => { setKey('sk-test', 'session'); showView('write');
    CUTS.splice(0, CUTS.length, '@준이 #회중시계(금색)를 꺼낸다. {디테일}', '@준이 창가로 다가간다.', '@에드가가 책상 앞에 선다.');
    saveScenes(); renderCuts(); cutChanged(); }); await p.waitForTimeout(700);
  await ev(() => { LORE.find(x => x.name === '회중시계').tags = 'gold pocket watch'; LORE.push({id: 'lbook', name: '책', cat: 'item', keys: '', desc: '낡은 책', tags: 'old book'}); showView('layout'); }); await p.waitForTimeout(500);
  await p.click('#conti [data-act=nairefine]'); await p.click('#refinedlg [data-r=go]'); await p.waitForTimeout(1200);
  await ev(() => setLayerMode(true)); await p.waitForTimeout(500);
  const r = await ev(() => layerPlan(SCUR).map(L => ({props: L.props.map(x => x.name), chars: L.chars.map(c => c.name), bg: L.bg.prompt, base: naiCuts()[L.i].o.base})));
  assert(r[0].chars.includes('준'), '소품 중심(디테일) 컷에도 인물 레이어');
  assert(r[0].props.join() === '회중시계' && !r[1].props.length && !r[2].props.length, '소품은 #으로 적은 컷에만(책상≠책)');
  assert(!/pocket watch/.test(r[1].base) && !/pocket watch/.test(r[2].base) && !/pocket watch/.test(r[1].bg), 'Claude가 옮겨 적은 소품 태그도 다른 컷에서 뺌');
  await ev(() => { const LP = layerPlan(SCUR), ed = SCENES[SCUR].pageEdits[LP[2].slot] ||= {}; ed.overlays = [{asset: 'overlay:x', layer: 'prop', key: '회중시계'}, {asset: 'overlay:mine'}]; syncLayers(SCUR); });
  assert(await ev(() => { const ov = SCENES[SCUR].pageEdits[layerPlan(SCUR)[2].slot].overlays; return ov.length === 1 && !ov[0].layer; }), '컷에 없는 소품 레이어는 빼고 직접 넣은 소재는 둠');
  await ev(() => setLayerMode(false));
});
test('Claude 컷 · 작화 프롬프트를 단보루 · NovelAI 태그 사전에 맞춤 (§249)', async ({p, ev}) => {
  await p.route('**/claude.js', route => route.fulfill({contentType: 'text/javascript', body:
    "export async function refineNai(k,pl,o){globalThis.__vocab=o&&o.vocab;return {cuts:pl.cuts.map(c=>({n:c.n,base:'1boy, Medium_Shot, eye level, indoors, sun rays, no text',chars:[{name:'준',cell:'C3',prompt:'boy, Angry Expression, eyes closed, 1.15::smiling::, holding smartphone, weird glow swirl'}]})),props:[],model:'test'}}"
    + "export async function genArt(k,pl,o){globalThis.__vocabArt=o&&o.vocab;return {style:'korean webtoon, Cel_Shading, thin lineart',chars:[{name:'준',tags:'black haired, short hair, school uniforms'}],model:'test'}}export function explain(e){return String(e)}"}));
  await ev(() => { setKey('sk-test', 'session'); showView('write'); CUTS.splice(0, CUTS.length, '@준이 교실에서 화를 낸다.'); saveScenes(); renderCuts(); cutChanged(); }); await p.waitForTimeout(700);
  await ev(() => showView('layout')); await p.waitForTimeout(500);
  await p.click('#conti [data-act=nairefine]'); await p.click('#refinedlg [data-r=go]'); await p.waitForTimeout(1500);
  const v = await ev(() => globalThis.__vocab || '');
  assert(/# 태그 목록/.test(v) && /cowboy shot/.test(v) && /looking at viewer/.test(v) && /eye-level shot/.test(v), 'Claude에 사전 태그 목록을 보냄(단보루 · NovelAI)');
  assert(!/\bnude\b|\bnipples\b/.test(v), '성인용 태그는 목록에서 뺌');
  const c = await ev(() => ainFor().cuts[0]);
  assert(/\bcowboy shot\b/.test(c.base) && /eye-level shot/.test(c.base) && /light rays/.test(c.base) && /no text/.test(c.base), 'base 표기를 사전에 맞춤');
  const cp = c.chars[0].prompt;
  assert(/\bangry\b/.test(cp) && !/expression/i.test(cp) && /closed eyes/.test(cp) && /1\.15::smile::/.test(cp) && /holding phone/.test(cp), '인물 칸도 맞춤(가중치 묶음 안 포함)');
  assert(c.tagfix.unknown.includes('weird glow swirl') && /weird glow swirl/.test(cp), '사전에 없는 태그는 그대로 두고 기록');
  await ev(() => showView('art')); await p.waitForTimeout(400);
  await ev(() => artGen()); await p.waitForTimeout(1200);
  assert(/# 태그 목록/.test(await ev(() => globalThis.__vocabArt || '')), '작화 생성에도 목록');
  const now = await ev(() => [...document.querySelectorAll('#artdlg .now')].map(x => x.textContent));
  assert(now.some(t => /cell shading/.test(t) && !/Cel_Shading/.test(t)) && now.some(t => /black hair/.test(t) && /school uniform\b/.test(t) && !/uniforms/.test(t)), '작화 제안도 사전 표기로');
  await ev(() => document.querySelector('#artdlg')?.close());
});
test('프롬프트에 앵글×감정 · 감정 강도 가중치 · 씬 무드', async ({p, ev}) => {
  await ev(() => { showView('write'); CUTS.splice(0, CUTS.length, '밤, 복도. {설정}', '@에드가가 @준을 내려다본다. {로우앵글, 감정 결의}', '@준이 혼자 남아 고개를 떨군다. {하이앵글, 감정 쓸쓸}'); saveScenes(); renderCuts(); cutChanged(); }); await p.waitForTimeout(700);
  await ev(() => showView('layout')); await p.waitForTimeout(500);
  const c = await ev(() => naiCuts().map(({p, o}) => [p.ang, p.emo, p.i, o.base, o.chars.map(x => x.prompt).join(' | ')]));
  assert(/from below/.test(c[1][3]) && /looking down at viewer|imposing|dramatic perspective/.test(c[1][3]), '로우앵글+결의: 위압 구도');
  assert(/from above/.test(c[2][3]) && /looking up|alone/.test(c[2][3]), '하이앵글+쓸쓸: 작고 외로운 구도');
  assert(c.every(x => !/\bbright\b|high key/.test(x[3])), '밤 장면에 밝은 톤 없음');
  const mood = await ev(() => sceneMoodOf(SCUR));
  await p.selectOption('#conti [data-scenemood]', '설렘'); await p.waitForTimeout(300);
  const c2 = await ev(() => naiCuts().map(({o}) => o.base));
  assert(c2.every(b => b.includes('warm colors') && b.includes('pastel colors')), '씬 무드를 고르면 모든 컷에 같은 색감');
  assert(await ev(() => naiPayload().sceneMood.emotion === '설렘'), 'Claude에도 씬 무드 전달');
  await p.selectOption('#conti [data-scenemood]', ''); await p.waitForTimeout(200);
  assert(await ev(() => !SCENES[SCUR].mood) && typeof mood === 'string', '자동으로 되돌림');
  await ev(() => { CUTS[1] = '@에드가가 @준을 내려다본다. {로우앵글, 감정 분노}'; saveScenes(); compute(false); });
  const strong = await ev(() => state.panels[1].i >= 2 ? /1\.(15|3)::/.test(naiCuts()[1].o.chars.map(x => x.prompt).join(' ')) : true);
  assert(strong, '강한 감정은 표정 가중치');
});
test('프롬프트에 동작: 달리기·칼 뽑기·무릎 꿇기 → 태그, 모르는 동작은 알림', async ({p, ev}) => {
  await ev(() => { showView('write'); CUTS.splice(0, CUTS.length, '@에드가가 나무 사이를 달린다. {전경}', '@에드가가 칼을 뽑아 든다.', '@준이 무릎을 꿇고 소리친다.', '@준이 조용히 숨을 고른다.'); saveScenes(); renderCuts(); cutChanged(); }); await p.waitForTimeout(700);
  await ev(() => showView('layout')); await p.waitForTimeout(500);
  const c = await ev(() => naiCuts().map(({o}) => [o.chars.map(x => x.prompt).join(' | ') + ' ' + (o.layerCast || []).map(x => x.prompt).join(' | '), o.missAct]));
  assert(/\brunning\b/.test(c[0][0]), '달린다 → running');
  assert(/unsheathing|holding sword/.test(c[1][0]), '칼을 뽑는다 → unsheathing');
  assert(/kneeling/.test(c[2][0]) && /shouting/.test(c[2][0]), '무릎 꿇고 소리친다 → kneeling, shouting');
  assert(c[3][1] && await ev(() => !!document.querySelector('#conti .ccard[data-ct="3"] .ct-miss')), '사전에 없는 동작은 카드에 알림');
});
test('소품이 빛·연기의 출처로만 나오면 화면 밖(효과만) · 칩으로 직접 바꾸기', async ({p, ev}) => {
  await ev(() => { showView('write'); CUTS.splice(0, CUTS.length, '@준이 #조마경(둥근 청동 거울)을 들어 비춘다.', '#조마경에서 쏟아진 빛줄기가 @준의 등을 덮친다.', '@준이 #조마경을 떠올린다.'); saveScenes(); renderCuts(); cutChanged(); }); await p.waitForTimeout(700);
  await ev(() => { LORE.find(x => x.name === '조마경').tags = 'bronze mirror, round mirror'; showView('layout'); }); await p.waitForTimeout(500);
  const c = await ev(() => naiCuts().map(({o}) => [o.base, (o.props || []).map(x => x.name).join(), (o.propsOff || []).map(x => x.why).join()]));
  assert(/bronze mirror/.test(c[0][0]) && c[0][1] === '조마경', '들고 비추면 보임');
  assert(!/mirror/.test(c[1][0]) && /light rays/.test(c[1][0]) && c[1][2] === 'source', '빛줄기의 출처면 거울은 빼고 빛만');
  assert(!/mirror/.test(c[2][0]) && c[2][2] === 'absent', '떠올리기만 하면 안 보임');
  assert(await ev(() => naiPayload().cuts[1].offscreen[0].name === '조마경' && !naiPayload().cuts[1].props.length), 'Claude에 화면 밖 소품 전달');
  await p.click('#conti .ccard[data-ct="1"] [data-propvis]'); await p.waitForTimeout(300);
  assert(await ev(() => /bronze mirror/.test(naiCuts()[1].o.base)), '칩을 누르면 화면에 보이게');
  await p.click('#conti .ccard[data-ct="1"] [data-propvis]'); await p.waitForTimeout(300);
  assert(await ev(() => !/mirror/.test(naiCuts()[1].o.base) && !SCENES[SCUR].pageEdits[1]?.propAttach), '다시 누르면 자동(글에서 판단)으로');
});
test('배운 동작: Claude가 옮긴 새 동작을 규칙 사전에 쌓음 · 자동 생성', async ({p, ev}) => {
  await p.route('**/claude.js', route => route.fulfill({contentType: 'text/javascript', body:
    "export async function refineNai(k,pl){window._calls=(window._calls||0)+1;window._pl=pl;return {cuts:pl.cuts.map(c=>({n:c.n,base:'AI',chars:[]})),props:[],actions:[{ko:'하늘을 우러르다',tags:'looking up at sky'},{ko:'Edgar',tags:'x'}],model:'test'}}export function explain(e){return String(e)}"}));
  await ev(() => { setKey('sk-test', 'session'); showView('write'); CUTS.splice(0, CUTS.length, '@준이 하늘을 우러른다.', '@준이 달린다.'); saveScenes(); renderCuts(); cutChanged(); }); await p.waitForTimeout(700);
  await ev(() => showView('layout')); await p.waitForTimeout(500);
  assert(await ev(() => !!naiCuts()[0].o.missAct && naiPayload().cuts[0].missingAction && /running/.test(naiPayload().cuts[1].ruleActions)), 'Claude에 규칙이 찾은 동작·못 찾은 동작 전달');
  await p.click('#conti [data-act=nairefine]'); await p.click('#refinedlg [data-r=go]'); await p.waitForTimeout(1200);
  const L = await ev(() => [LEARNED.map(x => x.ko), NAI.poseTags('리나가 하늘을 우러른 채 웃는다')]);
  assert(L[0].includes('하늘을 우러르다') && !L[0].includes('Edgar'), '새 동작만 배움(영문·고유명사 거름)');
  assert(L[1].includes('looking up at sky'), '배운 동작은 활용형까지 규칙 사전에');
  assert(await ev(() => document.querySelector('#conti [data-act="learned"]').textContent.includes('1')), '배운 동작 수 표시');
  // 자동 생성: 켜고 씬 글을 바꾸면 콘티에서 한 번 자동으로
  const c0 = await ev(() => window._calls);
  await p.click('#conti [data-naiauto]'); await ev(() => { CUTS[1] = '@준이 넘어진다.'; saveScenes(); compute(false); renderNai(); }); await p.waitForTimeout(2600);
  assert(await ev(c => window._calls === c + 1 && !ainFor().stale, c0), '자동 생성: 바뀐 씬을 한 번 만듦');
  await p.waitForTimeout(2000);
  assert(await ev(c => window._calls === c + 1, c0), '최신이면 다시 안 부름');
  await ev(() => { NAI_AUTO = false; localStorage.setItem('rough-nai-auto', '0'); });
  // 따로 보관: 파일로 내보내기 → 지운 뒤 가져오기
  await p.click('#conti [data-act="learned"]'); await p.waitForSelector('#learndlg[open]');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#learndlg [data-r=exp]')]);
  const file = await dl.path(); const txt = require('fs').readFileSync(file, 'utf8');
  assert(JSON.parse(txt).type === 'rough-actions' && txt.includes('하늘을 우러르다'), '배운 동작 파일로 내보내기');
  await p.click('#learndlg [data-learndel="하늘을 우러르다"]'); await p.waitForTimeout(200);
  assert(await ev(() => !LEARNED.length && !NAI.poseTags('하늘을 우러른다').includes('looking up at sky')), '지우면 규칙 사전에서도 빠짐');
  await p.setInputFiles('#learndlg [data-r=imp]', file); await p.waitForTimeout(400);
  assert(await ev(() => LEARNED.some(x => x.ko === '하늘을 우러르다') && NAI.poseTags('하늘을 우러른다').includes('looking up at sky')), '파일에서 가져오기');
  assert(await ev(() => !!document.querySelector('#learndlg .hint code')), '도구에 넣는 방법 안내');
});
test('상단 저장(보관함)·초기화 → 불러오기로 되돌림', async ({p, ev}) => {
  const before = await ev(() => JSON.stringify(SCENES.map(s => s.cuts)));
  await p.click('#wdraft'); await p.fill('#drname', '테스트 저장'); await p.click('#draftdlg [data-dr=save]'); await p.waitForTimeout(500);
  assert((await ev(() => [...document.querySelectorAll('#draftdlg .drl li b')].map(b => b.textContent))).includes('테스트 저장'), '보관함에 생김');
  await p.click('#draftdlg [data-dr=x]');
  await p.click('#wreset'); await p.waitForTimeout(2500);
  assert(await ev(() => SCENES.length === 1 && SCENES[0].cuts.join('') === '' && CHARS.length === 0), '초기화됨');
  await p.click('#wdraft'); await p.waitForTimeout(400);
  const names = await ev(() => [...document.querySelectorAll('#draftdlg .drl li b')].map(b => b.textContent));
  assert(names.some(n => n.startsWith('초기화 전')), '초기화 전 자동 보관');
  await ev(() => [...document.querySelectorAll('#draftdlg .drl li')].find(li => li.querySelector('b').textContent === '테스트 저장').querySelector('[data-dr=load]').click());
  await p.waitForTimeout(2800);
  assert((await ev(() => JSON.stringify(SCENES.map(s => s.cuts)))) === before, '불러오면 원래 원고');
});
test('판정 화면: 큐·선택지 설명·그림 분석', async ({p, ev}) => {
  await p.click('#gReview'); await p.waitForTimeout(1500);
  assert(await ev(() => /\/\d{3,}/.test(document.querySelector('.rvn')?.textContent || '')), '판정 수');
  assert(await ev(() => !!document.querySelector('.rvdef')?.textContent), '선택지 설명');
  assert(await ev(() => !!document.querySelector('.rvwhy')), '모델 판단 문장');
});
test('초기화: 캐릭터·세계관·구성·씬 → 되돌리기', async ({p, ev}) => {
  await ev(() => showView('chars')); await p.waitForTimeout(300);
  const n0 = await ev(() => CHARS.length); assert(n0 > 0, '처음 등장인물');
  await p.click('#v-chars [data-reset=chars]'); await p.waitForTimeout(200);
  assert((await ev(() => CHARS.length)) === 0, '캐릭터 비움');
  assert((await ev(() => document.querySelector('#v-chars [data-reset]').textContent)) === '되돌리기', '되돌리기로 바뀜');
  await p.click('#v-chars [data-reset=chars]'); await p.waitForTimeout(200);
  assert((await ev(() => CHARS.length)) === n0, '캐릭터 되돌림');
  await ev(() => showView('world')); await p.waitForTimeout(300);
  await p.click('#v-world [data-reset=world]'); await p.waitForTimeout(200);
  assert(await ev(() => !WORLD.name && LORE.length === 0), '세계관 비움');
  await p.click('#v-world [data-reset=world]'); await p.waitForTimeout(200);
  assert(await ev(() => !!WORLD.name && LORE.length > 0), '세계관 되돌림');
  await ev(() => showView('plan')); await p.waitForTimeout(1200);
  await p.fill('#plan-form [name=cutCount]', '42'); await p.dispatchEvent('#plan-form', 'change'); await p.waitForTimeout(200);
  await p.click('#v-plan [data-reset=plan]'); await p.waitForTimeout(300);
  assert((await p.inputValue('#plan-form [name=cutCount]')) !== '42', '구성 설정 처음 상태');
  await p.click('#v-plan [data-reset=plan]'); await p.waitForTimeout(300);
  assert((await p.inputValue('#plan-form [name=cutCount]')) === '42', '구성 되돌림');
  await ev(() => showView('write')); await p.waitForTimeout(500);
  const before = await ev(() => JSON.stringify(SCENES.map(s => s.cuts)));
  await p.click('#v-write [data-reset=scenes]'); await p.waitForTimeout(600);
  assert(await ev(() => SCENES.length === 1 && SCENES[0].cuts.join('') === ''), '씬 비움');
  await p.click('#v-write [data-reset=scenes]'); await p.waitForTimeout(600);
  assert((await ev(() => JSON.stringify(SCENES.map(s => s.cuts)))) === before, '씬 되돌림');
  await p.reload(); await p.waitForTimeout(2200);
  assert((await ev(() => JSON.stringify(SCENES.map(s => s.cuts)))) === before, '되돌린 씬이 저장돼 있음');
});
test('구성: 다시 생성 → 방향 입력 칸 · Esc 닫기 · 적은 말 남음', async ({p, ev}) => {
  await ev(() => { const card = n => ({id: 'c' + n, n, title: n + '번 씬', cutCount: 2, cuts: ['컷 하나', '컷 둘'], locked: false, role: '', turn: '', ending: ''});
    localStorage.setItem('rough-composition-v1', JSON.stringify({mode: 'webtoon', webtoon: {form: {}, draft: {summary: '요약', cards: [card(1), card(2)]}}, marketing: {form: {}, draft: null}})); });
  await p.reload(); await p.waitForTimeout(2200); await ev(() => showView('plan')); await p.waitForTimeout(1500);
  // §211 마케팅 유형 없음(웹툰 하나): 유형 전환·마케팅 칸이 없고 예전 저장(marketing 포함)도 그대로 열림
  assert(await ev(() => !document.querySelector('#plan-mode') && !/마케팅/.test(document.querySelector('#v-plan').textContent) && document.querySelectorAll('#plan-output .plan-card').length === 2), '구성: 마케팅 없음 · 웹툰 카드 2개');
  await p.click('#pc-1 [data-do=regen]'); await p.waitForTimeout(200);
  assert(await ev(() => !!document.querySelector('#pc-1 .pc-ask textarea') && document.activeElement.matches('.pc-ask textarea')), '입력 칸이 열리고 커서가 감');
  await p.keyboard.press('Escape'); assert(await ev(() => !document.querySelector('.pc-ask')), 'Esc로 닫힘');
  await p.click('#pc-1 [data-do=regen]'); await p.keyboard.type('대사를 줄이고 반전으로'); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
  assert(await ev(() => !document.querySelector('.pc-ask')), 'Enter로 보냄');
  assert(await ev(() => JSON.parse(localStorage.getItem('rough-composition-v1')).webtoon.draft.cards[0].ask === '대사를 줄이고 반전으로'), '적은 말이 카드에 저장');
  await ev(() => document.querySelector('#keydlg, dialog[open]')?.close?.());
  await p.click('#pc-1 [data-do=regen]'); await p.waitForTimeout(200);
  assert((await p.inputValue('#pc-1 .pc-ask textarea')) === '대사를 줄이고 반전으로', '다음에 열면 채워져 있음');
});
test('다크 모드: 시스템 다크에서 data-scheme=dark', async ({b, url}) => {
  const p = await b.newPage({colorScheme: 'dark'}); await p.goto(url); await p.waitForTimeout(1200);
  assert(await p.evaluate(() => document.documentElement.dataset.scheme === 'dark'), 'data-scheme');
  await p.close();
});
test('저장 공간이 차면 IndexedDB로 → 다시 열 때 복원', async ({p, ev}) => {
  await ev(() => { const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'rough-scenes') { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; } return o.call(this, k, v); }; SCENES[0].title = 'IDB테스트'; saveScenes(); flushScenes(); });
  await p.waitForTimeout(800); await p.reload(); await p.waitForTimeout(3000);
  assert(await ev(() => SCENES[0].title === 'IDB테스트'), 'IndexedDB에서 원고 복원');
});
test('씬 그림 캐시가 새로 그린 것과 같음(?sacheck)', async ({b, url}) => {
  const p = await b.newPage(); const warn = []; p.on('console', m => { if (/mismatch/.test(m.text())) warn.push(m.text()); });
  await p.goto(url + '?sacheck'); await p.waitForTimeout(2000); await p.evaluate(() => showView('webtoon')); await p.waitForTimeout(1500);
  await p.evaluate(() => { const st = pageSettings(true, '0:0'); st.gap = 120; saveScenes(); renderWebtoon(); renderWebtoon(); });
  await p.waitForTimeout(500); assert(!warn.length, warn.join(' / ')); await p.close();
});

// ---------- 실행 ----------
(async () => {
  const only = process.argv[2]; const srv = await serve(); const url = `http://localhost:${srv.address().port}/rough/index.html`;
  const b = await chromium.launch(); let fail = 0;
  for (const t of T.filter(t => !only || t.name.includes(only))) {
    const ctx = await b.newContext({viewport: {width: 1440, height: 900}}); const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    const t0 = Date.now();
    try {
      await p.goto(url); await p.waitForTimeout(2200);
      await p.evaluate(() => localStorage.setItem('rough-coach', '{"start":1,"cut":1,"letter":1}'));
      // §229 「프롬프트」 탭은 화면에서 숨겼지만 코드는 남김 — 그 화면을 시험하는 기존 시험은 숨은 탭을 직접 엶(다른 탭 시험은 CT_TAB을 따로 정함)
      if (!t.keepTab) await p.evaluate(() => { CT_TAB = 'prompt'; });
      await t.fn({p, b, url, ev: (f, a) => p.evaluate(f, a)});
      assert(!errs.length, '페이지 오류: ' + errs.join(' / '));
      console.log(`✓ ${t.name} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
    } catch (e) { fail++; console.log(`✗ ${t.name}\n    ${e.message.split("\n").slice(0, process.env.E2E_FULL ? 12 : 1).join("\n    ")}`); }
    await ctx.close();
  }
  await b.close(); srv.close(); console.log(fail ? `실패 ${fail}개` : '모두 통과'); process.exit(fail ? 1 : 0);
})();
