
// ---------- §233 작화 단계(씬과 콘티 사이) — 블록 조립 · 레시피 · NovelAI 공통 세팅 ----------
// 작품 전체에 한 번 정하는 값만 여기. 컷마다 바뀌는 샷·앵글·시선·특수 구도는 콘티에 남음
// 블록 = 「NovelAI 태그」 사전(nai-db.js nai) 한 줄. 레인(줄) 순서 = 프롬프트에 붙는 순서(NovelAI 팁 「프롬 배치」: 앞 = 큰 틀, 뒤 = 세부)
// 색: 노랑 = 그림체 · 파랑 = 선·채색 · 주황 = 색·빛 · 흰색 = 분위기 · 동그라미 = 기능(강도·켜고 끄기)
const ART_LANES=[
  ['medium','매체','y',['매체(전반)','매체'],'종이·물감·디지털 같은 재료'],
  ['line','선화','b',['선화'],'선의 굵기·느낌'],
  ['shade','채색·명암','b',['채색·명암'],'칠하는 방식·그림자'],
  ['style','화풍','y',['화풍','디지털·레트로','레트로 느낌'],'그림 전체의 양식·시대'],
  ['mood','분위기','w',['장르·분위기','배경'],'장르·공기·배경 처리'],
  ['color','색감','o',['색감','색감 보정'],'색의 양·온도·대비'],
  ['light','조명·효과','o',['조명·효과'],'빛·렌즈·화면 효과'],
  ['body','눈·피부·체형','w',['눈·피부·체형'],'얼굴·눈 묘사·피부 질감·체형'],
  ['quality','퀄리티','w',['퀄리티'],'완성도·해상도 · 레시피를 골라도 남음'],  // §239
];
// 강도(§245): 블록을 누르면 슬라이더(-3 ~ 3, 0.05 간격) + 숫자 칸. 1 = 그대로, 음수 = 빼기. 묶음 태그(쉼표 · artist:)도 묶음 전체 강도로
const ART_WMIN=-3,ART_WMAX=3,ART_WSTEP=0.05;
const artWRound=v=>{v=Math.round((+v||0)*100)/100;return Object.is(v,-0)?0:v};
let ART_WED=null;  // 강도 창이 열린 블록 '줄|번호'(작가 태그 줄은 'b-artist|번호')
// 레시피(큰 덩어리) — 누르면 작은 블록으로 펼쳐짐. 「+ 섞기」는 지금 블록에 더함
const ART_RECIPES=[
  ['cel','셀화 웹툰','깔끔한 선 · 셀 채색 · 밝은 색','y',{line:['clean lines','lineart'],shade:['cell shading','anime coloring'],color:['colorful'],light:['soft lighting']}],
  ['water','수채 감성','수채 번짐 · 얇은 선 · 파스텔','o',{medium:['watercolor (medium)','faux traditional media'],line:['thin lines','soft edges'],shade:['watercolor edges','soft shading'],color:['pastel colors','pale color'],light:['soft lighting'],mood:['dreamy']}],
  ['drama','반실사 드라마','사실적 명암 · 차분한 색 · 영화 조명','b',{style:['realistic'],shade:['realistic shading','soft shading'],color:['muted color'],light:['cinematic lighting','depth of field'],body:['subsurface scattering, realistic skin texture, pores']}],
  ['retro','90년대 애니','애니 채색 · 바랜 색 · 필름 느낌','w',{style:['90s style','retro art'],shade:['anime shading','cell shading'],color:['muted color'],light:['film grain']}],
  ['ink','흑백 출판 만화','잉크 선 · 스크린톤 · 흑백','w',{line:['ink drawing','crosshatching'],shade:['screentones'],color:['monochrome','greyscale']}],
  ['noir','느와르 스릴러','짙은 그림자 · 높은 대비 · 거친 공기','b',{mood:['noir','gritty'],color:['high contrast','desaturated'],light:['dramatic shadows','rim lighting']}],
  ['fantasy','몽환 판타지','빛 번짐 · 무지갯빛 · 신비로움','o',{mood:['ethereal','dreamy'],color:['iridescent','pastel colors'],light:['bloom','god rays','glow']}],
];
// §239 기본 블록(사용자 기본 프롬의 화풍 · 퀄리티 · 마무리를 줄마다 나눔). 「a::t::」는 강도 a 블록
const artParse=x=>{const m=/^(-?[\d.]+)::([\s\S]+?)::$/.exec(String(x).trim());return m&&!/::/.test(m[2])?{t:m[2].trim(),w:+m[1]}:{t:String(x).trim(),w:1}};
const ART_DEF_B={style:['1.2::oekaki::','cartoonized'],shade:['2::flat color::','cell (anime)'],color:['0.7::desaturated::'],body:['beautiful face','detailed face','2::detailed eyes::'],
  quality:['commission','best illustration','incredibly absurdres','illustration','highres','highly detailed','ultra detailed','4k','-3::simple illustration::','masterpiece','best quality','very aesthetic']};
const artDefB=()=>Object.fromEntries(Object.entries(ART_DEF_B).map(([k,a])=>[k,a.map(artParse)]));
const ART_DEF={b:artDefB(),off:{},recipe:'',seed:null,v:2};
var ART=JSON.parse(JSON.stringify(ART_DEF));try{const o=JSON.parse(localStorage.getItem('rough-art')||'null');if(o){Object.assign(ART,o);
  if(!o.v){for(const [k,a] of Object.entries(artDefB())){const L=ART.b[k]||(ART.b[k]=[]);a.forEach(b=>{if(!L.some(x=>x.t===b.t))L.push(b)})}ART.v=2;localStorage.setItem('rough-art',JSON.stringify(ART))}}}catch(_){}
try{localStorage.removeItem('rough-art-base')}catch(_){}  // §236·§237 기본 화풍 · 퀄리티 · 마무리 칸은 블록 줄로 옮김
const saveArt=()=>{try{localStorage.setItem('rough-art',JSON.stringify(ART))}catch(_){}};
let ART_OPEN=null,ART_Q='';  // 열린 서랍(레인 id) · 서랍 찾기
const artRows=lane=>{const L=ART_LANES.find(l=>l[0]===lane);return L?(naiDB().nai?.tags||[]).filter(r=>L[3].includes(r[0])):[]};
const artDesc=t=>((naiDB().nai?.tags||[]).find(r=>r[1]===t)||[])[2]||'';
const artCanW=t=>!!String(t).trim()&&!/::/.test(t);  // 「::」가 든 겹친 묶음만 못 바꿈
const artFmt=b=>b.w===1||!artCanW(b.t)?b.t:`${b.w}::${b.t}::`;
// 작화 블록 → NovelAI 태그 한 줄(레인 순서 · 꺼진 레인 빼고)
function artTags(){return ART_LANES.filter(([id])=>!ART.off[id]).flatMap(([id])=>(ART.b[id]||[]).map(artFmt)).join(', ')}
// 한 번만: 예전 기본 작가 태그를 새 기본으로(§236)
try{if(!localStorage.getItem('rough-art-base-v')){localStorage.removeItem('rough-nai-artist');NAIARTIST=NAI_ARTIST_DEF;localStorage.setItem('rough-art-base-v','1')}}catch(_){}
const artClean=s=>String(s||'').trim().replace(/^,+|,+$/g,'').trim();
const artNames=s=>String(s||'').split(',').map(t=>t.trim().replace(/^-?[\d.]+::/,'').replace(/::$/,'').trim().toLowerCase()).filter(Boolean);
// 컷 프롬프트 앞(작가 태그 → 작화 블록 줄 순서, §239). 뒤(마무리)는 퀄리티 줄로 옮겨 비어 있음
function artHead(){return [NAIARTIST,artTags()].map(artClean).filter(Boolean).join(', ')}
function artEnd(){return ''}
// 컷 프롬프트(가운데)에서 앞·뒤에 이미 있는 태그와, 기본 화풍이 있으면 옛 화풍 태그 칸(NAISTYLE)을 뺌
function artMid(t){const have=new Set([...artNames(artHead()),...artNames(artEnd()),...(artTags()?artNames(NAISTYLE):[])]);
  return tagList(t).filter(x=>!have.has(naiTagName(x).toLowerCase())).join(', ')}
// NovelAI 프롬프트 한 줄: 앞 + 컷 + 뒤 (GPT에는 안 붙음)
function artWrap(t){return [artHead(),artClean(t),artEnd()].filter(Boolean).join(', ')}
function artAdd(lane,t,w=1){const a=ART.b[lane]||(ART.b[lane]=[]);if(!a.some(b=>b.t===t))a.push({t,w});ART.off[lane]=false;saveArt()}
function artApply(id,mix){const R=ART_RECIPES.find(r=>r[0]===id);if(!R)return;if(!mix){const q=ART.b.quality;ART.b=q?{quality:q}:{};ART.off={}}
  for(const [lane,ts] of Object.entries(R[4]))ts.forEach(t=>artAdd(lane,t));ART.recipe=mix&&ART.recipe&&ART.recipe!==id?`${ART.recipe}+${id}`:id;saveArt()}
const artRecipeName=()=>String(ART.recipe||'').split('+').map(k=>ART_RECIPES.find(r=>r[0]===k)?.[1]).filter(Boolean).join(' + ');
const artWLabel=w=>w===1?'':w===-1?'빼기':w<0?`빼기 ×${-w}`:`×${w}`;
const artWHtml=w=>w!==1?`<i class="art-w">${artWLabel(w)}</i>`:'';
function artBlock(lane,b,k,col){const wt=artCanW(b.t)?artWHtml(b.w):'',on=ART_WED===`${lane}|${k}`;
  return `<span class="art-blk art-${col}${b.w<0?' neg':''}" title="${esc(artDesc(b.t))}"><button type="button" class="art-bt" data-artw="${lane}" data-k="${k}" aria-expanded="${on}" title="강도 조절 · ${esc(artDesc(b.t))}"${artCanW(b.t)?'':' disabled'}>${esc(b.t)}${wt}</button><button type="button" class="art-x" data-artrm="${lane}" data-k="${k}" aria-label="${esc(b.t)} 빼기">×</button></span>`}
function artDrawer(lane){const L=ART_LANES.find(l=>l[0]===lane),have=new Set((ART.b[lane]||[]).map(b=>b.t)),q=ART_Q.trim().toLowerCase();
  const rows=artRows(lane).filter(r=>!q||r[1].toLowerCase().includes(q)||r[2].includes(q));
  return `<div class="art-drawer" role="group" aria-label="${esc(L[1])} 블록 고르기"><div class="art-dh"><b>${esc(L[1])}</b><small>${esc(L[4])} · ${rows.length}개</small><input type="search" data-artq data-lane="${lane}" placeholder="찾거나 직접 쓰기 · Enter로 넣기" enterkeyhint="done" value="${esc(ART_Q)}" aria-label="${esc(L[1])} 찾기"><button type="button" class="link" data-artclose>닫기</button></div>
    <div class="art-pool">${ART_Q.trim()&&!rows.some(r=>r[1].toLowerCase()===q)?`<button type="button" class="art-chip art-custom" data-artcustom="${lane}"><b>+ 「${esc(ART_Q.trim())}」 그대로 넣기</b><small>사전에 없는 태그도 적은 그대로 · Enter</small></button>`:''}${rows.map(r=>`<button type="button" class="art-chip art-${L[2]}${have.has(r[1])?' on':''}" data-artadd="${lane}" data-t="${esc(r[1])}" aria-pressed="${have.has(r[1])}"><b>${esc(r[1])}</b><small>${esc(r[2])}</small></button>`).join('')||(ART_Q.trim()?'':'<p class="hint">맞는 블록이 없어요</p>')}</div></div>`}
// §237 기본 프롬프트도 블록 조립 판 안에: 작가 태그 · 기본 화풍(위) → 작화 블록 8줄 → 퀄리티 → 〔컷〕 → 마무리(아래)
// 쉼표로 블록을 나누되 가중치 묶음 2::a,b:: 은 한 블록. 다시 붙일 때 ', '
function artSplit(s){const str=String(s||''),out=[];let cur='',g=false;
  for(let i=0;i<str.length;i++){if(str.startsWith('::',i)){const c=cur.trim();if(!g&&(c===''||/(^|,)\s*-?[\d.]+$/.test(c)))g=true;else if(g)g=false;cur+='::';i++;continue}
    if(str[i]===','&&!g){if(cur.trim())out.push(cur.trim());cur='';continue}cur+=str[i]}
  if(cur.trim())out.push(cur.trim());return out}
const ART_BASE_TOP=[['artist','작가 태그','y','그림체 · 맨 앞']];
const artBaseGet=()=>String(NAIARTIST||'');
function artBaseSet(k,v){NAIARTIST=v;try{localStorage.setItem('rough-nai-artist',v)}catch(_){}const na=$('#naiartist');if(na)na.value=v}
let ART_BEDIT=null;  // 글로 고치는 중인 줄(artist 또는 블록 줄 id)
function artBasePill(k,t,j,col){const b=artParse(t),can=artCanW(b.t),on=ART_WED===`b-${k}|${j}`;
  return `<span class="art-blk art-${col}${b.w<0?' neg':''}" title="${esc(t)}"><button type="button" class="art-bt" data-artw="b-${k}" data-k="${j}" aria-expanded="${on}" title="강도 조절"${can?'':' disabled'}>${esc(b.t)}${can?artWHtml(b.w):''}</button><button type="button" class="art-x" data-artbrm="${k}" data-k="${j}" aria-label="${esc(b.t)} 빼기">×</button></span>`}
// 강도 창: 블록 읽기 · 쓰기(작화 줄 = ART.b, 작가 태그 줄 = 글 한 줄)
function artWGet(lane,k){if(lane.startsWith('b-')){const x=artSplit(artBaseGet(lane.slice(2)))[k];return x==null?null:artParse(x)}return (ART.b[lane]||[])[k]||null}
function artWSet(lane,k,w){w=artWRound(Math.max(-10,Math.min(10,w)));
  if(lane.startsWith('b-')){const kk=lane.slice(2),a=artSplit(artBaseGet(kk));if(a[k]==null)return;a[k]=artFmt({...artParse(a[k]),w});artBaseSet(kk,a.join(', '))}
  else{const b=(ART.b[lane]||[])[k];if(!b)return;b.w=w;saveArt()}return w}
function artWed(lane,k){const b=artWGet(lane,k);if(!b)return '';const w=b.w,r=Math.max(ART_WMIN,Math.min(ART_WMAX,w));
  return `<div class="art-wed" role="group" aria-label="${esc(b.t)} 강도"><b class="art-wt">${esc(b.t)}</b><input type="range" min="${ART_WMIN}" max="${ART_WMAX}" step="${ART_WSTEP}" value="${r}" data-artwr="${lane}" data-k="${k}" aria-label="${esc(b.t)} 강도 슬라이더"><input type="number" min="-10" max="10" step="${ART_WSTEP}" value="${w}" data-artwn="${lane}" data-k="${k}" inputmode="decimal" aria-label="${esc(b.t)} 강도 숫자"><button type="button" class="link" data-artw1="${lane}" data-k="${k}"${w===1?' disabled':''}>1로</button><button type="button" class="link" data-artwclose>닫기</button><small>1 = 그대로 · 1보다 크면 강하게 · 0~1은 약하게 · 음수는 빼기</small></div>`}
const artWedFor=lane=>{if(!ART_WED)return '';const [l,k]=ART_WED.split('|');return l===lane?artWed(l,+k):''};
// 슬라이더를 끄는 동안은 판 전체를 다시 그리지 않고 블록 글자 · 프롬프트만
function artWLive(lane,k,w,from){const r=$(`#artboard [data-artwr="${lane}"][data-k="${k}"]`),n=$(`#artboard [data-artwn="${lane}"][data-k="${k}"]`);
  if(r&&from!=='r')r.value=Math.max(ART_WMIN,Math.min(ART_WMAX,w));if(n&&from!=='n')n.value=w;
  const one=$(`#artboard [data-artw1="${lane}"][data-k="${k}"]`);if(one)one.disabled=w===1;
  const bt=$(`#artboard .art-bt[data-artw="${lane}"][data-k="${k}"]`);if(bt){bt.querySelector('.art-w')?.remove();if(w!==1)bt.insertAdjacentHTML('beforeend',artWHtml(w));bt.closest('.art-blk')?.classList.toggle('neg',w<0)}
  const c=$('#artboard .art-code');if(c)c.textContent=artWrap('〔캐릭터·동작 프롬프트〕')}
function artBaseLane([k,name,col,sub]){const ed=ART_BEDIT===k,toks=artSplit(artBaseGet(k));
  return `<div class="art-lane art-blane" data-lane="b-${k}"><div class="art-lh"><span class="art-dot art-${col} art-fix" title="기본 프롬프트">기본</span><span class="art-ln"><b>${esc(name)}</b><small>${esc(sub)}</small></span></div>
    <div class="art-row">${ed?`<textarea data-artbase="${k}" rows="3" spellcheck="false" aria-label="${esc(name)}">${esc(artBaseGet(k))}</textarea>`:toks.map((t,j)=>artBasePill(k,t,j,col)).join('')+`<input class="art-badd" data-artbadd="${k}" placeholder="+ ${esc(name)} (쓰고 Enter)" aria-label="${esc(name)} 더하기" spellcheck="false">`}<button type="button" class="link art-bedit" data-artbedit="${k}">${ed?'완료':'글로 고치기'}</button></div>${ed?'':artWedFor('b-'+k)}</div>`}
const artCutSlot=()=>`<div class="art-lane art-cutslot"><div class="art-lh"><span class="art-dot art-fix">컷</span><span class="art-ln"><b>캐릭터 · 동작</b><small>컷마다</small></span></div><div class="art-row"><span class="art-slot">컷마다 들어가요 · 작화에선 생략</span></div></div>`;
// + 서랍에서 직접 쓰기(§238): 사전에 똑같은 태그가 있으면 그것, 없으면 적은 그대로 블록. 쉼표로 여러 개
function artTypeAdd(lane){const v=ART_Q.trim();if(!lane||!v)return;const rows=artRows(lane);
  artLaneAdd(lane,v);ART_Q='';renderArt();setTimeout(()=>$('#artboard [data-artq]')?.focus(),0)}
// 쉼표로 나눠 블록으로(가중치 묶음은 하나). 사전에 똑같은 태그가 있으면 그 이름
function artLaneAdd(lane,v){const rows=artRows(lane);for(const x of artSplit(v)){const b=artParse(x),hit=rows.find(r=>r[1].toLowerCase()===b.t.toLowerCase());artAdd(lane,hit?hit[1]:b.t,b.w)}ART.recipe='';saveArt()}
// NovelAI 길이 경고(§242): 보낼 프롬프트가 한도(약 512토큰)의 90%를 넘으면 알림 · 1분에 한 번만
if(window.RoughNaiApi)RoughNaiApi.onLong=(n,lim)=>{const A=RoughNaiApi.onLong;if(Date.now()-(A.t||0)<60000)return;A.t=Date.now();setTimeout(()=>toast(`NovelAI 프롬프트가 길어요 · 어림 ${n} / ${lim}토큰 · 넘친 뒤쪽(컷 내용)은 NovelAI가 읽지 않아요 · 작화 블록이나 작가 태그를 줄여 보세요`,4600))};
// 작화 부분만의 길이 어림 → 컷 글에 남는 자리
function artTokNote(){const A=window.RoughNaiApi;if(!A?.tokens)return '';const n=A.tokens(artWrap('')),lim=A.TOKEN_LIMIT,left=lim-n;return ` · <span class="art-tok${left<200?' warn':''}" title="NovelAI는 기본 + 캐릭터 프롬프트를 합쳐 약 ${lim}토큰까지만 읽어요 · 글자 수로 센 어림값">작화 부분 어림 ${n}토큰 · 컷 글 자리 약 ${Math.max(0,left)}</span>`}
function renderArt(){const el=$('#artboard');if(!el)return;const tags=artTags(),tail=artWrap('〔캐릭터·동작 프롬프트〕'),n=ART_LANES.reduce((a,[id])=>a+(ART.b[id]||[]).length,0);
  const rec=ART_RECIPES.map(([id,name,sub,col])=>{const on=String(ART.recipe||'').split('+').includes(id);return `<div class="art-rec art-${col}${on?' on':''}"><button type="button" class="art-rmain" data-artrec="${id}" aria-pressed="${on}"><b>${esc(name)}</b><small>${esc(sub)}</small></button><button type="button" class="art-rmix" data-artmix="${id}" title="지금 블록에 더하기">+ 섞기</button></div>`}).join('');
  const lanes=ART_LANES.map(([id,name,col,,sub])=>{const bs=ART.b[id]||[],off=!!ART.off[id];
    return `<div class="art-lane${off?' off':''}${ART_OPEN===id?' open':''}" data-lane="${id}"><div class="art-lh"><button type="button" class="art-dot art-${col}" data-arttog="${id}" aria-pressed="${!off}" title="${off?'이 줄 켜기':'이 줄 끄기(블록은 남음)'}">${off?'':'✓'}</button><span class="art-ln"><b>${esc(name)}</b><small>${esc(sub)}</small></span></div>
      <div class="art-row">${ART_BEDIT===id?`<textarea data-artlanetxt="${id}" rows="2" spellcheck="false" aria-label="${esc(name)} 글로 고치기">${esc(bs.map(artFmt).join(', '))}</textarea>`:bs.map((b,k)=>artBlock(id,b,k,col)).join('')+`<button type="button" class="art-add art-${col}" data-artopen="${id}" aria-expanded="${ART_OPEN===id}" title="사전에서 고르기 · 직접 쓰기">+</button><input class="art-badd" data-artbadd="${id}" placeholder="${esc(name)} 쓰고 Enter" aria-label="${esc(name)} 더하기" spellcheck="false">`}<button type="button" class="link art-bedit" data-artbedit="${id}">${ART_BEDIT===id?'완료':'글로 고치기'}</button></div>${ART_BEDIT===id?'':artWedFor(id)}${ART_OPEN===id?artDrawer(id):''}</div>`}).join('');
  const pv=IMG.artprev;
  el.innerHTML=`<section class="art-sec"><div class="art-sh"><h2><i class="art-num">1</i>레시피로 시작</h2><span>누르면 블록으로 펼쳐져요 · 「+ 섞기」는 지금 블록에 더해요</span></div><div class="art-recs">${rec}</div></section>
    <section class="art-sec art-board"><div class="art-sh"><h2><i class="art-num">2</i>블록 조립</h2><span>위에서 아래 순서로 붙어요 · ×로 빼기 · 「+」로 고르기 · 칸에 쓰고 Enter로 더하기 · 블록을 누르면 강도 슬라이더 · 동그라미로 줄 끄기</span><span class="grow"></span><button type="button" class="link" data-artbasereset>기본 프롬 처음 값으로</button></div>
      <div class="art-lanes">${ART_BASE_TOP.map(artBaseLane).join('')}${lanes}${artCutSlot()}</div>
      <div class="art-out"><div class="art-oh"><b>작화 프롬프트</b><small>작가 태그 → ${n}개 블록${ART.recipe?` · ${esc(artRecipeName())}`:''} · NovelAI 컷 ②③ · 캐릭터 시트 · 인페인트에 붙어요(GPT에는 안 붙음)${artTokNote()}</small><span class="grow"></span><button type="button" class="link" data-artcopy${tail?'':' disabled'}>복사</button><button type="button" class="link" data-artclear${n?'':' disabled'}>블록 비우기</button></div><code class="art-code">${esc(tail)||'<span class="hint">블록을 붙이거나 레시피를 고르세요</span>'}</code></div></section>
    <section class="art-sec art-test"><div class="art-sh"><h2><i class="art-num">3</i>시험 그림</h2><span>같은 시드 · 같은 장면으로 한 장(Opus 무료 크기) — 블록을 바꾼 뒤 다시 그려 비교</span></div>
      <div class="art-tbox"><div class="art-timg">${pv?`<img src="${pv.src}" alt="작화 시험 그림">`:'<span>아직 없어요</span>'}</div><div class="art-tside"><p class="hint">장면: <code>${esc(ART_TEST_SCENE)}</code></p><label class="ce-chk"><input type="checkbox" data-artseedlock${ART.seed!=null?' checked':''}> 시드 고정${ART.seed!=null?` <small>${ART.seed}</small>`:''}</label>${naiBusyBtn('artprev','시험 그림 그리기 · Opus 무료','data-arttest data-naigenkey="artprev"')}${pv?.prompt?`<details class="art-tp"><summary>그린 프롬프트</summary><code>${esc(pv.prompt)}</code></details>`:''}</div></div></section>`}
const ART_TEST_SCENE='1girl, solo, upper body, looking at viewer, street, daytime';
async function artTest(){const seed=ART.seed!=null?ART.seed:Math.floor(Math.random()*4294967288),prompt=withArtist(ART_TEST_SCENE);
  const O={prompt:ART_TEST_SCENE,head:artHead(),tail:artEnd(),negative:'',width:832,height:1216,exact:true,steps:Math.min(28,+NAICOM.steps||28),scale:+NAICOM.cfg||5,rescale:+NAICOM.rescale||0,sampler:NAICOM.sampler,noise:NAICOM.noise,seed};
  if(NAICOM.quality==='arca'){const Q=naiDB().nai?.presets||{};O.quality=false;O.ucPreset=false;O.prompt=[O.prompt,Q.pos].filter(Boolean).join(', ');O.negative=Q.neg||''}
  await naiRun('artprev',O,async f=>{const src=await new Promise(ok=>{const r=new FileReader();r.onload=()=>ok(r.result);r.readAsDataURL(f)});IMG.artprev={id:'artprev',kind:'artprev',src,prompt,seed};try{idb.put(IMG.artprev)}catch(_){}if(ART.seed!=null)ART.seed=seed;saveArt();renderArt()});renderArt()}
// 화면: 머리 → 보드(#artboard) → 화풍 태그·그림체(옛 작화 설정 카드) → NovelAI 공통 세팅
function artMount(){const v=$('#v-art');if(!v||v._m)return;v._m=1;
  v.addEventListener('click',e=>{const t=e.target;let d;
    if((d=t.closest('[data-artrec]'))){ART_WED=null;artApply(d.dataset.artrec,false);renderArt();toast(`「${ART_RECIPES.find(r=>r[0]===d.dataset.artrec)[1]}」 블록으로 펼쳤어요`);return}
    if((d=t.closest('[data-artmix]'))){ART_WED=null;artApply(d.dataset.artmix,true);renderArt();toast('지금 블록에 섞었어요');return}
    if((d=t.closest('[data-artopen]'))){ART_OPEN=ART_OPEN===d.dataset.artopen?null:d.dataset.artopen;ART_Q='';renderArt();setTimeout(()=>$('#artboard [data-artq]')?.focus(),0);return}
    if((d=t.closest('[data-artcustom]'))){artTypeAdd(d.dataset.artcustom);return}
    if(t.closest('[data-artclose]')){ART_OPEN=null;renderArt();return}
    if((d=t.closest('[data-artadd]'))){const L=d.dataset.artadd,tt=d.dataset.t,a=ART.b[L]||[],k=a.findIndex(b=>b.t===tt);if(k>=0)a.splice(k,1);else artAdd(L,tt);ART.recipe='';saveArt();renderArt();return}
    if((d=t.closest('[data-artrm]'))){ART_WED=null;(ART.b[d.dataset.artrm]||[]).splice(+d.dataset.k,1);ART.recipe='';saveArt();renderArt();return}
    if((d=t.closest('[data-artw1]'))){const L=d.dataset.artw1,k=+d.dataset.k;artWSet(L,k,1);artWLive(L,k,1);return}
    if(t.closest('[data-artwclose]')){ART_WED=null;renderArt();return}
    if((d=t.closest('[data-artw]'))){const key=`${d.dataset.artw}|${d.dataset.k}`;ART_WED=ART_WED===key?null:key;renderArt();if(ART_WED)setTimeout(()=>$(`#artboard [data-artwn="${d.dataset.artw}"][data-k="${d.dataset.k}"]`)?.focus(),0);return}
    if((d=t.closest('[data-arttog]'))){ART.off[d.dataset.arttog]=!ART.off[d.dataset.arttog];saveArt();renderArt();return}
    if((d=t.closest('[data-artbrm]'))){ART_WED=null;const k=d.dataset.artbrm,a=artSplit(artBaseGet(k));a.splice(+d.dataset.k,1);artBaseSet(k,a.join(', '));renderArt();return}
    if((d=t.closest('[data-artbedit]'))){const k=d.dataset.artbedit;ART_WED=null;ART_BEDIT=ART_BEDIT===k?null:k;ART_OPEN=null;renderArt();if(ART_BEDIT)setTimeout(()=>$(`#artboard [data-artbase="${k}"],#artboard [data-artlanetxt="${k}"]`)?.focus(),0);return}
    if(t.closest('[data-artcopy]')){copyText(artWrap('〔캐릭터·동작 프롬프트〕'));return}
    if(t.closest('[data-artbasereset]')){ART_WED=null;ART.b=artDefB();ART.off={};ART.recipe='';NAIARTIST=NAI_ARTIST_DEF;ART_BEDIT=null;try{localStorage.removeItem('rough-nai-artist')}catch(_){}const na=$('#naiartist');if(na)na.value=NAIARTIST;saveArt();renderArt();toast('기본 프롬프트를 처음 값으로 돌렸어요');return}
    if(t.closest('[data-artclear]')){ART_WED=null;ART.b={};ART.off={};ART.recipe='';saveArt();renderArt();toast('블록을 모두 비웠어요');return}
    if(t.closest('[data-arttest]')){artTest();return}
    if(t.closest('[data-naicomreset]')){NAICOM={...NAI_COM_DEF};saveNaiCom();artCom();toast('NovelAI 공통 세팅을 기본값으로 돌렸어요');return}});
  v.addEventListener('keydown',e=>{const t=e.target;if(e.key==='Escape'&&ART_WED&&t.closest('.art-wed,.art-bt')){e.preventDefault();const [L,k]=ART_WED.split('|');ART_WED=null;renderArt();$(`#artboard .art-bt[data-artw="${L}"][data-k="${k}"]`)?.focus();return}
  if(e.key==='Enter'&&t.matches('[data-artwn]')){e.preventDefault();ART_WED=null;renderArt();return}
  if(e.key==='Enter'&&!e.isComposing&&t.matches('[data-artq]')&&t.value.trim()){e.preventDefault();artTypeAdd(t.dataset.lane);return}if(e.key==='Enter'&&!e.isComposing&&t.matches('[data-artbadd]')&&t.value.trim()){e.preventDefault();const k=t.dataset.artbadd;if(k==='artist')artBaseSet(k,[...artSplit(artBaseGet(k)),...artSplit(t.value)].join(', '));else artLaneAdd(k,t.value);renderArt();$(`#artboard [data-artbadd="${k}"]`)?.focus()}});
  v.addEventListener('input',e=>{const wr=e.target.closest('[data-artwr],[data-artwn]');if(wr){const isR=wr.matches('[data-artwr]'),L=isR?wr.dataset.artwr:wr.dataset.artwn,k=+wr.dataset.k;if(wr.value===''||isNaN(+wr.value))return;const w=artWSet(L,k,+wr.value);if(w!=null)artWLive(L,k,w,isR?'r':'n');return}
    const lt=e.target.closest('[data-artlanetxt]');if(lt){ART.b[lt.dataset.artlanetxt]=artSplit(lt.value).map(artParse);ART.recipe='';saveArt()}
    const bt=lt||e.target.closest('[data-artbase]');if(bt){if(!lt)artBaseSet('artist',bt.value);
      clearTimeout(window._artb);window._artb=setTimeout(()=>{const c=$('#artboard .art-code');if(c)c.textContent=artWrap('〔캐릭터·동작 프롬프트〕')},200);return}
    if(e.target.matches('[data-artq]')){ART_Q=e.target.value;const pos=e.target.selectionStart;renderArt();const q=$('#artboard [data-artq]');if(q){q.focus();q.setSelectionRange(pos,pos)}}});
  v.addEventListener('change',e=>{const t=e.target;
    if(t.matches('[data-artseedlock]')){ART.seed=t.checked?(IMG.artprev?.seed??Math.floor(Math.random()*4294967288)):null;saveArt();renderArt();return}
    if(t.matches('[data-naicom]')){const k=t.dataset.naicom,num=typeof NAI_COM_DEF[k]==='number';NAICOM[k]=num?(+t.value||NAI_COM_DEF[k]):t.value;saveNaiCom();artCom();return}})}
function artCom(){const el=$('#artcom');if(el)el.innerHTML=naiComHtml()}
function showArt(){artMount();renderArt();artCom()}
// 예전 기능이 남긴 값 정리(§233): SD 시절 컷 값(sd… · 한글 태그 sdadd만 씀) · 브라우저에 남은 블록 선택 · 저장된 스케치(app-core에서 지움)
(function artCleanup(){try{localStorage.removeItem('rough-sd-base')}catch(_){}let n=0;
  for(const sc of SCENES||[])for(const ed of sc.pageEdits||[]){if(!ed)continue;for(const k of Object.keys(ed))if(/^sd/.test(k)&&k!=='sdadd'){delete ed[k];n++}}
  if(n)saveScenes()})();
