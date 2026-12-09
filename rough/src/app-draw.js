// 러프 본체 9/9 — 콘티 「그림 작업」 탭: 글콘티 + 컷마다 NovelAI 「그리기」 → 후보에서 고르기 → 「다듬기」(§244 ② 초안 · ③ 완성을 합침). 식자·대사는 그림에 넣지 않음
// - 이어서 하는 작업도 그대로: 지금 씬의 컷 글·Claude 컷 프롬프트·러프 불러오기 그림(IMG.rough)·컷 그림(IMG.cut)을 같은 자리에서 읽음
// - 후보 = IMG.draft[draftId] 목록(list, 최근 6장 · 그린 그림 · 다듬은 그림 · 넣은 그림 · 러프), 고른 그림 = IMG.cut(편집 화면이 쓰는 컷 그림). 예전 초안 한 장은 불러올 때 첫 후보로 옮김
// - §231 예전 캐릭터 작업 가이드 데이터(캐릭터 블록 · 표정 · 톤 · 태그 사전)는 모두 지움 — 인물 프롬프트는 설정집 외형 태그만
// §229 「프롬프트」 탭은 화면에서 숨김(코드는 남김) — 콘티는 그림 작업 · 인페인트 · 정보 탭만, 기본은 그림 작업
const CT_TABS=[['draw','그림 작업'],['inpaint','인페인트'],['info','정보']];
var CT_TAB='draw';try{const v=localStorage.getItem('rough-ct-tab');if(CT_TABS.some(t=>t[0]===v))CT_TAB=v}catch(_){}
function ctTabs(){const cur=CT_TAB||'draw';return `<div class="ct-tabs" role="tablist" aria-label="콘티 보기">${CT_TABS.map(([v,t])=>`<button type="button" role="tab" data-cttab="${v}" aria-selected="${cur===v}">${t}</button>`).join('')}</div>`}

const naiTagName=t=>String(t).trim().replace(/^\(+|\)+$/g,'').replace(/:[\d.]+$/,'').trim().toLowerCase();
const NAI_FRAME={설정:'very wide shot, full body',전경:'full body, wide shot',전신:'full body',중경:'cowboy shot',클로즈업:'portrait, close-up','효과 배경':'upper body',디테일:'close-up'};
const NAI_ANG={하이앵글:'from above',로우앵글:'from below',탑뷰:'from above, top-down'};
function tagList(s){return String(s||'').split(',').map(x=>x.trim()).filter(Boolean)}
const uniqTags=a=>{const s=new Set();return a.filter(t=>{const k=naiTagName(t);if(!k||s.has(k))return false;s.add(k);return true})};
// ---------- NovelAI 작업 DB(rough/nai-db.js) — NovelAI 그림체·구도 가이드(nai)만 ----------
const naiDB=()=>window.NAI_DB||{};
// 컷별 영역 추가 태그 {영역 이름: '태그, 태그'} — 앞뒤 쉼표는 정리
function koAddOf(i){const a=cutEdit(i,'sdadd')||{},o={};for(const k in a){const v=String(a[k]||'').trim().replace(/^,+|,+$/g,'').trim();if(v)o[k]=v}return o}
const cutEdit=(i,f)=>{const k=cutIdxOf(state.panels[i]);return k<0?null:(SCENES[SCUR].pageEdits||[])[k]?.[f]??null};
function setCutEdit(i,f,v){const k=cutIdxOf(state.panels[i]);if(k<0)return;const E=SCENES[SCUR].pageEdits||=[],ed=E[k]||=({});if(v==null)delete ed[f];else ed[f]=v;saveScenes()}
// 컷의 자세·표정·구도·바탕 태그(글콘티 해석 + 샷·앵글 + 감정 + 장소 + 보이는 소품)
function cutTagsOf(x){const o=x.o,p=x.p,who=(o.layerCast||[]).map(c=>c.name),main=o.who||who[0]||'';
  const act=uniqTags([...((o.read?.per||{})[main]||[]),...((o.read?.spatial)||[])]).filter(t=>!/^(motion blur)$/.test(t));
  const expr=(NAI.EXPR?.[p.emo]||[]).slice(0,3),frame=NAI_FRAME[p.shot]||'cowboy shot',ang=NAI_ANG[p.ang]||'',place=(o.place||[]).filter(t=>!/^(indoors|outdoors)$/.test(t));
  const props=(o.props||[]).flatMap(v=>tagList(v.tags));
  if(!who.length)return{act:[],expr:[],frame:tagList(frame).filter(t=>!/^(full body|cowboy shot|upper body|portrait)$/.test(t)),ang:tagList(ang),bg:place.length?place:['white background','simple background'],place,props,looking:[]};
  return{act,expr,frame:tagList(frame),ang:tagList(ang),bg:place.length?place:['white background','simple background'],place,props,looking:act.some(t=>/^looking/.test(t))?[]:['looking at viewer']}}
const naiProgHtml=(i,what)=>`<div class="dw-pbar"><div class="ct-prog dw-indet" role="progressbar" aria-label="${i+1}번 컷 ${what}"><i></i></div><span>${what}</span></div>`;
var RUN_ALL={nai:null};
function runAllHtml(){const r=RUN_ALL.nai;if(!r)return'';const pc=Math.round(r.k/r.n*100),t=r.t||'모든 컷 NovelAI 마감';
  return `<div class="ct-progw dw-allbar"><b>${t}</b><div class="ct-prog" role="progressbar" aria-label="${t}" aria-valuemin="0" aria-valuemax="${r.n}" aria-valuenow="${r.k}"><i style="width:${pc}%"></i></div><span>${r.k}/${r.n}컷${r.cur!=null?` · 지금 ${r.cur+1}번 컷`:''}</span></div>`}

// ---------- 그림 칸 ----------
const dImg=(i,kind)=>kind==='draft'?candsOf(i)[0]||null:cutImg(SCUR,i,state.panels[i]);  // 'draft' = 가장 새 후보(예전 이름)
// §244 후보: 컷마다 최근 CAND_MAX장 · 새 그림이 들어오면 바로 고름(편집이 쓰는 IMG.cut으로) · 다른 후보를 누르면 그걸로 바꿈
const CAND_MAX=6;
const candRec=i=>IMG.draft[draftId(SCENES[SCUR].id,i)];
const candsOf=i=>candRec(i)?.list||[];
const pickedOf=i=>IMG.cut[cutId(SCENES[SCUR].id,i)]||null;
// 후보 줄: 고른 그림이 후보에 없으면(예전 완성 · 인페인트 · 편집에서 넣은 그림) 맨 앞에 「지금 그림」으로
function candItems(i){const L=candsOf(i).slice(),pk=pickedOf(i);if(pk&&!L.some(c=>c.cid===pk.cid))L.unshift({cid:'__cur',src:pk.src,from:pk.from||'file',seed:pk.seed});return L}
const isPicked=(i,c)=>{const pk=pickedOf(i);return !!pk&&(c.cid==='__cur'||(!!pk.cid&&pk.cid===c.cid))};
async function addCand(i,file,meta={}){const p=state.panels[i];if(!p||!file||!file.type.startsWith('image/'))return null;const im=await shrink(file,1380),sid=SCENES[SCUR].id,id=draftId(sid,i);
  const c={cid:Date.now().toString(36)+Math.random().toString(36).slice(2,6),src:im.src,w:im.w,h:im.h,from:meta.from||'file',at:Date.now()};for(const k of ['seed','str','base'])if(meta[k]!=null)c[k]=meta[k];if(file.naiOrig){c.orig=file;c.ow=file.naiOrig.w;c.oh=file.naiOrig.h;if(file.naiOrig.up)c.up=file.naiOrig.up}
  const r=IMG.draft[id]||{id,kind:'draft',idx:i,list:[]};r.list=[c,...(r.list||[])].slice(0,CAND_MAX);IMG.draft[id]=r;await idb.put(r);await pickCand(i,c.cid,true);return c}
async function pickCand(i,cid,quiet){const c=candsOf(i).find(x=>x.cid===cid),p=state.panels[i];if(!c||!p)return;const sid=SCENES[SCUR].id,o={id:cutId(sid,i),kind:'cutimg',scene:sid,idx:i,sig:p.key,src:c.src,w:c.w,h:c.h,cid:c.cid,from:c.from};
  for(const k of ['seed','str','base'])if(c[k]!=null)o[k]=c[k];if(c.orig instanceof Blob){o.orig=c.orig;o.ow=c.ow;o.oh=c.oh;if(c.up)o.up=c.up}
  IMG.cut[o.id]=o;await idb.put(o);if(typeof rerenderCuts==='function')rerenderCuts();if(VIEW==='layout')renderConti();if(DWV)dwViewDraw();if(!quiet)toast(`${i+1}번 컷 그림을 바꿨어요 · 편집 화면도 이 그림을 써요`,2000)}
async function delCand(i,cid){const r=candRec(i);if(!r)return;r.list=r.list.filter(x=>x.cid!==cid);if(r.list.length)await idb.put(r);else{delete IMG.draft[r.id];idb.del(r.id)}renderConti()}
// 그림 칸에 넣기(파일 · 끌어 놓기 · 붙여넣기) — 예전 키 'i|draft'·'i|final'도 같은 후보로
async function drawAttach(file,key,auto){const n=+String(key).split('|')[0];if(!file||!file.type.startsWith('image/'))return;
  await addCand(n,file,{from:file.naiFrom||'file'});if(auto!==false&&!file.naiFrom)toast(`${n+1}번 컷에 그림을 넣었어요 · 「다듬기」로 NovelAI가 다듬어요`)}
// 그림을 NovelAI 크기(64 배수) 캔버스에 맞춰 넣은 PNG(흰 여백) — 다듬기 img2img 바탕 그림
async function imgBase(src,w,h){const im=await new Promise((ok,no)=>{const x=new Image();x.onload=()=>ok(x);x.onerror=no;x.src=src});const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,w,h);
  const k=Math.min(w/im.naturalWidth,h/im.naturalHeight),iw=im.naturalWidth*k,ih=im.naturalHeight*k;g.drawImage(im,(w-iw)/2,(h-ih)/2,iw,ih);return c.toDataURL('image/png').split(',')[1]}
const draftDim=x=>[x.o.size.w,x.o.size.h];
function draftOpts(x){const o=x.o,dd=draftDim(x),sz=window.RoughNaiApi?RoughNaiApi.size(dd[0],dd[1]):dd;
  const opts=cutOpts(o,cutRefNames(o).map(()=>'x'));opts.prompt=artMid(tagList(o.base).filter(t=>!/^(negative space)$/.test(naiTagName(t))).join(', '));opts.width=sz[0];opts.height=sz[1];
  naiAdjust(x,opts);return opts}
// ---------- NovelAI 문법 도우미 ----------
// SD → NovelAI: LoRA·LoRA 트리거·BREAK 빼기, (태그:1.2) → 1.2::태그::, 문장형 태그는 painterly로, NovelAI가 모르는 SD 전용 말은 뺌
const NAI_SDONLY=/^(symmetrical face|head straight|shoulders level|natural fabric drape|soft hem|male focus)$/;
const nName=t=>String(t).trim().replace(/^-?[\d.]+::(.+?)::$/,'$1').replace(/^[{\[]+|[}\]]+$/g,'').replace(/^\((.+):[\d.]+\)$/,'$1').replace(/^\(+|\)+$/g,'').trim().toLowerCase();
function naiFromSd(str){
  return tagList(String(str||'').replace(/<lora:[^>]+>/g,',').replace(/\bBREAK\b/g,',').replace(/\n/g,',')).map(t=>{const m=t.match(/^\((.+):([\d.]+)\)$/),name=(m?m[1]:t.replace(/^\(+|\)+$/g,'')).trim(),w=m?+m[2]:1,n=name.toLowerCase();
    if(/^emphasize a blend/.test(n))return'painterly, anime coloring';if(NAI_SDONLY.test(n))return null;return w!==1?`${w}::${name}::`:name}).filter(Boolean).flatMap(tagList)}
const naiUniq=a=>{const s=new Set();return a.filter(t=>{const n=nName(t);if(!n||s.has(n))return false;s.add(n);return true})};
// §231 컷 프롬프트 다듬기 — 캐릭터 블록·표정 블록·톤 보정은 없앰(제외 태그 줄 정리만)
function naiAdjust(x,opts){opts.prompt=naiUniq(tagList(opts.prompt)).join(', ');opts.negative=naiUniq(tagList(String(opts.negative||'').replace(/\n/g,','))).join(', ');return opts}
var DW_ADJ=new Set();  // 조절을 바꾼 뒤 아직 다시 안 만든 컷
// Claude 추론은 GPT 초안 단계에서 한 번만: 기존 컷 프롬프트 생성(규칙 해석 + DB 근거 → Claude)을 모든 컷 NovelAI 방식으로 돌려 태그를 받음
// 그 뒤 그리기 · 다듬기는 이 결과를 가공만 함(추론 없음)
var DW_INFER=false,DW_INFER_FAIL='';
const drawSig=()=>SCENES[SCUR].id+':'+sigOf(naiPayload());
function drawAiState(){const ai=ainFor(),idx=state.panels.map((p,i)=>i);if(!ai)return{need:true,why:'none'};if(ai.stale)return{need:true,why:'stale',at:ai.at};
  const cut=i=>ai.cuts.find(c=>c.n===i+1),miss=idx.filter(i=>!cut(i)||!String(cut(i).base||'').trim());
  return{need:miss.length>0,why:miss.length?'gpt':'ok',at:ai.at,miss}}
// 결과가 살아 있으면(씬 글 그대로) 태그가 빈 컷만 다시 읽고, 아니면 씬 전체를 읽음
async function drawInfer(then,force){const A=drawAiState();if(!force&&!A.need)return true;if(!force&&DW_INFER_FAIL===drawSig())return true;  // 한 번 실패하면 다음 누름은 규칙 초안으로
  if(needKey()){openKey(then);return false}if(DW_INFER||naiBusy){toast('Claude가 이미 컷 글을 읽는 중이에요 · 끝나면 다시 눌러 주세요',2600);return false}DW_INFER=true;renderConti();
  const part=!force&&A.why==='gpt'?[...A.miss].sort((a,b)=>a-b):null;
  const ok=await naiRefine({gen:'nai',merge:true,then,only:part?part.map(i=>i+1):null});
  DW_INFER=false;if(!ok){DW_INFER_FAIL=drawSig();toast('Claude 추론을 못 했어요 · 한 번 더 누르면 규칙 초안 프롬프트로 만들어요',3200)}else DW_INFER_FAIL='';renderConti();return ok}
// §227 · §244 그리기 · 다듬기 모두 NovelAI(app-naifin.js naiFin) — 예전 이름은 그대로 둠
const drawDraft=(i,noInfer)=>naiFin(i,noInfer,'draw'),drawDraftAll=()=>naiFinAll('draw');
// 「이 컷 수정」에서: 요청·바꾼 값으로 그 컷만 Claude가 다시 읽고 다시 그리기
async function drawRegenCut(i,req){setCtNote(i,req);if(needKey()){openKey(()=>drawRegenCut(i,req));return}if(DW_INFER||naiBusy){toast('Claude가 이미 컷 글을 읽는 중이에요 · 끝나면 다시 눌러 주세요',2600);return}
  DW_INFER=true;renderConti();
  const ok=await naiRefine({gen:'nai',merge:true,only:[i+1],why:'작가가 이 컷을 다시 짜 달라고 했다(요청은 컷의 note).',then:()=>drawRegenCut(i,req)});DW_INFER=false;renderConti();if(ok)await drawDraft(i,true)}
async function drawUseRough(i){const r=IMG.rough[roughId(SCENES[SCUR].id,i)];if(!r)return;const b=await (await fetch(r.src)).blob();const f=new File([b],`cut-${i+1}-rough.png`,{type:b.type||'image/png'});f.naiFrom='rough';await drawAttach(f,`${i}|cand`);toast(`${i+1}번 컷에 러프 그림을 넣었어요 · 「다듬기」로 NovelAI가 다듬어요`)}
async function drawBulkDraft(files){const fs=[...files].filter(f=>f.type.startsWith('image/')).sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));const n=state.panels.length;let k=0,m=0;
  for(const f of fs){while(k<n&&pickedOf(k))k++;if(k>=n)break;await drawAttach(f,`${k}|cand`,false);k++;m++}toast(`그림 ${m}장을 그림이 없는 컷에 넣었어요 · 「모든 컷 다듬기」를 누르면 차례로 다듬어요`,2600)}

// ---------- 화면 ----------
var DW_OPEN=new Set(),DW_SHUT=new Set();  // 펼친·접은 칸(다시 그려도 유지)
// §190 · §244 크게 보기 — 컷마다 후보를 화면 가득. ←→ 후보(끝에서 다음·이전 컷으로) · ↑↓·J K 컷 · 1~6 후보 · Enter 이 그림 고르기 · Esc 닫기
var DWV=null;
function dwViewList(){return naiCuts().map(x=>x.i).filter(i=>candItems(i).length)}
const dwvCur=i=>{const C=candItems(i);return (C.find(c=>isPicked(i,c))||C[0]).cid};
function dwViewOpen(i,cid){const L=dwViewList();if(!L.length){toast('아직 크게 볼 그림이 없어요');return}
  if(!L.includes(i))i=L.find(n=>n>=i)??L[L.length-1];if(!cid||!candItems(i).some(c=>c.cid===cid))cid=dwvCur(i);
  let d=document.getElementById('dwview');if(!d){d=document.createElement('dialog');d.id='dwview';d.className='dwv';d.setAttribute('aria-label','그림 크게 보기');document.body.appendChild(d);
    d.addEventListener('click',e=>{const t=e.target;const b=t.closest('[data-dwv]');if(b){const[a,q]=b.dataset.dwv.split('|');if(a==='x')return d.close();if(a==='s')return dwViewStep(+q);if(a==='c')return dwViewCut(+q);if(a==='p')return dwViewPick();DWV={i:+a,c:q};return dwViewDraw()}
      if(t===d||t.classList.contains('dwv-stage'))d.close()});
    d.addEventListener('keydown',e=>{const k=e.key;if(k==='ArrowRight'||k==='ArrowLeft'){e.preventDefault();dwViewStep(k==='ArrowRight'?1:-1)}else if(k==='ArrowDown'||k==='ArrowUp'||k==='j'||k==='k'||k==='J'||k==='K'||k==='PageDown'||k==='PageUp'){e.preventDefault();dwViewCut(/Down|j|J/.test(k)?1:-1)}
      else if(k==='Enter'&&(!e.target.closest('button')||e.target.closest('.dwv-x'))){e.preventDefault();dwViewPick()}
      else if(k>='1'&&k<='9'){const c=candItems(DWV.i)[+k-1];if(c){DWV.c=c.cid;dwViewDraw()}}e.stopPropagation()});
    d.addEventListener('close',()=>{if(DWV){CT_CUR=DWV.i;DWV=null;if(CT_TAB==='draw'){renderConti();document.querySelector(`#conti .dcard[data-ct="${CT_CUR}"]`)?.scrollIntoView({block:'nearest'})}}})}
  DWV={i,c:cid};dwViewDraw();if(!d.open)d.showModal()}
const dwViewPick=()=>{if(!DWV||DWV.c==='__cur')return;pickCand(DWV.i,DWV.c)};
// 후보 넘기기: 이 컷의 다음 후보 → 없으면 다음 컷의 첫 후보
function dwViewStep(dir){const all=dwViewList().flatMap(i=>candItems(i).map(c=>[i,c.cid])),n=all.findIndex(([i,c])=>i===DWV.i&&c===DWV.c),m=all[n+dir];if(!m)return;DWV={i:m[0],c:m[1]};dwViewDraw()}
// 컷 넘기기: 그 컷의 고른 그림
function dwViewCut(dir){const L=dwViewList(),n=L.indexOf(DWV.i),i=L[n+dir];if(i==null)return;DWV={i,c:dwvCur(i)};dwViewDraw()}
function dwViewDraw(){const d=document.getElementById('dwview');if(!d||!DWV)return;const {i}=DWV,L=dwViewList(),n=L.indexOf(i),C=candItems(i),cur=C.find(c=>c.cid===DWV.c)||C[0];if(!cur)return d.close();DWV.c=cur.cid;
  const p=state.panels[i]?.p||naiCuts().find(x=>x.i===i)?.p||{},all=L.flatMap(c=>candItems(c).map(q=>c+'|'+q.cid)),pos=all.indexOf(i+'|'+cur.cid),on=isPicked(i,cur);
  d.innerHTML=`<header class="dwv-top"><b>컷 ${i+1}</b><small>${n+1} / ${L.length}컷</small><div class="dwv-tabs" role="tablist">${C.map((c,j)=>`<button type="button" role="tab" data-dwv="${i}|${esc(c.cid)}" aria-selected="${c.cid===cur.cid}"><kbd>${j+1}</kbd>${isPicked(i,c)?'✓ ':''}${esc(candFrom(c))}</button>`).join('')}</div><button type="button" class="tpill${on?'':' done'} dwv-pick" data-dwv="p"${on||cur.cid==='__cur'?' disabled':''}>${on?'고른 그림':'이 그림 고르기 <kbd>Enter</kbd>'}</button><span class="dwv-act">${esc(p.act||'')}</span><button type="button" class="dwv-x" data-dwv="x" aria-label="닫기 (Esc)">✕</button></header>
    <div class="dwv-stage"><button type="button" class="dwv-nav l" data-dwv="s|-1"${pos<=0?' disabled':''} aria-label="이전 그림 (←)">‹</button><img src="${cur.src}" alt="${i+1}번 컷 ${esc(candFrom(cur))}"><button type="button" class="dwv-nav r" data-dwv="s|1"${pos>=all.length-1?' disabled':''} aria-label="다음 그림 (→)">›</button></div>
    <footer class="dwv-strip">${L.map(c=>`<div class="dwv-cut${c===i?' cur':''}"><small>${c+1}</small>${candItems(c).map(q=>`<button type="button" data-dwv="${c}|${esc(q.cid)}" aria-pressed="${c===i&&q.cid===cur.cid}" class="${isPicked(c,q)?'pk':''}" title="컷 ${c+1} ${esc(candFrom(q))}${isPicked(c,q)?' · 고른 그림':''}"><img src="${q.src}" alt=""></button>`).join('')}</div>`).join('')}</footer>
    <p class="dwv-help">← → 후보 · ↑ ↓ 컷 · 1~6 후보 · Enter 이 그림 고르기 · Esc 닫기</p>`;
  d.querySelector('.dwv-cut.cur')?.scrollIntoView({block:'nearest',inline:'center'});d.tabIndex=-1;d.focus({preventScroll:true})}  // 창에 포커스(닫기 버튼에 두면 Enter가 닫기가 됨)
const dwDet=(key,sum,body,open)=>`<details class="dw-det" data-dwdet="${esc(key)}"${(open&&!DW_SHUT.has(key))||DW_OPEN.has(key)?' open':''}><summary>${sum}</summary><div class="dw-detb">${body}</div></details>`;
var DW_DT='dan',DW_DQ='';
// §231 사전: 단보루 태그 찾기(danbooru-ko.js) · NovelAI 태그 · NovelAI 팁 — 태그는 NovelAI 문법으로 보여 줌
const DICT_TABS=[['dan','단보루 태그'],['nai','NovelAI 태그'],['naitip','NovelAI 팁']];
// (태그:1.2) → 1.2::태그:: (가중치 범위 0.6~0.8도) · LoRA·BREAK는 빼기
const naiTxt=s=>String(s||'').replace(/<lora:[^>]+>/gi,'').replace(/\bBREAK\b/g,',').replace(/\(((?:[^():]|\([^()]*\))+):([\d.]+(?:~[\d.]+)?)\)/g,'$2::$1::').replace(/\s*,\s*(,\s*)+/g,', ').replace(/^\s*,\s*|\s*,\s*$/g,'').trim();
// 단보루 태그: 한국어 이름 · 영어 태그 · 키워드로 찾기(성인용 분류는 뺌) · 게시물 많은 순 200줄
const DAN_MAX=200;
function danRows(q,cp){const D=window.DANBOORU_KO;if(!D)return null;const M=window.DANBOORU_KO_MAJOR||[],n=koNorm(q),hit=r=>!n||koNorm(r[0]).includes(n)||koNorm(r[1]).includes(n)||koNorm(r[2]).includes(n);
  const out=[];for(const r of D){if(r[3]===9||!hit(r))continue;out.push(r);if(!n&&out.length>=DAN_MAX)break}
  out.sort((a,b)=>(b[5]||0)-(a[5]||0));return out.slice(0,DAN_MAX).map(r=>[cp(r[0]),r[1],M[r[3]]||'',String(r[2]||'').split(',').slice(0,3).join(', '),(r[5]||0).toLocaleString()])}
function dictRows(){const D=naiDB(),cp=t=>{t=naiTxt(t);return t?`<code class="dw-cp" data-sdcp="${esc(t)}" title="눌러서 복사">${esc(t)}</code>`:''};
  if(!DICT_TABS.some(t=>t[0]===DW_DT))DW_DT='dan';
  switch(DW_DT){
    case'dan':{const r=danRows(DW_DQ.trim(),cp);if(!r){koLoad().then(()=>{if(CT_TAB==='info')renderConti()});return{h:['태그','한국어','분류','키워드','게시물'],r:[],wait:true}}return{h:['태그','한국어','분류','키워드','게시물'],r,dan:true}}
    case'nai':return{h:['분류','태그','효과'],r:(D.nai?.tags||[]).map(t=>[t[0],cp(t[1]),t[2]])};
    case'naitip':{const P=D.nai?.presets||{};return{h:['영역','항목','내용'],r:[...(D.nai?.parts||[]).map((x,i)=>['그림체 4요소',String(i+1),x]),['추천 프리셋','퀄리티(프롬프트 끝)',cp(P.pos)],['추천 프리셋','제외 태그',cp(P.neg)],...(D.nai?.tips||[]).map(x=>x)]}}
  }return{h:[],r:[]}}
function dictView(){const R=dictRows(),{h,r}=R,q=DW_DQ.trim().toLowerCase(),plain=s=>String(s).replace(/<[^>]+>/g,''),rows=q&&!R.dan?r.filter(x=>x.some(c=>plain(c).toLowerCase().includes(q))):r;
  return `<div class="dw-dict"><div class="dw-dtabs" role="tablist">${DICT_TABS.map(([k,t])=>`<button type="button" class="dw-chip" data-dictt="${k}" aria-pressed="${DW_DT===k}">${t}</button>`).join('')}</div>
    <input class="dw-dq" type="search" data-sddq value="${esc(DW_DQ)}" placeholder="${DW_DT==='dan'?'찾기 (예: 미소, 벚꽃, smile)':'찾기 (예: cowboy shot, 프리셋)'}" aria-label="사전 찾기"><p class="dw-note">${R.wait?'단보루 태그 DB를 불러오는 중…':R.dan?`${rows.length}줄${rows.length>=DAN_MAX?' (많이 쓰는 순 200줄까지)':''} · 한국어·영어·키워드로 찾아요 · 태그를 누르면 복사돼요`:`${rows.length}줄 · 태그를 누르면 복사돼요(NovelAI 문법)`}</p>
    <div class="dw-tblw"><table class="dw-tbl dw-dtbl"><thead><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map(x=>`<tr>${x.map(c=>`<td>${/^<code/.test(String(c))?c:esc(String(c||''))}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${h.length}">찾는 줄이 없어요</td></tr>`}</tbody></table></div></div>`}
// 「정보」 탭: 사전(§231 단보루 태그 · NovelAI 태그 · NovelAI 팁)
function drawInfoView(L){const sc=SCENES[SCUR],D=naiDB();
  return `<div class="ct-head"><div class="ct-hrow"><h2 data-work>정보</h2></div><p class="ct-sub">${esc(sc.title||'제목 없는 씬')} · 사전</p></div>
    <div class="dw-panels dw-info">${dwDet('dict',`<b>사전</b><span>단보루 태그 · NovelAI 태그 ${(D.nai?.tags||[]).length}개 · NovelAI 팁</span>`,dictView(),true)}</div>`}
function drawView(L){const sc=SCENES[SCUR],n=L.length;
  const nF=L.filter(x=>pickedOf(x.i)).length,pct=Math.round(nF/n*100),todoD=naiTodo('draw').length,todoF=naiTodo('refine').length;
  const head=`<div class="ct-head"><div class="ct-hrow"><h2 data-work>${esc(sc.title||'제목 없는 씬')}</h2><span class="grow"></span><label class="link dw-bulk" title="파일 이름 순서대로 그림이 없는 컷에 차례로 들어가요">그림 여러 장 넣기<input type="file" accept="image/*" multiple hidden data-dwbulk></label></div>
    <div class="ct-ratio"><label>컷 비율 기준 <select data-ratioref aria-label="컷 비율 기준">${ratioOptions()}</select></label><small>식자·대사는 그림에 넣지 않아요</small></div>
    <div class="dw-ai dw-finrow"><span class="dw-flow">그리기 → 후보에서 고르기 → 다듬기</span><button type="button" class="tpill" data-naifinall="draw"${RUN_ALL.nai||!todoD?' disabled':''}>모든 컷 그리기 <small>${todoD}컷</small></button><button type="button" class="tpill" data-naifinall="refine"${RUN_ALL.nai||!todoF?' disabled':''}>모든 컷 다듬기 <small>${todoF}컷</small></button></div>
    ${runAllHtml()}
    <p class="ct-sub">${nF===n?'모든 컷에 그림이 있어요 · 고칠 곳은 「인페인트」 탭에서':`그림 ${nF}/${n}컷 — 「그리기」를 누르면 NovelAI가 컷 글로 바로 그려요 · 무엇을 그릴지는 컷마다 「그리기 전에 확인」에서 봐요`}</p>
    <div class="ct-progw"><div class="ct-prog" role="progressbar" aria-label="그림이 있는 컷" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${nF}"><i style="width:${pct}%"></i></div><span>${nF}/${n}</span></div></div>
    <nav class="ct-nav" aria-label="컷 이동"><div class="ct-dots">${L.map(({i})=>{const f=pickedOf(i);return `<button type="button" class="ct-dot${f?' on':''}${i===CT_CUR?' cur':''}" data-ctgo="${i}" title="${i+1}번 컷 · ${f?'그림 있음 · '+candFrom(f):'비어 있음'}">${f?'✓':i+1}</button>`}).join('')}</div>
      <label class="ct-filter"><span>그림 없는 컷만</span><input type="checkbox" role="switch" data-ctempty${CT_EMPTY?' checked':''}><i aria-hidden="true"></i></label>
      <button type="button" class="tpill dw-vbtn" data-dwview="" title="컷마다 후보를 크게 넘겨 보고 골라요 · ←→ 후보 · ↑↓ 컷 · Enter 고르기">크게 보기</button>
      <span class="ct-keys" title="J·K 다음·이전 컷"><span><kbd>J</kbd><kbd>K</kbd>이동</span></span></nav>
    <p class="dw-artline">작화 <b>${esc(artRecipeName()||(artTags()?'직접 조립':'정하지 않음'))}</b> · NovelAI ${NAICOM.steps} steps · Guidance ${NAICOM.cfg} · ${esc(NAICOM.sampler)} · ${NAICOM.size==='free'?'Opus 무료 크기':'긴 쪽 1408'} <button type="button" class="link" data-view="art">작화에서 바꾸기</button></p>`;  // §233 공통 세팅은 작화 단계로
  return head+L.map(x=>{const {p,i,o}=x,fi=pickedOf(i);
    return `<article class="ccard dcard${i===CT_CUR?' cur':''}" data-ct="${i}"${CT_EMPTY&&fi?' hidden':''}>
      <header><b class="ct-no">컷 ${i+1}</b><div class="ct-beat"><p data-work>${esc(p.act)}</p>${(p.dialogs||[]).length?`<span class="dw-dlg">${esc(p.dialogs.map(d=>`${d.who?d.who+' ':''}"${d.text}"`).join(' · '))} <small>그림에 안 넣음 · 표정 근거</small></span>`:''}<small>${esc([p.shot,p.ang,p.emo].filter(Boolean).join(' · '))} · ${o.size.w}×${o.size.h}</small></div><button type="button" class="ct-edbtn" data-ctedit="${i}" aria-expanded="${CT_EDIT.has(i)}" title="이 컷의 샷·앵글·감정·길이·칸 높이를 고쳐요 · 씬·편집·NovelAI 프롬프트가 모두 같은 값을 봐요">${CT_EDIT.has(i)?'수정 닫기':'이 컷 수정'+(ctNote(i).trim()||['shot','ang','emo','h'].some(f=>p.dir&&p.dir[f]!=null)?' •':'')}</button><button type="button" class="ct-del" data-ctdel="${i}" title="이 컷을 씬에서 지워요 · Ctrl+Z로 되돌리기" aria-label="${i+1}번 컷 지우기">지우기</button></header>
      ${CT_EDIT.has(i)?ctEditor(p,i).replace(/<button type="button" class="tpill[^"]*" data-ctregen="\d+"[^>]*>[\s\S]*?<\/button>/,'').replace('컷 프롬프트 생성(씬 전체)에도 같이 보내요','NovelAI 프롬프트에 바로 들어가요'):''}
      ${naiFinHtml(x)}
    </article>`}).join('')+(CT_EMPTY&&nF===n?'<p class="empty ct-alldone">모든 컷에 그림이 있어요</p>':'')}
// ---------- 이벤트 ----------
(function(){const el=$('#conti');if(!el)return;
  const rerenderKeep=()=>{const a=document.activeElement,sel=a&&a.matches('[data-sddq]')?['[data-sddq]',a.selectionStart]:null;renderConti();if(sel){const b=document.querySelector('#conti '+sel[0]);if(b){b.focus();try{b.setSelectionRange(sel[1],sel[1])}catch(_){}}}};
  el.addEventListener('click',e=>{const t=e.target;
    const wi=t.closest('[data-dwinp]');if(wi){const i=+wi.dataset.dwinp,has=!!inpSrcOf(i);CT_CUR=i;CT_TAB='inpaint';try{localStorage.setItem('rough-ct-tab',CT_TAB)}catch(_){}  // §208 컷 카드 → 인페인트
      if(has&&!INP.busy&&INP.i!==i)INP.i=-1;renderConti();if(!has)toast(`${i+1}번 컷은 고른 그림이 없어요 · 인페인트에서 그림을 넣어 주세요`,3200);return}
    const tab=t.closest('[data-cttab]');if(tab){CT_TAB=tab.dataset.cttab;try{localStorage.setItem('rough-ct-tab',CT_TAB)}catch(_){}renderConti();return}
    const sl=t.closest('[data-dslot]');if(sl){target={kind:'dslot',key:sl.dataset.dslot};const inp=document.createElement('input');inp.type='file';inp.accept='image/*';inp.onchange=()=>inp.files[0]&&drawAttach(inp.files[0],sl.dataset.dslot);inp.click();return}
    if(t.closest('[data-dwinfer]')){drawInfer(()=>drawInfer(null,true),true);return}
    const rg2=t.closest('[data-dwregen]');if(rg2){e.stopPropagation();const i=+rg2.dataset.dwregen;drawRegenCut(i,rg2.closest('.ct-edit')?.querySelector('textarea')?.value.trim()||'');return}
    const rg=t.closest('[data-dwrough]');if(rg){drawUseRough(+rg.dataset.dwrough);return}
    const dt=t.closest('[data-dictt]');if(dt){DW_DT=dt.dataset.dictt;DW_OPEN.add('dict');renderConti();return}
    const dc=t.closest('[data-sdcp]');if(dc){copyText(dc.dataset.sdcp);return}
    const vw=t.closest('[data-dwview]');if(vw){const[a,k]=vw.dataset.dwview.split('|');dwViewOpen(a===''?CT_CUR:+a,k);return}
    const ke=t.closest('[data-koendclr]');if(ke){const i=+ke.dataset.koendclr,a={...(cutEdit(i,'sdadd')||{})};delete a.__끝;setCutEdit(i,'sdadd',Object.keys(a).length?a:null);renderConti();return}});
  el.addEventListener('toggle',e=>{const d=e.target;if(!d.matches||!d.matches('[data-dwdet]'))return;const k=d.dataset.dwdet;if(d.open){DW_OPEN.add(k);DW_SHUT.delete(k)}else{DW_OPEN.delete(k);DW_SHUT.add(k)}},true);
  el.addEventListener('focusin',e=>{const sl=e.target.closest('[data-dslot]');if(sl)target={kind:'dslot',key:sl.dataset.dslot}});
  el.addEventListener('dragover',e=>{const s=e.target.closest('[data-dslot]');if(s){e.preventDefault();s.classList.add('over')}});
  el.addEventListener('dragleave',e=>e.target.closest('[data-dslot]')?.classList.remove('over'));
  el.addEventListener('drop',e=>{const s=e.target.closest('[data-dslot]');if(!s)return;e.preventDefault();e.stopPropagation();s.classList.remove('over');const f=[...e.dataTransfer.files].find(f=>f.type.startsWith('image/'));if(f)drawAttach(f,s.dataset.dslot)});
  el.addEventListener('change',e=>{const t=e.target;if(t.matches('[data-dwbulk]')){drawBulkDraft(t.files);t.value='';return}
    if(t.matches('[data-ctf],[data-ctfit]')&&CT_TAB==='draw'){const i=+t.closest('.ct-edit')?.dataset.i;if(i>=0&&pickedOf(i)){DW_ADJ.add(i);renderConti()}}
  });
  el.addEventListener('input',e=>{const t=e.target;
    if(t.matches('[data-sddq]')){DW_DQ=t.value;clearTimeout(window._sdb);window._sdb=setTimeout(rerenderKeep,350);return}});
})();
