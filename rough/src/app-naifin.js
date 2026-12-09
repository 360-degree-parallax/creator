
// ---------- §225 · §227 콘티 그림 작업 — NovelAI로 ② 초안 · ③ 완성 ----------
// ② 초안: NovelAI가 컷 프롬프트로 바로 그림(txt2img) · ③ 완성: ② 초안을 바탕으로 낮은 세기로 한 번 더 다듬음(img2img). 같은 프롬프트·시드 (§228 ① 레퍼런스 없앰)
// Claude 추론·표정 블록·톤 보정·한글 태그·세기·결과 보고 조절하기는 두 단계가 같은 값을 씀
// NovelAI 쪽 값은 SD 사전 「NovelAI 태그」·「NovelAI 팁」(nai-db.js nai, §212)에서: 샷·앵글·시선·조명·색감·배경 고르기, 그림 비율 팁, 퀄리티 프리셋, 오류 대처
const NAI_COM_DEF={steps:28,cfg:5,rescale:0,sampler:'Euler Ancestral',noise:'karras',size:'free',quality:'nai',keepseed:'char'};
// §234 인물 유지(유료 캐릭터 참고 없이): NovelAI 팁 「캐릭터 유지(레퍼런스 없이)」 — 같은 인물이 주인공인 컷은 앞 컷 시드를 이어 씀
// §234 러프 구도: 러프 원고에서 잘라 온 그림(IMG.rough)이 있으면 ② 초안을 그 그림에서 높은 세기로(구도만 따르고 거의 새로 그림)
const NAI_ROUGH_STR=0.75;
const naiMainOf=x=>x.o.who||(x.o.layerCast||[])[0]?.name||'';
function naiCharSeed(i,x){if(NAICOM.keepseed==='off')return null;const who=naiMainOf(x);if(!who)return null;const L=naiCuts();let best=null,bd=1e9;
  for(const y of L){if(y.i===i||naiMainOf(y)!==who)continue;const sd=cutEdit(y.i,'naiseed');if(sd==null)continue;const d=y.i<i?i-y.i:(i+L.length)-y.i;if(d<bd){bd=d;best={seed:+sd,from:y.i}}}return best}
const naiRoughOf=i=>IMG.rough[roughId(SCENES[SCUR].id,i)]||null;
var NAICOM={...NAI_COM_DEF};try{Object.assign(NAICOM,JSON.parse(localStorage.getItem('rough-nai-com')||'{}'))}catch(_){}
const saveNaiCom=()=>{const d={};for(const k in NAICOM)if(NAICOM[k]!==NAI_COM_DEF[k])d[k]=NAICOM[k];try{localStorage.setItem('rough-nai-com',JSON.stringify(d))}catch(_){}};
const NDB=()=>naiDB().nai||{};
const naiCat=cat=>(NDB().tags||[]).filter(r=>r[0]===cat);
const naiTip=(a,b)=>((NDB().tips||[]).find(t=>t[0]===a&&t[1].startsWith(b))||[])[2]||'';
// 사전에서 고르는 칸: [저장 칸, 이름, 사전 분류, 같은 분류 태그는 바꿔 끼움]
const NAI_PICK=[['naishot','샷','샷',true],['naiang','앵글','앵글',true],['naigaze','시선','시선',true],['nailight','조명','조명·효과',false],['naicolor','색감','색감 보정',false],['naibg','배경','배경',false]];
// 결과 보고 조절하기(「NovelAI 팁」 오류 대처 · 색감 보정 · 기본 설정): [키, 증상, 하는 일, 바꾸는 값, 반대 키]
const NAI_FIX=[
  ['near','완성이 초안과 너무 달라요','③ 세기 −0.1',{str:-0.1},'far'],
  ['far','완성이 초안과 거의 같아요','③ 세기 +0.1',{str:0.1},'near'],
  ['loud','색이 너무 쨍해요','색감 낮춤 · Rescale +0.2',{pos:'0.7::vibrant colors::, 1.3::soft colors::, 1.1::muted tones::',rescale:0.2},'dull'],
  ['dull','색이 탁해요','1.4::vivid colors:: · 1.2::rich colors::',{pos:'1.4::vivid colors::, 1.2::rich colors::'},'loud'],
  ['extra','인물이 하나 더 생겨요','solo focus · 네거티브 multiple girls',{pos:'solo, 1.2::solo focus::',neg:'multiple girls, multiple boys, extra girls'}],
  ['hand','손·팔다리가 이상해요','detailed hands · 네거티브 bad hands',{pos:'detailed hands, anatomically correct',neg:'bad hands, extra digits, amputee'}],
  ['persp','원근이 어색해요','perspective · 네거티브 bad perspective',{pos:'perspective',neg:'bad perspective'}],
  ['ghost','유령처럼 투명해요','solid skin, opaque',{pos:'solid skin, opaque',negRm:['translucent']}],
  ['bleed','배경색이 인물에 묻어요','simple background · 배경은 인페인트로',{pos:'simple background, white background',posRm:['detailed background','scenery']}],
  ['weak','프롬을 덜 따라요','Prompt Guidance +1',{cfg:1},'burn'],
  ['burn','색이 깨지고 과포화돼요','Prompt Guidance −1 · Rescale +0.2',{cfg:-1,rescale:0.2},'weak'],
];
const NAI_FIN_LV={final:[0.3,0.5]},NAI_FINAL_STR=0.4;  // final = ③ 완성(② 초안을 다듬는 세기)
const naiFixOf=i=>cutEdit(i,'naifix')||[];
// Opus 무료 크기: 비율 그대로 1024×1024 픽셀 안(64 배수)
function naiFreeSize(w,h){const k=Math.sqrt(1048576/(w*h)),f=v=>Math.max(64,Math.floor(v*k/64)*64);return[f(w),f(h)]}
const naiRatio=x=>{const r=x.o.size.w/x.o.size.h;return r<0.8?'세로':r>1.25?'가로':'정사각'};
function naiFinOpts(x,stage){const i=x.i,fromD=stage==='final'&&!!dImg(x.i,'draft'),o=x.o,opts=draftOpts(x),notes=[],fix=naiFixOf(i),F=NAI_FIX.filter(f=>fix.includes(f[0])).map(f=>f[3]),cast=(o.layerCast||[]).length;
  let P=tagList(opts.prompt),N=tagList(String(opts.negative||'').replace(/\n/g,','));
  const add=(arr,s)=>naiUniq([...arr,...tagList(s)]),rm=(arr,names)=>arr.filter(t=>!names.includes(nName(t)));
  for(const [f,,cat,swap] of NAI_PICK){const v=cutEdit(i,f);if(!v)continue;if(swap)P=rm(P,naiCat(cat).map(r=>nName(r[1])));P=add(P,v)}
  const ko=Object.values(cutEdit(i,'sdadd')||{}).filter(Boolean).join(', ');if(ko)P=naiUniq([...P,...naiFromSd(ko)]);  // 한글 태그
  if(naiRatio(x)==='가로'&&cast===1&&!fix.includes('extra')){P=add(P,'solo');N=add(N,'multiple girls, multiple boys');notes.push('가로 그림에 인물 하나 — solo · 네거티브 multiple girls를 붙였어요(NovelAI 팁 「그림 비율」)')}
  for(const g of F){if(g.posRm)P=rm(P,g.posRm);if(g.negRm)N=rm(N,g.negRm);if(g.pos)P=add(P,g.pos);if(g.neg)N=add(N,g.neg)}
  if(NAICOM.quality==='arca'){const Q=NDB().presets||{};opts.quality=false;opts.ucPreset=false;P=add(P,Q.pos||'');N=naiUniq([...tagList(Q.neg||''),...N])}
  opts.prompt=P.join(', ');opts.negative=N.join(', ');
  const st=cutEdit(i,'naifstr'),ds=F.reduce((a,g)=>a+(g.str||0),0);if(fromD)opts.strength=Math.min(0.95,Math.max(0.1,+((st!=null?+st:NAI_FINAL_STR)+ds).toFixed(2)));else delete opts.strength;opts.fromD=fromD;
  opts.steps=+NAICOM.steps||28;opts.scale=Math.max(1,(+NAICOM.cfg||5)+F.reduce((a,g)=>a+(g.cfg||0),0));opts.rescale=Math.min(1,(+NAICOM.rescale||0)+F.reduce((a,g)=>a+(g.rescale||0),0));opts.sampler=NAICOM.sampler;opts.noise=NAICOM.noise;
  if(NAICOM.size==='free'){const[w,h]=naiFreeSize(...draftDim(x));opts.width=w;opts.height=h;opts.exact=true}
  const seed=cutEdit(i,'naiseed');if(cutEdit(i,'naiseedlock')&&seed!=null)opts.seed=+seed;else delete opts.seed;
  opts.notes=notes;return opts}
function naiFinSize(O){return window.RoughNaiApi?(()=>{const p=RoughNaiApi.payload({...O,image:undefined}).parameters;return[p.width,p.height]})():[O.width,O.height]}
// stage: 'draft'(② 초안, 컷 프롬프트로 바로 · txt2img) · 'final'(③ 완성, ②를 바탕으로 · img2img)
async function naiFin(i,noInfer,stage='final'){const dr=stage==='final'&&dImg(i,'draft');if(stage==='final'&&!dr){toast('먼저 이 컷 「② 초안 만들기」를 눌러 주세요');return false}
  if(!noInfer){const ok=await drawInfer(()=>naiFin(i,false,stage));if(!ok&&DW_INFER_FAIL!==drawSig())return false}
  const x=naiCuts()[i];if(!x)return false;if(stage==='draft')DW_ADJ.delete(i);const O=naiFinOpts(x,stage),[w,h]=naiFinSize(O);delete O.notes;delete O.fromD;
  const rg=stage==='draft'&&cutEdit(i,'nairough')?naiRoughOf(i):null;
  if(dr)O.image=await imgBase(dr.src,w,h);else if(rg){O.image=await imgBase(rg.src,w,h);O.strength=NAI_ROUGH_STR}else delete O.image;O.refs=window.RoughNaiApi?await Promise.all(cutRefNames(x.o).map(n=>RoughNaiApi.refImage(IMG.char[n].src))).catch(()=>[]):[];
  // ③은 ② 초안과 같은 시드(시드 고정을 안 켰어도) — 모양이 덜 바뀌게
  const ds=cutEdit(i,'naiseed'),cs=stage==='draft'&&O.seed==null?naiCharSeed(i,x):null,seed=O.seed??(dr&&ds!=null?+ds:cs?cs.seed:Math.floor(Math.random()*4294967288));O.seed=seed;let ok=false;  // 같은 인물 컷 시드 이어 쓰기(§234)
  const run=naiRun(`${stage==='draft'?'draft':'fin'}:${i}`,O,async f=>{setCutEdit(i,'naiseed',seed);await drawAttach(f,`${i}|${stage}`);ok=true});if(VIEW==='layout')renderConti();await run;if(VIEW==='layout')renderConti();return ok}
async function naiFinAll(stage='final'){const todo=naiCuts().filter(x=>stage==='draft'?!dImg(x.i,'draft')&&!dImg(x.i,'final'):dImg(x.i,'draft')&&!dImg(x.i,'final')).map(x=>x.i);
  const t=stage==='draft'?'모든 컷 초안':'모든 컷 완성';if(!todo.length){toast(stage==='draft'?'초안이 없는 컷이 없어요':'초안이 있고 완성이 없는 컷이 없어요');return}
  if(RUN_ALL.nai)return;const ok=await drawInfer(()=>naiFinAll(stage));if(!ok&&DW_INFER_FAIL!==drawSig())return;
  RUN_ALL.nai={k:0,n:todo.length,t};try{for(const i of todo){RUN_ALL.nai.cur=i;renderConti();if(!(await naiFin(i,true,stage)))break;RUN_ALL.nai.k++}}finally{RUN_ALL.nai=null;renderConti()}}  // NovelAI는 한 번에 하나 — 차례로, 실패하면 멈춤
// 결과 보고 조절하기 · 바로 다시: 완성이 있으면 ③, 없으면 ②
const naiLastStage=i=>dImg(i,'final')?'final':'draft';
// NovelAI 공통 세팅(작화 단계, §233) — 「NovelAI 팁」 기본 설정을 설명으로
function naiComHtml(){const C=NAICOM,opt=(v,t,cur)=>`<option value="${v}"${String(v)===String(cur)?' selected':''}>${esc(t)}</option>`,tip=k=>esc(naiTip('기본 설정',k));
  return `<div class="dw-com">
    <label title="${tip('Steps')}"><span>Steps</span><input data-naicom="steps" type="number" min="1" max="50" value="${C.steps}"></label>
    <label title="${tip('Prompt Guidance')}"><span>Prompt Guidance</span><input data-naicom="cfg" type="number" min="1" max="10" step="0.5" value="${C.cfg}"></label>
    <label title="${tip('Prompt Guidance Rescale')}"><span>Rescale</span><input data-naicom="rescale" type="number" min="0" max="1" step="0.05" value="${C.rescale}"></label>
    <label title="${tip('Sampler')}"><span>Sampler</span><select data-naicom="sampler">${['Euler Ancestral','Euler','DPM++ 2M','DPM++ 2S Ancestral','DPM++ SDE'].map(s=>opt(s,s,C.sampler)).join('')}</select></label>
    <label title="${tip('Noise Schedule')}"><span>Noise Schedule</span><select data-naicom="noise">${['karras','native','exponential','polyexponential'].map(s=>opt(s,s,C.noise)).join('')}</select></label>
    <label><span>크기</span><select data-naicom="size">${opt('free','Opus 무료(1024×1024 안)',C.size)}${opt('big','긴 쪽 1408(Anlas)',C.size)}</select></label>
    <label title="${esc(naiTip('캐릭터 유지(레퍼런스 없이)','표정'))}"><span>인물 유지</span><select data-naicom="keepseed">${opt('char','같은 인물 컷은 같은 시드(무료)',C.keepseed)}${opt('off','컷마다 새 시드',C.keepseed)}</select></label>
    <label title="NovelAI 팁 「퀄리티 태그 / 네거티브」 총정리 프리셋"><span>퀄리티</span><select data-naicom="quality">${opt('nai','NovelAI 기본(Add Quality · Light)',C.quality)}${opt('arca','총정리 프리셋(퀄리티 · 네거티브)',C.quality)}</select></label></div>
    <p class="dw-note">Steps ${tip('Steps')} · Guidance ${tip('Prompt Guidance')} · ${tip('Seed')} <button type="button" class="link" data-naicomreset>기본값으로</button></p>`}
function naiFinHtml(x){const i=x.i,o=x.o,p=x.p,dr=dImg(i,'draft'),fi=dImg(i,'final'),O=naiFinOpts(x,'draft'),OF=naiFinOpts(x,'final'),[flo,fhi]=NAI_FIN_LV.final,fst=cutEdit(i,'naifstr'),kd='draft:'+i,kf='fin:'+i,busy=NAI_GEN.has(kd)||NAI_GEN.has(kf),next=!fi;
  const [w,h]=naiFinSize(O),cost=naiCost(O),costF=naiCost({...OF,image:'x'}),fix=naiFixOf(i),eqF=v=>Math.abs(OF.strength-v)<0.001;
  const lvb=(v,t,tip,f)=>`<button type="button" role="radio" data-naifinlv="${i}" data-f="naifstr" data-v="${v}" aria-checked="${eqF(v)}" title="${esc(tip)}"${busy?' disabled':''}>${t} <small>${v}</small></button>`;
  const opt=(v,t,cur)=>`<option value="${esc(v)}"${v===cur?' selected':''}>${esc(t)}</option>`;
  const main=o.who||(o.layerCast||[])[0]?.name||'';
  const has=(cat)=>{const L=naiCat(cat).map(r=>nName(r[1]));return tagList(O.prompt).map(nName).filter(n=>L.includes(n))};
  const picks=NAI_PICK.map(([f,lab,cat,swap])=>{const cur=cutEdit(i,f)||'',now=swap?has(cat):[];return `<label><span>${lab}</span><select data-naipick="${i}" data-f="${f}">${opt('',`자동${now.length?' · '+now.join(', '):''}`,cur)}${naiCat(cat).map(r=>opt(r[1],swap?`${r[1]} · ${r[2]}`:r[2],cur)).join('')}</select></label>`}).join('');
  const end=Object.entries(cutEdit(i,'sdadd')||{}).filter(([,v])=>v).map(([,v])=>v).join(', ');
  const R=naiRatio(x),rt=naiTip('그림 비율',R);
  const fixes=NAI_FIX.filter(f=>f[0]!=='extra'||(o.layerCast||[]).length<=1).map(([k,lab,does])=>`<button type="button" class="tpill" data-naifix="${i}" data-k="${k}" aria-pressed="${fix.includes(k)}"${busy?' disabled':''} title="${esc(does)} · 이 컷만 바꾸고 바로 다시 생성"><span>${esc(lab)}</span> <b>${esc(does)}</b></button>`).join('');
  return `<section class="dw-fin dw-nfin${next?' dw-next':''}" aria-label="${i+1}번 컷 NovelAI 초안 · 완성">
    <div class="dw-fh"><div><h4>NovelAI 초안 · 완성${next?' <span class="dw-nx">다음 단계</span>':''}</h4><p>② 초안: 컷 프롬프트로 NovelAI가 바로 그려요 · ${w}×${h}<br>③ 완성: ${dr?`② 초안을 바탕으로 다듬어요 · 세기 ${OF.strength} · 같은 시드`:'② 초안이 있어야 다듬을 수 있어요'}</p></div>
      <div class="dw-copy">${(()=>{const hi=h=>h.replace('class="tpill','class="tpill done');const d=naiBusyBtn(kd,'② 초안 만들기'+costLabel(cost),`data-naifin="${i}" data-stage="draft" data-naigenkey="${kd}"`),f=naiBusyBtn(kf,'③ 완성'+costLabel(costF),`data-naifin="${i}" data-stage="final" data-naigenkey="${kf}"${dr?'':' disabled'}`);return dr?d+hi(f):hi(d)+f})()}</div></div>
    ${NAI_GEN.has(kd)?naiProgHtml(i,'NovelAI 초안'):NAI_GEN.has(kf)?naiProgHtml(i,'NovelAI 완성'):''}
    <div class="dw-lvs" role="group" aria-label="${i+1}번 컷 세기"><div class="dw-lvh"><b>③ 완성 세기</b><small>이 컷만 · 낮을수록 초안을 그대로</small></div>
      <div class="dw-lv" role="radiogroup" aria-label="③ 완성 세기"><span class="dw-lvl">③ 완성</span>${lvb(flo,'낮음','초안을 거의 그대로 · 선·색만 정리')}${lvb(fhi,'높음','초안 모양은 두고 더 많이 다시 그려요')}<small class="dw-lvn">${dr?(eqF(flo)||eqF(fhi)?'':`지금 ${OF.strength}`):'② 초안이 있을 때만'}${fst!=null?` · 기본 ${NAI_FINAL_STR} <button type="button" class="link" data-naifinlv="${i}" data-f="naifstr" data-v="">되돌리기</button>`:''}</small></div></div>
    ${koBox(` data-kocut="${i}"`,'예: 뒷모습, 벚꽃, 바람에 날리는 머리','<option value="">프롬프트 끝</option>')}${end?`<p class="ko-end">붙인 태그: <code>${esc(end)}</code> <button type="button" class="link" data-naikoclr="${i}">지우기</button></p>`:''}
    <div class="dw-opts dw-npick" role="group" aria-label="NovelAI 사전에서 고르기">${picks}</div>
    <p class="dw-why">${R} 그림 — ${esc(rt)}</p>
    ${O.notes.map(t=>`<p class="ct-refs">${esc(t)}</p>`).join('')}
    ${(()=>{const rg=naiRoughOf(i),cs=cutEdit(i,'naiseedlock')?null:naiCharSeed(i,x);return (rg?`<label class="ce-chk dw-rough" title="러프 원고에서 잘라 온 그림의 구도(화면 범위·인물 위치)를 ② 초안이 따라요 · img2img 세기 ${NAI_ROUGH_STR}"><input type="checkbox" data-nairough="${i}"${cutEdit(i,'nairough')?' checked':''}${busy?' disabled':''}> ② 초안이 러프 구도 따르기 <small>세기 ${NAI_ROUGH_STR}</small></label>`:'')+(cs&&!dr?`<p class="dw-why">인물 유지: ${cs.from+1}번 컷(${esc(naiMainOf(x))}) 시드 ${cs.seed}를 이어 써요 · 「NovelAI 공통 세팅」 인물 유지</p>`:'')})()}
    <div class="dw-nseed"><label>시드 <input type="number" min="0" step="1" data-naifinseed="${i}" value="${cutEdit(i,'naiseed')??''}" placeholder="생성하면 정해짐"></label><label class="ce-chk" title="${esc(naiTip('기본 설정','Seed'))}"><input type="checkbox" data-naiseedlock="${i}"${cutEdit(i,'naiseedlock')?' checked':''}> 시드 고정</label></div>
    ${dwDet(`${i}|nfix`,`<b>결과 보고 조절하기</b>${fix.length?`<span>${fix.map(k=>esc(NAI_FIX.find(f=>f[0]===k)?.[1]||'')).join(' · ')}</span>`:'<span>NovelAI 팁 오류 대처</span>'}`,`<div class="dw-chips dw-tipbtns" role="group" aria-label="${i+1}번 컷 결과 보고 조절하기">${fixes}</div>${fix.length?`<button type="button" class="link" data-naifixreset="${i}">모두 풀기</button>`:''}`)}
    ${dwDet(`${i}|np`,'<b>프롬프트 보기</b><span>프롬프트 · 제외 태그</span>',`${gptBlk('프롬프트',withArtist(O.prompt))}${gptBlk('제외 태그 <small>Undesired Content</small>',O.negative)}`)}
  </section>`}
// ---------- 이벤트 ----------
(function(){const el=$('#conti');if(!el)return;
  const re=i=>{if(i!=null)CT_CUR=i;renderConti()};
  el.addEventListener('click',e=>{const t=e.target;
    const nf=t.closest('[data-naifin]');if(nf){e.stopPropagation();const i=+nf.dataset.naifin;CT_CUR=i;naiFin(i,false,nf.dataset.stage||'final');return}
    const na=t.closest('[data-naifinall]');if(na){naiFinAll(na.dataset.naifinall||'final');return}
    const lv=t.closest('[data-naifinlv]');if(lv){const i=+lv.dataset.naifinlv;setCutEdit(i,'naifstr',lv.dataset.v===''?null:+lv.dataset.v);re(i);return}
    const fx=t.closest('[data-naifix]');if(fx){const i=+fx.dataset.naifix,k=fx.dataset.k,F=NAI_FIX.find(f=>f[0]===k);let L=naiFixOf(i).slice();
      if(L.includes(k))L=L.filter(v=>v!==k);else{L=L.filter(v=>v!==F[4]);L.push(k)}setCutEdit(i,'naifix',L.length?L:null);re(i);
      if(L.includes(k)&&(NAIKEY||SV))naiFin(i,true,naiLastStage(i));return}
    const fr=t.closest('[data-naifixreset]');if(fr){setCutEdit(+fr.dataset.naifixreset,'naifix',null);re(+fr.dataset.naifixreset);return}
    const kc=t.closest('[data-naikoclr]');if(kc){setCutEdit(+kc.dataset.naikoclr,'sdadd',null);re(+kc.dataset.naikoclr);return}
  },true);
  el.addEventListener('change',e=>{const t=e.target;
    if(t.matches('[data-naipick]')){const i=+t.dataset.naipick;setCutEdit(i,t.dataset.f,t.value||null);re(i);return}
    if(t.matches('[data-naifinseed]')){const i=+t.dataset.naifinseed,v=parseInt(t.value,10);setCutEdit(i,'naiseed',Number.isFinite(v)&&v>=0?v:null);re(i);return}
    if(t.matches('[data-nairough]')){const i=+t.dataset.nairough;setCutEdit(i,'nairough',t.checked||null);re(i);return}
    if(t.matches('[data-naiseedlock]')){const i=+t.dataset.naiseedlock;setCutEdit(i,'naiseedlock',t.checked||null);re(i);return}
  });
})();
