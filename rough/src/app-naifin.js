// ---------- §225 · §227 · §244 콘티 그림 작업 — NovelAI로 「그리기」 → 후보에서 고르기 → 「다듬기」 ----------
// 그리기: NovelAI가 컷 프롬프트로 바로 그림(txt2img, 러프 구도면 img2img 0.75) · 다듬기: 고른 그림을 바탕으로 낮은 세기로 다시(img2img, 같은 시드). 결과는 모두 후보(IMG.draft 목록)에 쌓이고 고른 하나가 IMG.cut(편집이 쓰는 그림) — §244 ② 초안 · ③ 완성 두 단계를 합침
// Claude 추론·한글 태그·세기·결과 보고 조절하기는 두 동작이 같은 값을 씀
// 샷·앵글·몸 방향·시선·조명·효과·색감·배경 양은 그림으로 고르기(app-vis.js VIS) — 값은 SD 사전 「NovelAI 태그」(nai-db.js nai) 태그 그대로
// NovelAI 쪽 값은 SD 사전 「NovelAI 태그」·「NovelAI 팁」(nai-db.js nai, §212)에서: 샷·앵글·시선·조명·색감·배경 고르기, 그림 비율 팁, 퀄리티 프리셋, 오류 대처
const NAI_COM_DEF={steps:28,cfg:5,rescale:0,sampler:'Euler Ancestral',noise:'karras',size:'free',quality:'nai',keepseed:'char'};
// §234 인물 유지(유료 캐릭터 참고 없이): NovelAI 팁 「캐릭터 유지(레퍼런스 없이)」 — 같은 인물이 주인공인 컷은 앞 컷 시드를 이어 씀
// §234 러프 구도: 러프 원고에서 잘라 온 그림(IMG.rough)이 있으면 그리기를 그 그림에서 높은 세기로(구도만 따르고 거의 새로 그림)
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
// §244 사전 고르기(NAI_PICK 드롭다운)는 그림 고르기(app-vis.js VIS)로 바꿈 — 저장 칸 이름은 그대로

// 결과 보고 조절하기(「NovelAI 팁」 오류 대처 · 색감 보정 · 기본 설정): [키, 증상, 하는 일, 바꾸는 값, 반대 키]
const NAI_FIX=[
  ['near','다듬기가 너무 많이 바꿔요','다듬기 세기 −0.1',{str:-0.1},'far'],
  ['far','다듬기가 거의 안 바꿔요','다듬기 세기 +0.1',{str:0.1},'near'],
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
const NAI_REF_LV=[[0.3,'조금'],[0.4,'보통'],[0.5,'많이']],NAI_FINAL_STR=0.4;  // 다듬기 세기(고른 그림을 얼마나 다시 그릴지)
const naiFixOf=i=>cutEdit(i,'naifix')||[];
// Opus 무료 크기: 비율 그대로 1024×1024 픽셀 안(64 배수)
function naiFreeSize(w,h){const k=Math.sqrt(1048576/(w*h)),f=v=>Math.max(64,Math.floor(v*k/64)*64);return[f(w),f(h)]}
const naiRatio=x=>{const r=x.o.size.w/x.o.size.h;return r<0.8?'세로':r>1.25?'가로':'정사각'};
function naiFinOpts(x,stage){const i=x.i,fromD=stage==='refine'&&!!pickedOf(x.i),o=x.o,opts=draftOpts(x),notes=[],fix=naiFixOf(i),F=NAI_FIX.filter(f=>fix.includes(f[0])).map(f=>f[3]),cast=(o.layerCast||[]).length;
  let P=tagList(opts.prompt),N=tagList(String(opts.negative||'').replace(/\n/g,','));
  const add=(arr,s)=>naiUniq([...arr,...tagList(s)]),rm=(arr,names)=>arr.filter(t=>!names.includes(nName(t)));
  P=visApply(i,P);  // §244 그림으로 고른 샷·앵글·몸 방향·시선·조명·효과·색감·배경 양
  const ko=Object.values(cutEdit(i,'sdadd')||{}).filter(Boolean).join(', ');if(ko)P=naiUniq([...P,...naiFromSd(ko)]);  // 한글 태그
  if(naiRatio(x)==='가로'&&cast===1&&!fix.includes('extra')){P=add(P,'solo');N=add(N,'multiple girls, multiple boys');notes.push('가로 그림에 인물 하나 — solo · 네거티브 multiple girls를 붙였어요(NovelAI 팁 「그림 비율」)')}
  for(const g of F){if(g.posRm)P=rm(P,g.posRm);if(g.negRm)N=rm(N,g.negRm);if(g.pos)P=add(P,g.pos);if(g.neg)N=add(N,g.neg)}
  if(NAICOM.quality==='arca'){const Q=NDB().presets||{};opts.quality=false;opts.ucPreset=false;P=add(P,Q.pos||'');N=naiUniq([...tagList(Q.neg||''),...N])}
  // §247 샷·앵글은 NovelAI 프롬프트 맨 앞(작가 태그보다 앞)으로 — 뒤에 있으면 잘 안 따름
  const leadN=new Set(VIS.filter(g=>g.k==='shot'||g.k==='ang').flatMap(g=>[...visNames(g)])),lead=P.filter(t=>!/^-/.test(t)&&leadN.has(nName(t)));
  // 같은 그룹 태그가 둘 이상이면(예: 규칙 cowboy shot + Claude upper body) 화면에 「자동」으로 보이는 하나만
  if(lead.length){P=P.filter(t=>!lead.includes(t));const keep=[];for(const g of VIS.filter(g=>g.k==='shot'||g.k==='ang')){const ns=visNames(g),mine=lead.filter(t=>ns.has(nName(t)));if(!mine.length)continue;const now=visNow(g,mine.join(', ')),pick=now&&mine.find(t=>nName(t)===nName(tagList(now)[0]));keep.push(pick||mine[0])}lead.length=0;lead.push(...keep)}opts.lead=lead.join(', ');
  opts.prompt=P.join(', ');opts.negative=N.join(', ');
  const st=cutEdit(i,'naifstr'),ds=F.reduce((a,g)=>a+(g.str||0),0);if(fromD)opts.strength=Math.min(0.95,Math.max(0.1,+((st!=null?+st:NAI_FINAL_STR)+ds).toFixed(2)));else delete opts.strength;opts.fromD=fromD;
  opts.steps=+NAICOM.steps||28;opts.scale=Math.max(1,(+NAICOM.cfg||5)+F.reduce((a,g)=>a+(g.cfg||0),0));opts.rescale=Math.min(1,(+NAICOM.rescale||0)+F.reduce((a,g)=>a+(g.rescale||0),0));opts.sampler=NAICOM.sampler;opts.noise=NAICOM.noise;
  if(NAICOM.size==='free'){const[w,h]=naiFreeSize(...draftDim(x));opts.width=w;opts.height=h;opts.exact=true}
  const seed=cutEdit(i,'naiseed');if(cutEdit(i,'naiseedlock')&&seed!=null)opts.seed=+seed;else delete opts.seed;
  opts.notes=notes;return opts}
function naiFinSize(O){return window.RoughNaiApi?(()=>{const p=RoughNaiApi.payload({...O,image:undefined}).parameters;return[p.width,p.height]})():[O.width,O.height]}
// stage: 'draw'(그리기 · 컷 프롬프트로 바로) · 'refine'(다듬기 · 고른 그림을 바탕으로). 예전 이름 'draft'·'final'도 받음
const naiStage=s=>s==='final'?'refine':s==='draft'?'draw':s||'draw';
// §246 진행 막대: 그리기 · 다듬기를 누르면 ① 컷 글 읽기 → ② NovelAI 그리기 → ③ 후보에 넣기, 걸린 시간 · 지금 상태
const DW_RUN=new Map();let DW_RUN_T=0;
const DW_STEPS=[['read','컷 글 읽기'],['gen','NovelAI 그리기'],['put','후보에 넣기']];
function dwRunPct(r,now){const el=(now-r.t0)/1000;if(r.ph==='read')return 4+26*(1-Math.exp(-el/10));if(r.ph==='gen')return 30+65*(1-Math.exp(-(now-r.tg)/14000));return 98}
function dwRunText(i,r){if(r.ph==='read')return DW_INFER?'Claude가 컷 글 읽는 중':'준비 중';if(r.ph==='put')return '후보에 넣는 중';return NAI_GEN.get(`${r.stage==='draw'?'draw':'ref'}:${i}`)||'NovelAI에 보내는 중'}
function dwRunHtml(i){const r=DW_RUN.get(i),now=Date.now(),k=DW_STEPS.findIndex(s=>s[0]===r.ph);
  return `<div class="dw-run" data-dwrun="${i}" role="group" aria-label="${i+1}번 컷 ${r.stage==='draw'?'그리기':'다듬기'} 진행"><ol class="dw-steps">${DW_STEPS.map(([id,t],n)=>`<li class="${n<k?'ok':n===k?'now':''}">${n<k?'✓ ':''}${t}</li>`).join('')}</ol><div class="ct-prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(dwRunPct(r,now))}"><i style="width:${dwRunPct(r,now).toFixed(1)}%"></i></div><p class="dw-rtxt"><span data-rt>${esc(dwRunText(i,r))}</span><span data-re>${Math.floor((now-r.t0)/1000)}초</span></p></div>`}
function dwRunTick(){const now=Date.now();for(const [i,r] of DW_RUN){const el=document.querySelector(`#conti [data-dwrun="${i}"]`);if(!el)continue;const p=dwRunPct(r,now);
    const b=el.querySelector('.ct-prog');b.setAttribute('aria-valuenow',Math.round(p));b.firstElementChild.style.width=p.toFixed(1)+'%';el.querySelector('[data-rt]').textContent=dwRunText(i,r);el.querySelector('[data-re]').textContent=Math.floor((now-r.t0)/1000)+'초'}
  if(!DW_RUN.size){clearInterval(DW_RUN_T);DW_RUN_T=0}}
function dwRunSet(i,patch){if(patch===null)DW_RUN.delete(i);else DW_RUN.set(i,{...(DW_RUN.get(i)||{}),...patch});if(DW_RUN.size&&!DW_RUN_T)DW_RUN_T=setInterval(dwRunTick,400);if(VIEW==='layout')renderConti()}
async function naiFin(i,noInfer,stage='draw',o2={}){stage=naiStage(stage);if(DW_RUN.has(i))return false;const pk=pickedOf(i);if(stage==='refine'&&!pk){toast('먼저 이 컷을 「그리기」 해 주세요 · 그림을 넣어도 돼요');return false}
  dwRunSet(i,{t0:Date.now(),stage,ph:noInfer?'gen':'read',tg:Date.now()});
  try{return await naiFinGo(i,noInfer,stage,o2)}finally{dwRunSet(i,null)}}
async function naiFinGo(i,noInfer,stage,o2){
  if(!noInfer){const ok=await drawInfer(()=>naiFin(i,false,stage,o2));if(!ok&&DW_INFER_FAIL!==drawSig())return false;dwRunSet(i,{ph:'gen',tg:Date.now()})}
  const x=naiCuts()[i];if(!x)return false;if(stage==='draw')DW_ADJ.delete(i);const O=naiFinOpts(x,stage),[w,h]=naiFinSize(O);delete O.notes;delete O.fromD;
  // 다듬기 바탕 = 지금 고른 그림(결과 보고 조절하기로 다시 하면, 다듬은 그림의 바탕 그림에서)
  let base=pickedOf(i);if(stage==='refine'&&o2.fromBase&&base.from==='refine'&&base.base){const b=candsOf(i).find(c=>c.cid===base.base);if(b)base=b}
  const rg=stage==='draw'&&cutEdit(i,'nairough')?naiRoughOf(i):null;
  if(stage==='refine')O.image=await imgBase(base.src,w,h);else if(rg){O.image=await imgBase(rg.src,w,h);O.strength=NAI_ROUGH_STR}else delete O.image;O.refs=window.RoughNaiApi?await Promise.all(cutRefNames(x.o).map(n=>RoughNaiApi.refImage(IMG.char[n].src))).catch(()=>[]):[];
  // 다듬기는 바탕 그림과 같은 시드(시드 고정을 안 켰어도) — 모양이 덜 바뀌게 · 그리기는 같은 인물 컷 시드 이어 쓰기(§234)
  const ds=cutEdit(i,'naiseed'),cs=stage==='draw'&&O.seed==null?naiCharSeed(i,x):null;let seed=O.seed;
  if(seed==null&&stage==='refine')seed=base.seed!=null?+base.seed:ds!=null?+ds:null;if(seed==null&&cs)seed=cs.seed;if(seed==null)seed=Math.floor(Math.random()*4294967288);O.seed=seed;let ok=false;
  const meta={from:stage,seed};if(stage==='refine'){meta.str=O.strength;if(base.cid&&base.cid!=='__cur')meta.base=base.cid}else if(rg)meta.rough=true;
  const run=naiRun(`${stage==='draw'?'draw':'ref'}:${i}`,O,async f=>{DW_RUN.has(i)&&dwRunSet(i,{ph:'put'});setCutEdit(i,'naiseed',seed);f.naiFrom=stage;await addCand(i,f,meta);ok=true});if(VIEW==='layout')renderConti();await run;if(VIEW==='layout')renderConti();return ok}
// 모든 컷: 그리기 = 그림이 없는 컷 · 다듬기 = 고른 그림이 아직 다듬은 그림이 아닌 컷
const naiTodo=stage=>naiCuts().filter(x=>{const pk=pickedOf(x.i);return stage==='draw'?!pk:!!pk&&pk.from!=='refine'}).map(x=>x.i);
async function naiFinAll(stage='draw'){stage=naiStage(stage);const todo=naiTodo(stage);
  const t=stage==='draw'?'모든 컷 그리기':'모든 컷 다듬기';if(!todo.length){toast(stage==='draw'?'그림이 없는 컷이 없어요':'다듬을 컷이 없어요 · 모두 다듬은 그림이에요');return}
  if(RUN_ALL.nai)return;const ok=await drawInfer(()=>naiFinAll(stage));if(!ok&&DW_INFER_FAIL!==drawSig())return;
  RUN_ALL.nai={k:0,n:todo.length,t};try{for(const i of todo){RUN_ALL.nai.cur=i;renderConti();if(!(await naiFin(i,true,stage)))break;RUN_ALL.nai.k++}}finally{RUN_ALL.nai=null;renderConti()}}  // NovelAI는 한 번에 하나 — 차례로, 실패하면 멈춤
// 결과 보고 조절하기 · 바로 다시: 고른 그림이 다듬은 그림이면 다듬기(그 바탕에서), 아니면 그리기. 세기 조절은 늘 다듬기
const naiLastStage=(i,k)=>{const pk=pickedOf(i);if(!pk)return'draw';return k==='near'||k==='far'||pk.from==='refine'?'refine':'draw'};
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
// §244 컷 카드 본문: 고른 그림(크게) + 그리기 · 다듬기 버튼 + 후보 줄 → 「그리기 전에 확인」 4줄 → 시드 · 결과 보고 조절하기 · 프롬프트
const ZOOM_SVG='<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M10 2h4v4M6 14H2v-4M14 2 9.5 6.5M2 14l4.5-4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
const candFrom=c=>({draw:'그림',refine:`다듬기${c.str!=null?' '+c.str:''}`,file:'넣은 그림',rough:'러프',inpaint:'인페인트'})[c.from]||'그림';
function naiFinHtml(x){const i=x.i,o=x.o,pk=pickedOf(i),O=naiFinOpts(x,'draw'),OF=naiFinOpts(x,'refine'),kd='draw:'+i,kr='ref:'+i,busy=NAI_GEN.has(kd)||NAI_GEN.has(kr),auto=draftOpts(x).prompt;
  const [w,h]=naiFinSize(O),cost=naiCost(O),costF=naiCost({...OF,image:'x'}),fix=naiFixOf(i),fst=cutEdit(i,'naifstr'),str=fst!=null?+fst:NAI_FINAL_STR,C=candItems(i),sid=SCENES[SCUR].id,rough=naiRoughOf(i);
  const drawBtn=naiBusyBtn(kd,pk?'다시 그리기':'그리기',`data-naifin="${i}" data-stage="draw" data-naigenkey="${kd}"`),refBtn=naiBusyBtn(kr,'다듬기',`data-naifin="${i}" data-stage="refine" data-naigenkey="${kr}"${pk?'':' disabled'}`),hi=s=>s.replace('class="tpill','class="tpill done');
  const seg=`<div class="dw-seg" role="radiogroup" aria-label="${i+1}번 컷 다듬기 세기">${NAI_REF_LV.map(([v,t])=>`<button type="button" role="radio" data-naifinlv="${i}" data-v="${v}" aria-checked="${Math.abs(str-v)<0.001}" title="${v<0.35?'고른 그림을 거의 그대로 · 선·색만 정리':v>0.45?'모양은 두고 더 많이 다시 그려요':'기본 세기'}"${busy?' disabled':''}>${t} <small>${v}</small></button>`).join('')}</div>`;
  const fixes=NAI_FIX.filter(f=>f[0]!=='extra'||(o.layerCast||[]).length<=1).filter(f=>pk||(f[0]!=='near'&&f[0]!=='far')).map(([k,lab,does])=>`<button type="button" class="tpill" data-naifix="${i}" data-k="${k}" aria-pressed="${fix.includes(k)}"${busy?' disabled':''} title="${esc(does)} · 이 컷만 바꾸고 바로 다시"><span>${esc(lab)}</span> <b>${esc(does)}</b></button>`).join('');
  const R=naiRatio(x),rt=naiTip('그림 비율',R),cs=cutEdit(i,'naiseedlock')?null:naiCharSeed(i,x);
  return `<section class="dw-fin dw-nfin" aria-label="${i+1}번 컷 그리기">
    <div class="dw-pick">
      <div class="dw-main"><div class="drop dw-drop${pk?' has':' dw-next'}" style="aspect-ratio:${o.size.w}/${o.size.h}" tabindex="0" role="button" data-dslot="${i}|cand" aria-label="${i+1}번 컷 그림 ${pk?'바꾸기':'넣기'}">${pk?`<img src="${pk.src}" alt="${i+1}번 컷 고른 그림">`:`<span class="ct-plus dw-ask">그림 없음<small>「그리기」를 누르거나 그림을 넣어요 · Ctrl+V</small></span>`}</div>${pk?`<button type="button" class="dw-zbtn" data-dwview="${i}" title="크게 보기 · ←→ 후보 · ↑↓ 컷" aria-label="${i+1}번 컷 크게 보기">${ZOOM_SVG}</button>`:''}</div>
      <div class="dw-side">
        <div class="dw-acts">${pk?drawBtn+hi(refBtn):hi(drawBtn)+refBtn}<button type="button" class="tpill" data-dwinp="${i}" title="이 컷을 인페인트 탭에서 열어요 · 칠한 곳만 다시 그려요"${busy?' disabled':''}>인페인트</button></div>
        ${pk?`<div class="dw-refl"><span>다듬기 세기</span>${seg}</div>`:''}
        ${DW_RUN.has(i)?dwRunHtml(i):''}
        <p class="dw-note">${w}×${h} · ${pk?`고른 그림: ${esc(candFrom(pk))}${pk.seed!=null?' · 시드 '+pk.seed:''} · 편집 화면이 이 그림을 써요`:'그릴 때마다 후보로 쌓이고, 새 그림이 골라져요'}</p>
        ${C.length?`<div class="dw-cands" role="listbox" aria-label="${i+1}번 컷 후보 ${C.length}장">${C.map((c,k)=>{const on=isPicked(i,c);return `<div class="dw-cand${on?' on':''}"><button type="button" role="option" aria-selected="${on}" data-cand="${i}" data-cid="${esc(c.cid)}" title="${on?'고른 그림':'이 그림 고르기'} · ${esc(candFrom(c))}"><img src="${c.src}" alt="후보 ${k+1}"><small>${on?'✓ ':''}${esc(candFrom(c))}</small></button>${c.cid!=='__cur'&&!on?`<button type="button" class="dw-cdel" data-canddel="${i}" data-cid="${esc(c.cid)}" aria-label="후보 ${k+1} 지우기" title="후보 지우기">×</button>`:''}</div>`}).join('')}</div>`:''}
        <div class="dw-orig">${pk?origBtn('cut',cutId(sid,i),pk):''}${rough?`<button type="button" class="link" data-dwrough="${i}" title="러프 원고에서 잘라 온 이 컷 그림을 후보로 넣어요 · 「다듬기」로 NovelAI가 다듬어요">러프 그림 쓰기</button>`:''}</div>
      </div></div>
    ${planHtml(x,O,auto,busy)}
    <p class="dw-why">${R} 그림 — ${esc(rt)}</p>
    ${O.notes.map(t=>`<p class="ct-refs">${esc(t)}</p>`).join('')}
    ${rough?`<label class="ce-chk dw-rough" title="러프 원고에서 잘라 온 그림의 구도(화면 범위·인물 위치)를 「그리기」가 따라요 · img2img 세기 ${NAI_ROUGH_STR}"><input type="checkbox" data-nairough="${i}"${cutEdit(i,'nairough')?' checked':''}${busy?' disabled':''}> 그리기가 러프 구도 따르기 <small>세기 ${NAI_ROUGH_STR}</small></label>`:''}${cs&&!pk?`<p class="dw-why">인물 유지: ${cs.from+1}번 컷(${esc(naiMainOf(x))}) 시드 ${cs.seed}를 이어 써요 · 작화 「NovelAI 공통 세팅」 인물 유지</p>`:''}
    <div class="dw-nseed"><label>시드 <input type="number" min="0" step="1" data-naifinseed="${i}" value="${cutEdit(i,'naiseed')??''}" placeholder="그리면 정해짐"></label><label class="ce-chk" title="${esc(naiTip('기본 설정','Seed'))}"><input type="checkbox" data-naiseedlock="${i}"${cutEdit(i,'naiseedlock')?' checked':''}> 시드 고정</label></div>
    ${dwDet(`${i}|nfix`,`<b>결과 보고 조절하기</b>${fix.length?`<span>${fix.map(k=>esc(NAI_FIX.find(f=>f[0]===k)?.[1]||'')).join(' · ')}</span>`:'<span>NovelAI 팁 오류 대처</span>'}`,`<div class="dw-chips dw-tipbtns" role="group" aria-label="${i+1}번 컷 결과 보고 조절하기">${fixes}</div>${fix.length?`<button type="button" class="link" data-naifixreset="${i}">모두 풀기</button>`:''}`)}
    ${dwDet(`${i}|np`,'<b>프롬프트 보기</b><span>프롬프트 · 제외 태그</span>',`${gptBlk('프롬프트',[O.lead,withArtist(O.prompt)].filter(Boolean).join(', '))}${gptBlk('제외 태그 <small>Undesired Content</small>',O.negative)}${tagFixHtml(i)}`)}
  </section>`}
// ---------- 이벤트 ----------
(function(){const el=$('#conti');if(!el)return;
  const re=i=>{if(i!=null)CT_CUR=i;renderConti()};
  el.addEventListener('click',e=>{const t=e.target;
    const nf=t.closest('[data-naifin]');if(nf){e.stopPropagation();const i=+nf.dataset.naifin;CT_CUR=i;naiFin(i,false,nf.dataset.stage||'draw');return}
    const na=t.closest('[data-naifinall]');if(na){naiFinAll(na.dataset.naifinall||'draw');return}
    const lv=t.closest('[data-naifinlv]');if(lv){const i=+lv.dataset.naifinlv,v=+lv.dataset.v;setCutEdit(i,'naifstr',lv.dataset.v===''||Math.abs(v-NAI_FINAL_STR)<0.001?null:v);re(i);return}
    const vs=t.closest('[data-naivis]');if(vs){e.stopPropagation();const i=+vs.dataset.naivis;setCutEdit(i,vs.dataset.f,vs.dataset.v||null);re(i);return}
    const fx2=t.closest('[data-naifx]');if(fx2){e.stopPropagation();const i=+fx2.dataset.naifx,v=fx2.dataset.v;let L=(cutEdit(i,'naifx')||[]).slice();L=L.includes(v)?L.filter(q=>q!==v):[...L,v];setCutEdit(i,'naifx',L.length?L:null);re(i);return}
    const cd=t.closest('[data-cand]');if(cd){e.stopPropagation();const i=+cd.dataset.cand;CT_CUR=i;if(cd.dataset.cid!=='__cur')pickCand(i,cd.dataset.cid);return}
    const cx=t.closest('[data-canddel]');if(cx){e.stopPropagation();delCand(+cx.dataset.canddel,cx.dataset.cid);return}
    const fx=t.closest('[data-naifix]');if(fx){const i=+fx.dataset.naifix,k=fx.dataset.k,F=NAI_FIX.find(f=>f[0]===k);let L=naiFixOf(i).slice();
      if(L.includes(k))L=L.filter(v=>v!==k);else{L=L.filter(v=>v!==F[4]);L.push(k)}setCutEdit(i,'naifix',L.length?L:null);re(i);
      if(L.includes(k)&&(NAIKEY||SV))naiFin(i,true,naiLastStage(i,k),{fromBase:true});return}
    const fr=t.closest('[data-naifixreset]');if(fr){setCutEdit(+fr.dataset.naifixreset,'naifix',null);re(+fr.dataset.naifixreset);return}
    const kc=t.closest('[data-naikoclr]');if(kc){setCutEdit(+kc.dataset.naikoclr,'sdadd',null);re(+kc.dataset.naikoclr);return}
  },true);
  el.addEventListener('change',e=>{const t=e.target;
    if(t.matches('[data-naifinseed]')){const i=+t.dataset.naifinseed,v=parseInt(t.value,10);setCutEdit(i,'naiseed',Number.isFinite(v)&&v>=0?v:null);re(i);return}
    if(t.matches('[data-nairough]')){const i=+t.dataset.nairough;setCutEdit(i,'nairough',t.checked||null);re(i);return}
    if(t.matches('[data-naiseedlock]')){const i=+t.dataset.naiseedlock;setCutEdit(i,'naiseedlock',t.checked||null);re(i);return}
  });
})();
