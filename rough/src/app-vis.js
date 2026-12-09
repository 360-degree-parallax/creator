// ---------- §244 컷 생성 — 그림으로 고르기(샷 · 앵글 · 몸 방향 · 시선 · 조명 · 효과 · 색감 · 배경 양)와 「그리기 전에 확인」 4줄 ----------
// 값은 NovelAI 태그 사전(nai-db.js nai)의 태그를 그대로 씀. 저장 칸은 예전 사전 고르기와 같음(naishot · naiang · naigaze · nailight · naicolor · naibg) + 새 칸 naidir · naifx
// 그림은 코드로 그린 작은 SVG(이미지 파일 없음). 같은 그림을 씬·편집에서도 쓸 수 있게 visIcon(그룹, 태그)로 꺼냄
const VSVG=(b,cls='')=>`<svg viewBox="0 0 48 48" width="40" height="40" class="vis${cls?' '+cls:''}" aria-hidden="true" focusable="false">${b}</svg>`;
// 정면 인물(머리 · 몸 · 팔 · 다리). s=크기, (x,y)=왼쪽 위
const vFig=(x=0,y=0,s=1)=>`<g class="vp" transform="translate(${x} ${y}) scale(${s})"><circle cx="24" cy="9" r="4.6"/><path d="M18.5 16.5q5.5-2.6 11 0l1 12.5h-13z"/><path d="M19 17.5l-3 10.5M29 17.5l3 10.5M21 29l-1 16M27 29l1 16"/></g>`;
// 옆에서 본 인물(앵글 그림)
const vSide=`<g class="vp"><circle cx="35" cy="15" r="3.6"/><path d="M35 19v13M35 32l-2 12M35 32l2 12M35 22l-3 7"/></g><path class="vg" d="M4 44h40"/>`;
const vCam=(x,y,tx=35,ty=22)=>`<path class="va vd" d="M${x} ${y}L${tx} ${ty}"/><rect class="va vfa" x="${x-3.5}" y="${y-2.5}" width="7" height="5" rx="1"/>`;
const vFrame=(x,y,w,h)=>`<rect class="va" x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5"/>`;
const vHead=(inner,hair)=>`<circle class="${hair?'vp vfh':'vp'}" cx="24" cy="24" r="13"/>${inner}`;
const vBall=(fill,extra='')=>`${extra}<ellipse class="vsh" cx="24" cy="44" rx="13" ry="2.4"/><circle cx="24" cy="25" r="15" fill="${fill}"/>`;
const vGrad=(id,stops,lin)=>`<defs>${lin?`<linearGradient id="${id}" x1="0" x2="1" y1="0" y2="0">`:`<radialGradient id="${id}" cx="0.35" cy="0.3" r="0.8">`}${stops.map(([o,c])=>`<stop offset="${o}" stop-color="${c}"/>`).join('')}${lin?'</linearGradient>':'</radialGradient>'}</defs>`;
const vSw=cs=>cs.map((c,k)=>`<rect x="${4+k*8}" y="14" width="8" height="20" fill="${c}"/>`).join('')+`<rect class="vg" x="4" y="14" width="40" height="20" fill="none"/>`;
const vRoom=lv=>`${vFrame(3,5,42,38).replace('class="va"','class="vg"')}${lv>0?'<path class="vg" d="M3 36h42"/>':''}${lv>1?'<rect class="vg" x="8" y="11" width="11" height="12"/>':''}${lv>2?'<path class="vg" d="M31 11h10M31 17h10M31 23h10M8 30h6M36 30v6"/><circle class="vg" cx="13.5" cy="17" r="2"/>':''}${vFig(13,7,0.62)}`;
// 그룹: [저장 칸, 이름, 고르기 [태그, 이름, 그림], 같은 뜻으로 보는 태그(자동값 찾기 · 바꿔 끼울 때 빼는 태그)]
const VIS=[
  {k:'shot',f:'naishot',lab:'샷',row:'screen',alias:{portrait:'bust shot','long shot':'wide shot','very wide shot':'wide shot'},opts:[
    ['extreme close-up','눈·입',VSVG(vFig()+vFrame(17.5,5,13,8))],
    ['close-up','얼굴',VSVG(vFig()+vFrame(15,2,18,15))],
    ['bust shot','가슴 위',VSVG(vFig()+vFrame(12,1.5,24,21))],
    ['upper body','허리 위',VSVG(vFig()+vFrame(9.5,1.5,29,29))],
    ['cowboy shot','무릎 위',VSVG(vFig()+vFrame(7.5,1.5,33,37))],
    ['full body','전신',VSVG(vFig()+vFrame(5.5,1,37,46))],
    ['wide shot','넓게',VSVG('<path class="vg" d="M3 38h42"/>'+vFig(16.5,17,0.45)+vFrame(2,4,44,40))]]},
  {k:'ang',f:'naiang',lab:'앵글',row:'screen',alias:{'from above':'high angle','top-down':"bird's-eye view",'from below':'low angle','dynamic angle':'dutch angle'},opts:[
    ['eye-level shot','눈높이',VSVG(vSide+vCam(8,15,35,15))],
    ['high angle','내려다봄',VSVG(vSide+vCam(8,5))],
    ["bird's-eye view",'바로 위',VSVG(vSide+vCam(35,3,35,12))],
    ['low angle','올려다봄',VSVG(vSide+vCam(8,38))],
    ["worm's-eye view",'바닥에서',VSVG(vSide+vCam(20,42,35,18))],
    ['dutch angle','기울임',VSVG(`<g transform="rotate(-14 24 24)">${vFig(6,4,0.8)}${vFrame(6,3,36,42)}</g>`)]]},
  {k:'dir',f:'naidir',lab:'몸 방향',row:'screen',alias:{profile:'from side','back view':'from behind'},opts:[
    ['from side','옆모습',VSVG(vHead('<path class="vp" d="M36.5 22l4.5 4-4.3 1.2"/><circle class="vfp" cx="31" cy="21" r="1.7"/><path class="vp" d="M30 31h4"/>'))],
    ['three quarter view','3/4',VSVG(vHead('<circle class="vfp" cx="25" cy="22" r="1.7"/><circle class="vfp" cx="32.5" cy="22" r="1.7"/><path class="vp" d="M30 25l1.5 3h-2M26 31h5"/>'))],
    ['from behind','뒷모습',VSVG(vHead('<path class="vp" d="M18 40l1 6M30 40l-1 6"/>',true))]]},
  {k:'gaze',f:'naigaze',lab:'시선',row:'screen',alias:{},opts:[
    ['looking at viewer','나를 봄',VSVG(vHead('<circle class="vp" cx="19" cy="22" r="3.6"/><circle class="vp" cx="29" cy="22" r="3.6"/><circle class="vfp" cx="19" cy="22" r="1.8"/><circle class="vfp" cx="29" cy="22" r="1.8"/><path class="vp" d="M21 30h6"/>'))],
    ['looking away','딴 곳',VSVG(vHead('<circle class="vp" cx="19" cy="22" r="3.6"/><circle class="vp" cx="29" cy="22" r="3.6"/><circle class="vfp" cx="21" cy="20.6" r="1.8"/><circle class="vfp" cx="31" cy="20.6" r="1.8"/><path class="vp" d="M21 30h6"/>')+'<path class="va" d="M40 14l6-4M46 10l-3.5-.2M46 10l-1 3.3"/>')],
    ['looking back','뒤돌아봄',VSVG(vHead('<circle class="vp" cx="17" cy="22" r="3.6"/><circle class="vp" cx="26" cy="22" r="3.6"/><circle class="vfp" cx="15.4" cy="22" r="1.8"/><circle class="vfp" cx="24.4" cy="22" r="1.8"/>',false)+'<path class="va" d="M44 30a14 14 0 0 1-12 12M32 42l3.2 1.5M32 42l1-3.3"/>')],
    ['eye contact','눈 맞춤',VSVG('<circle class="vp" cx="11" cy="24" r="8"/><circle class="vp" cx="37" cy="24" r="8"/><circle class="vfp" cx="15" cy="22" r="1.5"/><circle class="vfp" cx="33" cy="22" r="1.5"/><path class="va vd" d="M17.5 22h13"/>')]]},
  {k:'light',f:'nailight',lab:'조명',row:'light',alias:{},opts:[
    ['natural lighting','자연광',VSVG(vGrad('vl-n',[[0,'#ffffff'],[1,'#aeb8c4']])+vBall('url(#vl-n)'))],
    ['soft lighting','부드럽게',VSVG(vGrad('vl-s',[[0,'#ffffff'],[1,'#d6dce3']])+vBall('url(#vl-s)'))],
    ['dramatic lighting','극적인 명암',VSVG(vGrad('vl-d',[[0,'#f2f2f2'],[0.48,'#f2f2f2'],[0.52,'#1e2126'],[1,'#1e2126']],true)+vBall('url(#vl-d)'))],
    ['cinematic lighting','영화 조명',VSVG(vGrad('vl-c',[[0,'#ffd9a8'],[1,'#25385a']])+vBall('url(#vl-c)'))],
    ['backlighting','역광',VSVG(vBall('#2a2e35','<circle cx="24" cy="25" r="21" fill="#ffe7a0" opacity=".85"/>'))],
    ['rim lighting','테두리 빛',VSVG(vBall('#2a2e35')+'<path d="M30 11.5a15 15 0 0 1 0 27" fill="none" stroke="#fff1b8" stroke-width="2.4" stroke-linecap="round"/>')],
    ['sunset lighting','노을빛',VSVG(vGrad('vl-u',[[0,'#ffd27a'],[1,'#b9472a']])+vBall('url(#vl-u)'))],
    ['neon lighting','네온',VSVG(vGrad('vl-e',[[0,'#ff3fb4'],[1,'#3fd9ff']],true)+vBall('url(#vl-e)'))]]},
  {k:'color',f:'naicolor',lab:'색감',row:'light',alias:{},opts:[
    ['0.7::vibrant colors::, 1.3::soft colors::, 1.1::muted tones::','차분하게',VSVG(vSw(['#8a8f87','#a39b8b','#7d8a96','#b5a8a0','#6f7a72']))],
    ['1.4::vivid colors::, 1.2::rich colors::','쨍하게',VSVG(vSw(['#ff2d55','#ffcc00','#00c2ff','#34c759','#af52de']))],
    ['1.5::pastel colors::, -1.0::vibrant colors::, -1.0::high contrast::','파스텔',VSVG(vSw(['#ffc8d8','#fff0b3','#c9e8ff','#cfeec9','#e3d4ff']))]]},
  {k:'bg',f:'naibg',lab:'배경 양',row:'bg',alias:{'detailed background':'location',scenery:'location','white background':'simple background, white background'},opts:[
    ['transparent background, simple background, studio lighting, -2.0::detailed background::','없음',VSVG(vRoom(0))],
    ['simple background, white background','단순',VSVG(vRoom(1))],
    ['location','보통',VSVG(vRoom(2))],
    ['1.5::intricate background::, photo background, volumetric fog','자세히',VSVG(vRoom(3))]]},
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
const visIcon=(k,tag)=>{const g=VIS.find(x=>x.k===k);const o=g&&g.opts.find(x=>x[0]===tag);return o?o[2]:''};
const visLabel=(k,tag)=>{const g=VIS.find(x=>x.k===k);const o=g&&g.opts.find(x=>x[0]===tag);return o?o[1]:''};
const visDesc=tag=>((naiCat('샷').concat(naiCat('앵글'),naiCat('시선'),naiCat('조명·효과'),naiCat('색감 보정'),naiCat('배경'))).find(r=>r[1]===tag)||[])[2]||'';
// 한 그룹 고르기 줄: 자동(지금 값 점선) · 고른 값(파랑)
function visPicker(i,g,auto,busy){const cur=cutEdit(i,g.f)||'',now=visNow(g,auto);
  const btn=(v,lab,svg,tip)=>{const on=v===cur,au=!cur&&v&&v===now;return `<button type="button" class="vis-o${au?' auto':''}" role="radio" aria-checked="${on||(!cur&&!v)}" data-naivis="${i}" data-f="${g.f}" data-v="${esc(v)}" title="${esc(tip)}"${busy?' disabled':''}>${svg||'<span class="vis-a">자동</span>'}<span>${esc(lab)}${au?' <small>자동</small>':''}</span></button>`};
  return `<div class="vis-g" role="radiogroup" aria-label="${g.lab}"><b class="vis-h">${g.lab}</b><div class="vis-os">${btn('',now?(g.opts.find(o=>o[0]===now)||[])[1]||'':'정하지 않음','', '규칙·Claude·DB가 고른 값을 그대로 써요')}${g.opts.map(o=>btn(o[0],o[1],o[2],`${o[0]} — ${visDesc(o[0])||o[1]}`)).join('')}</div></div>`}
function visFxPicker(i,auto,busy){const fx=cutEdit(i,'naifx')||[],on=new Set(tagList(auto).map(nName));
  return `<div class="vis-g"><b class="vis-h">효과 <small>여러 개</small></b><div class="dw-chips vis-fx">${VIS_FX().map(r=>{const p=fx.includes(r[1]),a=!p&&on.has(nName(r[1]));return `<button type="button" class="dw-chip${a?' auto':''}" aria-pressed="${p}" data-naifx="${i}" data-v="${esc(r[1])}" title="${esc(r[1]+' — '+r[2])}"${busy?' disabled':''}>${esc(VIS_FX_KO[r[1]]||r[1])}${a?' <small>자동</small>':''}</button>`}).join('')}</div></div>`}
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
// 줄 요약에 보일 그림(지금 값)
function planIcons(row,auto,i){return VIS.filter(g=>g.row===row).map(g=>{const v=cutEdit(i,g.f)||visNow(g,auto);return v?`<span class="pl-ic" title="${esc(g.lab+' · '+visLabel(g.k,v))}">${g.opts.find(o=>o[0]===v)[2]}<small>${esc(visLabel(g.k,v))}</small></span>`:''}).join('')}
function planHtml(x,O,auto,busy){const i=x.i,o=x.o,rows=planSplit(x,O.prompt),chip=t=>`<code class="pl-t">${esc(t)}</code>`;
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
