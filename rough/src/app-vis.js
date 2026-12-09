// ---------- §244 컷 생성 — 키워드 버튼으로 고르기(샷 · 앵글 · 몸 방향 · 시선 · 조명 · 효과 · 색감 · 배경 양)와 「그리기 전에 확인」 4줄 ----------
// 값은 NovelAI 태그 사전(nai-db.js nai)의 태그를 그대로 씀. 저장 칸은 예전 사전 고르기와 같음(naishot · naiang · naigaze · nailight · naicolor · naibg) + 새 칸 naidir · naifx
// 버튼 글자는 태그 키워드 그대로(한국어 이름은 마우스를 올리면). 그림(SVG)은 쓰지 않음
// 그룹: [저장 칸, 이름, 고르기 [태그, 한국어 이름, (긴 태그면) 버튼 글자], 같은 뜻으로 보는 태그(자동값 찾기 · 바꿔 끼울 때 빼는 태그)]
const VIS=[
  {k:'shot',f:'naishot',lab:'샷',row:'screen',alias:{portrait:'bust shot','long shot':'wide shot','very wide shot':'wide shot'},opts:[
    ['extreme close-up','눈·입'],
    ['close-up','얼굴'],
    ['bust shot','가슴 위'],
    ['upper body','허리 위'],
    ['cowboy shot','무릎 위'],
    ['full body','전신'],
    ['wide shot','넓게']]},
  {k:'ang',f:'naiang',lab:'앵글',row:'screen',alias:{'from above':'high angle','top-down':"bird's-eye view",'from below':'low angle','dynamic angle':'dutch angle'},opts:[
    ['eye-level shot','눈높이'],
    ['high angle','내려다봄'],
    ["bird's-eye view",'바로 위'],
    ['low angle','올려다봄'],
    ["worm's-eye view",'바닥에서'],
    ['dutch angle','기울임']]},
  {k:'dir',f:'naidir',lab:'몸 방향',row:'screen',alias:{profile:'from side','back view':'from behind'},opts:[
    ['from side','옆모습'],
    ['three quarter view','3/4'],
    ['from behind','뒷모습']]},
  {k:'gaze',f:'naigaze',lab:'시선',row:'screen',alias:{},opts:[
    ['looking at viewer','나를 봄'],
    ['looking away','딴 곳'],
    ['looking back','뒤돌아봄'],
    ['eye contact','눈 맞춤']]},
  {k:'light',f:'nailight',lab:'조명',row:'light',alias:{},opts:[
    ['natural lighting','자연광'],
    ['soft lighting','부드럽게'],
    ['dramatic lighting','극적인 명암'],
    ['cinematic lighting','영화 조명'],
    ['backlighting','역광'],
    ['rim lighting','테두리 빛'],
    ['sunset lighting','노을빛'],
    ['neon lighting','네온']]},
  {k:'color',f:'naicolor',lab:'색감',row:'light',alias:{},opts:[
    ['0.7::vibrant colors::, 1.3::soft colors::, 1.1::muted tones::','차분하게','soft colors · muted tones'],
    ['1.4::vivid colors::, 1.2::rich colors::','쨍하게','vivid colors · rich colors'],
    ['1.5::pastel colors::, -1.0::vibrant colors::, -1.0::high contrast::','파스텔','pastel colors']]},
  {k:'bg',f:'naibg',lab:'배경 양',row:'bg',alias:{'detailed background':'location',scenery:'location','white background':'simple background, white background'},opts:[
    ['transparent background, simple background, studio lighting, -2.0::detailed background::','없음','transparent background'],
    ['simple background, white background','단순','simple background · white background'],
    ['location','보통'],
    ['1.5::intricate background::, photo background, volumetric fog','자세히','intricate background']]},
];
// 효과(여러 개 고르기) — 조명·효과 사전에서 위 조명 8개를 뺀 것
const VIS_FX=()=>{const main=new Set(VIS.find(g=>g.k==='light').opts.map(o=>o[0]));return naiCat('조명·효과').filter(r=>!main.has(r[1]))};
const VIS_FX_KO={bloom:'빛 번짐',bokeh:'빛망울','chromatic aberration':'색수차','depth of field':'배경 흐림','diffraction spikes':'십자 빛','drop shadow':'디자인 그림자','emphasis lines':'강조선',glitch:'노이즈','lens flare':'렌즈 플레어','motion blur':'움직임 흐림','soft focus':'몽환 필터',vignette:'귀퉁이 어둡게','film grain':'필름 입자','film emulation':'필름 색감',glow:'발광',distortion:'공간 왜곡','volumetric lighting':'빛 산란','god rays':'빛 기둥','dramatic shadows':'짙은 그림자','glowing edges':'빛나는 외곽',scanlines:'브라운관 줄',vhs:'비디오 노이즈'};
// 그룹의 이름 집합(첫 태그 이름 + 별칭) — 자동값 찾기 · 바꿔 끼울 때 빼기
const visNames=g=>{const s=new Set();for(const o of g.opts)for(const t of tagList(o[0]))if(!/^-/.test(t))s.add(nName(t));for(const a in g.alias)s.add(nName(a));return s};
const visKey=g=>o=>nName(tagList(o[0])[0]);
// 프롬프트에서 이 그룹의 지금 값(고르기 하나) 찾기
function visNow(g,prompt){const names=tagList(prompt).map(nName),set=new Set(names),key=visKey(g);
  for(const o of g.opts)if(set.has(key(o)))return o[0];
  for(const a in g.alias)if(set.has(nName(a))){const t=g.alias[a];return (g.opts.find(o=>o[0]===t||key(o)===nName(t))||[])[0]||null}
  return null}
// 고른 값을 프롬프트에 넣기(같은 그룹 태그는 빼고) — naiFinOpts에서
function visApply(i,P){const rm=(arr,names)=>arr.filter(t=>!names.has(nName(t)));
  for(const g of VIS){const v=cutEdit(i,g.f);if(!v)continue;P=naiUniq([...rm(P,visNames(g)),...tagList(v)])}
  const fx=cutEdit(i,'naifx')||[];if(fx.length)P=naiUniq([...P,...fx]);return P}
// 버튼 글자 = 태그 키워드(가중치 묶음은 짧게)
const visShow=o=>o[2]||o[0];
const visLabel=(k,tag)=>{const g=VIS.find(x=>x.k===k);const o=g&&g.opts.find(x=>x[0]===tag);return o?o[1]:''};
const visDesc=tag=>((naiCat('샷').concat(naiCat('앵글'),naiCat('시선'),naiCat('조명·효과'),naiCat('색감 보정'),naiCat('배경'))).find(r=>r[1]===tag)||[])[2]||'';
// 한 그룹 고르기 줄: 자동(지금 값 점선) · 고른 값(파랑)
function visPicker(i,g,auto,busy){const cur=cutEdit(i,g.f)||'',now=visNow(g,auto),nowO=g.opts.find(o=>o[0]===now);
  const btn=(v,lab,tip)=>{const on=v===cur,au=!cur&&v&&v===now;return `<button type="button" class="dw-chip vis-o${au?' auto':''}" role="radio" aria-checked="${on||(!cur&&!v)}" data-naivis="${i}" data-f="${g.f}" data-v="${esc(v)}" title="${esc(tip)}"${busy?' disabled':''}>${esc(lab)}${au?' <small>자동</small>':''}</button>`};
  return `<div class="vis-g" role="radiogroup" aria-label="${g.lab}"><b class="vis-h">${g.lab}</b><div class="dw-chips vis-os">${btn('','자동',nowO?`자동 — 지금 ${visShow(nowO)} (${nowO[1]})`:'자동 — 규칙·Claude·DB가 고른 값을 그대로 써요')}${g.opts.map(o=>btn(o[0],visShow(o),`${o[1]} — ${o[0]}${visDesc(o[0])?' · '+visDesc(o[0]):''}`)).join('')}</div></div>`}
function visFxPicker(i,auto,busy){const fx=cutEdit(i,'naifx')||[],on=new Set(tagList(auto).map(nName));
  return `<div class="vis-g"><b class="vis-h">효과 <small>여러 개</small></b><div class="dw-chips vis-fx">${VIS_FX().map(r=>{const p=fx.includes(r[1]),a=!p&&on.has(nName(r[1]));return `<button type="button" class="dw-chip${a?' auto':''}" aria-pressed="${p}" data-naifx="${i}" data-v="${esc(r[1])}" title="${esc((VIS_FX_KO[r[1]]||r[1])+' — '+r[2])}"${busy?' disabled':''}>${esc(r[1])}${a?' <small>자동</small>':''}</button>`}).join('')}</div></div>`}
// ---------- 「그리기 전에 확인」 4줄: 인물 · 화면 · 빛·색 · 배경 ----------
// 최종 프롬프트 태그를 4줄로 나눔. 줄마다 값이 어디서 왔는지(직접 고름 · 작가 지시 · Claude · 원문 · DB · 규칙)
const PLAN_ROWS=[['who','인물'],['screen','화면'],['light','빛·색'],['bg','배경']];
function planSplit(x,prompt){const o=x.o,rows={who:[],screen:[],light:[],bg:[],style:[]},by={},style=new Set(typeof artNames==='function'?[...artNames(typeof NAISTYLE!=='undefined'?NAISTYLE:''),...artNames(typeof WORLD!=='undefined'&&WORLD?WORLD.tags:'')]:[]);  // 세계관 태그 · 옛 화풍 칸은 따로
  for(const g of VIS)for(const n of visNames(g))by[n]=g.row;
  for(const r of naiCat('조명·효과'))by[nName(r[1])]='light';
  const place=new Set((o.place||[]).map(nName)),props=new Set((o.props||[]).flatMap(v=>tagList(v.tags)).map(nName));
  for(const t of tagList(prompt)){const n=nName(t);if(/^-/.test(t.trim()))continue;if(style.has(n)||style.has(naiTagName(t).toLowerCase())||/\(medium\)?$|^no text$|^(monochrome|greyscale|sketch|lineart|traditional media)$/.test(n)){rows.style.push(t);continue}  // 세계관 · 화풍 칸 태그는 인물 줄에 넣지 않음
    const r=by[n]||(/^(straight-on|front view|side view|from front|pov|close-up|portrait|upper body|full body|cowboy shot)$/.test(n)?'screen':/^(night|day|daytime|evening|morning|dusk|dawn|twilight|sunset|sunrise|night sky)$/.test(n)?'light':place.has(n)||props.has(n)||/background|scenery|indoors|outdoors|room|street|sky|window|classroom|cafe|forest|city/.test(n)?'bg':/\bcolou?rs$|\btones?$|lighting$|shadows?$/.test(n)?'light':'who');rows[r].push(t)}
  return rows}
function planSrc(x,row){const i=x.i,p=x.p,picked=f=>!!cutEdit(i,f),ai=ainFor(),aiCut=ai&&!ai.stale&&ai.cuts.find(c=>c.n===i+1&&String(c.base||'').trim());
  if(row==='who'){if(ctNote(i).trim())return['작가 지시',ctNote(i).trim()];return aiCut?['Claude','Claude가 컷 글을 읽고 정한 인물·동작·표정']:['규칙','컷 글을 규칙으로 읽은 인물·동작·표정']}
  if(row==='screen'){if(['naishot','naiang','naidir','naigaze'].some(picked))return['직접 고름',''];if(p.dir&&(p.dir.shot!=null||p.dir.ang!=null))return['작가 지시','「이 컷 수정」에서 정한 샷·앵글'];
    const ref=dbRefOf(p),w=[...(p.why?.shot||[]).slice(0,2),...(p.why?.ang||[]).slice(0,1)];return['DB · 규칙',[ref&&(ref.shot||ref.angle)?`닮은 DB 컷 ${[ref.shot,ref.angle].filter(Boolean).join(' · ')}`:'',...w].filter(Boolean).join(' · ')]}
  if(row==='light'){if(['nailight','naicolor'].some(picked)||(cutEdit(i,'naifx')||[]).length)return['직접 고름',''];return['작화','작화 단계 블록(조명·색감 줄)을 그대로 써요']}
  if(picked('naibg'))return['직접 고름',''];return (x.o.place||[]).length?['원문','씬 글에서 읽은 장소']:['기본','장소가 없어 흰 바탕']}
// 줄 요약에 보일 지금 값(키워드)
function planIcons(row,auto,i){return VIS.filter(g=>g.row===row).map(g=>{const v=cutEdit(i,g.f)||visNow(g,auto),o=v&&g.opts.find(x=>x[0]===v);return o?`<span class="pl-ic" title="${esc(g.lab+' · '+o[1])}">${esc(visShow(o))}</span>`:''}).join('')}
function planHtml(x,O,auto,busy){const i=x.i,o=x.o,rows=planSplit(x,[O.lead,O.prompt].filter(Boolean).join(', ')),chip=t=>`<code class="pl-t">${esc(t)}</code>`;
  const dropped=(o.read?.dropped||[]).map(d=>`${d.who||'?'} — ${d.tags.join(', ')} (${({neg:'안 함',try:'하려다 맒',cond:'가정',con:'대조 앞 절'})[d.why]||d.why})`);
  const chars=(O.chars||[]).filter(c=>c.prompt).map(c=>c.prompt);
  const end=Object.entries(cutEdit(i,'sdadd')||{}).filter(([,v])=>v).map(([,v])=>v).join(', ');
  const body={
    who:`${chars.length?`<p class="pl-line"><b>인물 프롬프트</b> ${chars.map(c=>chip(c.length>90?c.slice(0,90)+'…':c)).join(' ')}</p>`:''}${dropped.length?`<p class="pl-line pl-drop"><b>안 그림</b> ${esc(dropped.join(' / '))}</p>`:''}
      ${koBox(` data-kocut="${i}"`,'예: 뒷모습, 벚꽃, 바람에 날리는 머리','<option value="">프롬프트 끝</option>')}${end?`<p class="ko-end">붙인 태그: <code>${esc(end)}</code> <button type="button" class="link" data-naikoclr="${i}">지우기</button></p>`:''}`,
    screen:VIS.filter(g=>g.row==='screen').map(g=>visPicker(i,g,auto,busy)).join(''),
    light:(rows.style.length?`<p class="pl-line"><b>세계관 · 화풍</b> ${rows.style.map(chip).join(' ')}</p>`:'')+VIS.filter(g=>g.k==='light').map(g=>visPicker(i,g,auto,busy)).join('')+visFxPicker(i,auto,busy)+VIS.filter(g=>g.k==='color').map(g=>visPicker(i,g,auto,busy)).join(''),
    bg:`${(o.place||[]).length?`<p class="pl-line"><b>장소</b> ${(o.place||[]).map(chip).join(' ')}</p>`:''}${(o.props||[]).length?`<p class="pl-line"><b>소품</b> ${(o.props||[]).map(v=>chip(v.name)).join(' ')}</p>`:''}${VIS.filter(g=>g.k==='bg').map(g=>visPicker(i,g,auto,busy)).join('')}`};
  return `<section class="dw-plan" aria-label="${i+1}번 컷 그리기 전에 확인"><h4>그리기 전에 확인 <small>틀린 줄만 눌러 고쳐요</small></h4>
    ${PLAN_ROWS.map(([k,lab])=>{const [src,why]=planSrc(x,k),tags=rows[k];return dwDet(`${i}|pl|${k}`,`<b class="pl-k">${lab}</b><span class="pl-src" data-src="${esc(src)}"${why?` title="${esc(why)}"`:''}>${esc(src)}</span><span class="pl-sum">${planIcons(k,auto,i)}${tags.length?tags.slice(0,8).map(chip).join(''):'<small class="pl-none">없음</small>'}${tags.length>8?`<small>+${tags.length-8}</small>`:''}</span>`,`${why?`<p class="pl-why">${esc(why)}</p>`:''}${body[k]}`)}).join('')}
  </section>`}
