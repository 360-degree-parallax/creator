// 러프 본체 9/9 — 콘티 「그림 작업」 탭: 글콘티 + 컷별 ① 레퍼런스 → ② NovelAI 초안 → ③ NovelAI 완성(§227 SD WebUI 모드 없앰). 식자·대사는 그림에 넣지 않음
// - 이어서 하는 작업도 그대로: 지금 씬의 컷 글·Claude 컷 프롬프트·러프 불러오기 그림(IMG.rough)·컷 그림(IMG.cut)을 같은 자리에서 읽음
// - 레퍼런스 = IMG.sketch(처음엔 비어 있음 · 러프 불러오기 그림은 「러프 그림 쓰기」로 옮겨 올 수 있음), 초안 = IMG.draft, 마감 = IMG.cut(편집 화면이 쓰는 컷 그림)
// - 캐릭터 블록(SD 작업 DB의 캐릭터 블록 · rough/sd-db.js): 얼굴·의상·표정을 NovelAI 문법으로 바꿔 인물 프롬프트에 넣음(naiAdjust)
var CT_TAB='prompt';try{CT_TAB=localStorage.getItem('rough-ct-tab')||'prompt'}catch(_){}
var NAI_STR=0.7;try{const v=+localStorage.getItem('rough-nai-str');if(v>=0.3&&v<=0.95)NAI_STR=v}catch(_){}
var NAI_REF_STR=0.35;try{const v=+localStorage.getItem('rough-nai-refstr');if(v>=0.1&&v<=0.9)NAI_REF_STR=v}catch(_){}  // 레퍼런스(색이 있는 초안)를 넣은 컷의 img2img 세기 — 낮을수록 그림을 그대로
var SDBASE={};try{SDBASE=JSON.parse(localStorage.getItem('rough-sd-base')||'{}')}catch(_){SDBASE={}}
const saveSdBase=()=>{try{localStorage.setItem('rough-sd-base',JSON.stringify(SDBASE))}catch(_){}};
function ctTabs(){const cur=CT_TAB||'prompt';return `<div class="ct-tabs" role="tablist" aria-label="콘티 보기">${[['prompt','프롬프트'],['draw','그림 작업'],['inpaint','인페인트'],['info','정보']].map(([v,t])=>`<button type="button" role="tab" data-cttab="${v}" aria-selected="${cur===v}">${t}</button>`).join('')}</div>`}

const sdName=t=>String(t).trim().replace(/^\(+|\)+$/g,'').replace(/:[\d.]+$/,'').trim().toLowerCase();
const SD_FRAME={설정:'very wide shot, full body',전경:'full body, wide shot',전신:'full body',중경:'cowboy shot',클로즈업:'portrait, close-up','효과 배경':'upper body',디테일:'close-up'};
const SD_ANG={하이앵글:'from above',로우앵글:'from below',탑뷰:'from above, top-down'};
function sdTags(s){return String(s||'').split(',').map(x=>x.trim()).filter(Boolean)}
const uniqTags=a=>{const s=new Set();return a.filter(t=>{const k=sdName(t);if(!k||s.has(k))return false;s.add(k);return true})};
// ---------- SD 작업 DB(rough/sd-db.js) — 캐릭터 블록·톤·태그 사전(NovelAI로 바꿔 씀) ----------
const SDK=()=>window.SD_DB||{};
const kitOf=name=>{const k=SDBASE[name]?.kit;return k&&SDK().kit?.[k]||null};
// 컷별 영역 추가 태그 {영역 이름: '태그, 태그'} — 앞뒤 쉼표는 정리
function sdAddOf(i){const a=sdEdit(i,'sdadd')||{},o={};for(const k in a){const v=String(a[k]||'').trim().replace(/^,+|,+$/g,'').trim();if(v)o[k]=v}return o}
const sdEdit=(i,f)=>{const k=cutIdxOf(state.panels[i]);return k<0?null:(SCENES[SCUR].pageEdits||[])[k]?.[f]??null};
function setSdEdit(i,f,v){const k=cutIdxOf(state.panels[i]);if(k<0)return;const E=SCENES[SCUR].pageEdits||=[],ed=E[k]||=({});if(v==null)delete ed[f];else ed[f]=v;saveScenes()}
// 표정 블록(블록을 쓰는 인물만): 컷 감정 → 블록, 그 인물 대사가 있으면 입 벌린 웃음(pageEdits[컷].sdexpr로 바꿈)
function sdExprOf(x,main,key='sdexpr'){const K=kitOf(main);if(!K)return null;const v=sdEdit(x.i,key);let id=v!=null?v:(K.exprByEmo?.[x.p.emo]||'');
  if(v==null&&id&&(x.p.dialogs||[]).some(d=>d.who===main)&&(id==='playful'||id==='closed'))id='talk';return id&&K.expr[id]?{id,...K.expr[id]}:null}
// 컷의 자세·표정·구도·바탕 태그(글콘티 해석 + 샷·앵글 + 감정 + 장소 + 보이는 소품)
function sdCutTags(x){const o=x.o,p=x.p,who=(o.layerCast||[]).map(c=>c.name),main=o.who||who[0]||'';
  const act=uniqTags([...((o.read?.per||{})[main]||[]),...((o.read?.spatial)||[])]).filter(t=>!/^(motion blur)$/.test(t));
  const expr=(NAI.EXPR?.[p.emo]||[]).slice(0,3),frame=SD_FRAME[p.shot]||'cowboy shot',ang=SD_ANG[p.ang]||'',place=(o.place||[]).filter(t=>!/^(indoors|outdoors)$/.test(t));
  const props=(o.props||[]).flatMap(v=>sdTags(v.tags));
  if(!who.length)return{act:[],expr:[],frame:sdTags(frame).filter(t=>!/^(full body|cowboy shot|upper body|portrait)$/.test(t)),ang:sdTags(ang),bg:place.length?place:['white background','simple background'],place,props,looking:[]};
  return{act,expr,frame:sdTags(frame),ang:sdTags(ang),bg:place.length?place:['white background','simple background'],place,props,looking:act.some(t=>/^looking/.test(t))?[]:['looking at viewer']}}
const naiProgHtml=(i,what)=>`<div class="dw-pbar"><div class="ct-prog dw-indet" role="progressbar" aria-label="${i+1}번 컷 ${what}"><i></i></div><span>${what}</span></div>`;
var RUN_ALL={nai:null};
function runAllHtml(){const r=RUN_ALL.nai;if(!r)return'';const pc=Math.round(r.k/r.n*100),t=r.t||'모든 컷 NovelAI 마감';
  return `<div class="ct-progw dw-allbar"><b>${t}</b><div class="ct-prog" role="progressbar" aria-label="${t}" aria-valuemin="0" aria-valuemax="${r.n}" aria-valuenow="${r.k}"><i style="width:${pc}%"></i></div><span>${r.k}/${r.n}컷${r.cur!=null?` · 지금 ${r.cur+1}번 컷`:''}</span></div>`}

// ---------- 그림 칸 ----------
const dImg=(i,kind)=>{const sid=SCENES[SCUR].id;return kind==='sketch'?IMG.sketch[sketchId(sid,i)]:kind==='draft'?IMG.draft[draftId(sid,i)]:cutImg(SCUR,i,state.panels[i])};
// ① 칸 그림이 색이 있는 초안(레퍼런스)인지 선화 스케치인지: 채도 있는 화소가 12% 넘으면 레퍼런스
async function imgIsColor(src){try{const im=await new Promise((ok,no)=>{const x=new Image();x.onload=()=>ok(x);x.onerror=no;x.src=src});const c=document.createElement('canvas');c.width=c.height=48;const g=c.getContext('2d');g.drawImage(im,0,0,48,48);const d=g.getImageData(0,0,48,48).data;let n=0;
  for(let k=0;k<d.length;k+=4){const r=d[k],gg=d[k+1],b=d[k+2],mx=Math.max(r,gg,b),mn=Math.min(r,gg,b);if(mx>40&&(mx-mn)/mx>0.22&&mx-mn>28)n++}return n/(48*48)>0.12}catch(_){return false}}
const refMode=i=>{const v=sdEdit(i,'dwref');if(v)return v;const r=dImg(i,'sketch');return r&&r.color?'ref':'sketch'};
async function drawAttach(file,key,auto){const [i,kind]=String(key).split('|');const n=+i;if(!file||!file.type.startsWith('image/'))return;
  if(kind==='final'){await attachCuts([file],n);renderConti();return}
  const im=await shrink(file,1216),sid=SCENES[SCUR].id,id=kind==='sketch'?sketchId(sid,n):draftId(sid,n),o={...im,id,kind,idx:n};if(kind==='sketch'){o.color=await imgIsColor(im.src);if(sdEdit(n,'dwref'))setSdEdit(n,'dwref',null)}if(kind==='draft'&&file.naiOrig){o.orig=file;o.ow=file.naiOrig.w;o.oh=file.naiOrig.h}
  (kind==='sketch'?IMG.sketch:IMG.draft)[id]=o;idb.put(o);renderConti();
  if(kind==='sketch'){if(auto!==false)toast(`${n+1}번 컷 레퍼런스를 넣었어요 · ${o.color?'색이 있는 그림이라 색·옷·배경까지 따라':'선화라 선을 따라'} 그려요 · 「② 초안 만들기」를 눌러 주세요`,2800)}else toast(`${n+1}번 컷 초안을 넣었어요`)}
// 스케치를 NovelAI 크기(64 배수) 캔버스에 맞춰 넣은 PNG(흰 여백) — img2img 바탕 그림
async function sketchBase(src,w,h){const im=await new Promise((ok,no)=>{const x=new Image();x.onload=()=>ok(x);x.onerror=no;x.src=src});const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,w,h);
  const k=Math.min(w/im.naturalWidth,h/im.naturalHeight),iw=im.naturalWidth*k,ih=im.naturalHeight*k;g.drawImage(im,(w-iw)/2,(h-ih)/2,iw,ih);return c.toDataURL('image/png').split(',')[1]}
// 레퍼런스 컷은 레퍼런스 그림 비율로 만듦(흰 여백이 낮은 세기에서 그대로 남지 않게) · 스케치는 컷 비율
const draftDim=x=>{const r=dImg(x.i,'sketch');return refMode(x.i)==='ref'&&r&&r.w&&r.h?[r.w,r.h]:[x.o.size.w,x.o.size.h]};
function draftOpts(x){const o=x.o,dd=draftDim(x),sz=window.RoughNaiApi?RoughNaiApi.size(dd[0],dd[1]):dd;
  const opts=cutOpts(o,cutRefNames(o).map(()=>'x'));opts.prompt=sdTags(o.base).filter(t=>!/^(negative space)$/.test(sdName(t))).join(', ');opts.width=sz[0];opts.height=sz[1];
  const st=sdEdit(x.i,'naistr');opts.strength=st!=null?+st:refMode(x.i)==='ref'?NAI_REF_STR:NAI_STR;opts.image='x';naiAdjust(x,opts);return opts}
// ---------- NovelAI 조절(컷마다): 표정 블록(블록 인물) · 톤 · 세기 — SD 블록을 NovelAI 문법으로 바꿔 넣음 ----------
// SD → NovelAI: LoRA·LoRA 트리거·BREAK 빼기, (태그:1.2) → 1.2::태그::, 문장형 태그는 painterly로, NovelAI가 모르는 SD 전용 말은 뺌
const NAI_SDONLY=/^(symmetrical face|head straight|shoulders level|natural fabric drape|soft hem|male focus)$/;
const nName=t=>String(t).trim().replace(/^-?[\d.]+::(.+?)::$/,'$1').replace(/^[{\[]+|[}\]]+$/g,'').replace(/^\((.+):[\d.]+\)$/,'$1').replace(/^\(+|\)+$/g,'').trim().toLowerCase();
function naiFromSd(str){const trig=new Set(Object.values(SDK().kit||{}).flatMap(k=>(k.loras||[]).flatMap(l=>sdTags(l.trigger))).map(t=>t.toLowerCase()));
  return sdTags(String(str||'').replace(/<lora:[^>]+>/g,',').replace(/\bBREAK\b/g,',').replace(/\n/g,',')).map(t=>{const m=t.match(/^\((.+):([\d.]+)\)$/),name=(m?m[1]:t.replace(/^\(+|\)+$/g,'')).trim(),w=m?+m[2]:1,n=name.toLowerCase();
    if(/^emphasize a blend/.test(n))return'painterly, anime coloring';if(trig.has(n)||NAI_SDONLY.test(n))return null;return w!==1?`${w}::${name}::`:name}).filter(Boolean).flatMap(sdTags)}
const naiUniq=a=>{const s=new Set();return a.filter(t=>{const n=nName(t);if(!n||s.has(n))return false;s.add(n);return true})};
function naiAdjust(x,opts){const o=x.o,T=sdCutTags(x),who=(o.layerCast||[]).map(c=>c.name),main=o.who||who[0]||'',K=kitOf(main);
  const C=null,E=sdExprOf(x,main,sdEdit(x.i,'naiexpr')!=null?'naiexpr':'sdexpr'),tn=sdEdit(x.i,'naitone')??sdEdit(x.i,'sdtone'),TN=tn&&SDK().tone?.[tn];  // §225 표정·톤 칸
  let P=sdTags(opts.prompt),N=sdTags(String(opts.negative||'').replace(/\n/g,','));
  if(C){P=naiUniq([...P,...naiFromSd(C.pos)]);N=naiUniq([...naiFromSd(C.neg),...N])}
  if(K&&opts.chars&&opts.chars.length){const ci=Math.max(0,(o.chars||[]).findIndex(c=>c.name===main)),ch=opts.chars[ci];
    if(ch){const full=T.frame.includes('full body'),cow=T.frame.includes('cowboy shot'),wear=K.costume?(full?K.costume.full:cow?`${K.costume.upper}, ${K.costume.waist}`:K.costume.upper):'';
      const look=naiFromSd(`${K.face}, ${wear}`).filter(t=>!/barefoot|visible ankles|pants gathered/.test(nName(t))||full);
      ch.prompt=naiUniq([...sdTags(ch.prompt).slice(0,1).filter(t=>/^(boy|girl|1boy|1girl)$/.test(nName(t))),...look,...(E?naiFromSd(E.pos):[]),...sdTags(ch.prompt)]).join(', ')}}
  if(E&&!K)P=naiUniq([...P,...naiFromSd(E.pos)]);if(E)N=naiUniq([...naiFromSd(E.neg),...N]);
  if(TN){const rmP=new Set(TN.posRemove||[]),rmN=new Set(TN.negRemove||[]),rw=t=>{const n=nName(t);return TN.reweight&&TN.reweight[n]!=null?`${TN.reweight[n]}::${n}::`:t};
    P=naiUniq([...P.filter(t=>!rmP.has(nName(t))).map(rw),...naiFromSd((TN.posAdd||[]).join(', '))]);N=naiUniq([...N.filter(t=>!rmN.has(nName(t))).map(rw),...naiFromSd((TN.negAdd||[]).join(', '))])}
  opts.prompt=P.join(', ');opts.negative=N.join(', ');opts.adj={C,E,TN,K:!!K};return opts}
var DW_ADJ=new Set();  // 조절을 바꾼 뒤 아직 다시 안 만든 컷
// Claude 추론은 GPT 초안 단계에서 한 번만: 기존 컷 프롬프트 생성(규칙 해석 + DB 근거 → Claude)을 모든 컷 NovelAI 방식으로 돌려 태그를 받음
// 그 뒤 ② 초안 · ③ 완성은 이 결과를 가공만 함(추론 없음)
var DW_INFER=false,DW_INFER_FAIL='';
const drawSig=()=>SCENES[SCUR].id+':'+sigOf(naiPayload());
// 스케치 서명: 스케치를 바꾸면 그 컷만 다시 읽음(Claude 결과 컷에 sk로 남김)
const skSig=i=>{const x=dImg(i,'sketch');return x?`${x.id}:${x.src.length}:${x.src.slice(-24)}:${refMode(i)}`:''};
async function sketchJpeg(src,max=768){const im=await new Promise((ok,no)=>{const x=new Image();x.onload=()=>ok(x);x.onerror=no;x.src=src});const k=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.naturalWidth*k));c.height=Math.max(1,Math.round(im.naturalHeight*k));
  const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(im,0,0,c.width,c.height);return c.toDataURL('image/jpeg',0.85).split(',')[1]}
function drawAiState(){const ai=ainFor(),idx=state.panels.map((p,i)=>i);if(!ai)return{need:true,why:'none'};if(ai.stale)return{need:true,why:'stale',at:ai.at};
  const cut=i=>ai.cuts.find(c=>c.n===i+1),miss=idx.filter(i=>!cut(i)||!String(cut(i).base||'').trim()),sk=idx.filter(i=>skSig(i)&&cut(i)?.sk!==skSig(i));
  return{need:miss.length+sk.length>0,why:miss.length?'gpt':sk.length?'sketch':'ok',at:ai.at,miss,sk}}
// 결과가 살아 있으면(씬 글 그대로) 스케치가 새로 들어온 컷·태그가 빈 컷만 다시 읽고, 아니면 씬 전체를 읽음. 스케치가 있는 컷은 스케치 그림을 같이 보냄
async function drawInfer(then,force){const A=drawAiState();if(!force&&!A.need)return true;if(!force&&DW_INFER_FAIL===drawSig())return true;  // 한 번 실패하면 다음 누름은 규칙 초안으로
  if(needKey()){openKey(then);return false}if(DW_INFER)return false;DW_INFER=true;renderConti();
  const part=!force&&(A.why==='gpt'||A.why==='sketch')?[...new Set([...(A.miss||[]),...(A.sk||[])])].sort((a,b)=>a-b):null;
  const withSk=state.panels.map((p,i)=>i).filter(i=>dImg(i,'sketch')&&(!part||part.includes(i)));let sketches=[];
  try{sketches=await Promise.all(withSk.map(async i=>({n:i+1,kind:refMode(i),data:await sketchJpeg(dImg(i,'sketch').src,refMode(i)==='ref'?1024:768),media:'image/jpeg'})))}catch(_){sketches=[]}
  const ok=await naiRefine({gen:'nai',merge:true,then,sketches,skSig:Object.fromEntries(withSk.map(i=>[i+1,skSig(i)])),only:part?part.map(i=>i+1):null});
  DW_INFER=false;if(!ok){DW_INFER_FAIL=drawSig();toast('Claude 추론을 못 했어요 · 한 번 더 누르면 규칙 초안 프롬프트로 만들어요',3200)}else DW_INFER_FAIL='';renderConti();return ok}
// §227 ② 초안 · ③ 완성 모두 NovelAI(app-naifin.js naiFin) — 예전 이름은 그대로 둠
const drawDraft=(i,noInfer)=>naiFin(i,noInfer,'draft'),drawDraftAll=()=>naiFinAll('draft');
// 「이 컷 수정」에서: 요청·바꾼 값으로 그 컷만 Claude가 다시 읽고(스케치 함께) GPT 초안 다시
async function drawRegenCut(i,req){setCtNote(i,req);if(!dImg(i,'sketch')){toast('먼저 이 컷 스케치를 넣어 주세요');return}if(needKey()){openKey(()=>drawRegenCut(i,req));return}if(DW_INFER)return;
  DW_INFER=true;renderConti();let sketches=[];try{sketches=[{n:i+1,kind:refMode(i),data:await sketchJpeg(dImg(i,'sketch').src,refMode(i)==='ref'?1024:768),media:'image/jpeg'}]}catch(_){}
  const ok=await naiRefine({gen:'nai',merge:true,only:[i+1],sketches,skSig:{[i+1]:skSig(i)},then:()=>drawRegenCut(i,req)});DW_INFER=false;renderConti();if(ok)await drawDraft(i,true)}
async function drawUseRough(i){const r=IMG.rough[roughId(SCENES[SCUR].id,i)];if(!r)return;const b=await (await fetch(r.src)).blob();await drawAttach(new File([b],`cut-${i+1}-rough.png`,{type:b.type||'image/png'}),`${i}|sketch`)}
async function drawBulkSketch(files){const fs=[...files].filter(f=>f.type.startsWith('image/')).sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));const n=state.panels.length;let k=0;
  for(const f of fs){while(k<n&&dImg(k,'sketch'))k++;if(k>=n)break;await drawAttach(f,`${k}|sketch`,false);k++}toast(`레퍼런스 ${Math.min(fs.length,n)}장을 빈 컷에 넣었어요 · 「모든 컷 초안」을 누르면 차례로 만들어요`,2600)}

// ---------- 화면 ----------
var DW_OPEN=new Set(),DW_SHUT=new Set();  // 펼친·접은 칸(다시 그려도 유지)
// §190 크게 보기 — 컷마다 ① 레퍼런스 · ② 초안 · ③ 완성을 화면 가득. ←→ 단계(끝에서 다음·이전 컷으로) · ↑↓·J K 컷 · 1 2 3 단계 · Esc 닫기
const DWV_K=[['sketch','① 레퍼런스'],['draft','② 초안'],['final','③ 완성']];
var DWV=null;
function dwViewList(){return naiCuts().map(x=>x.i).filter(i=>DWV_K.some(([k])=>dImg(i,k)))}
function dwViewOpen(i,k){const L=dwViewList();if(!L.length){toast('아직 크게 볼 그림이 없어요');return}
  if(!L.includes(i))i=L.find(n=>n>=i)??L[L.length-1];if(!k||!dImg(i,k))k=[...DWV_K].reverse().find(([q])=>dImg(i,q))[0];
  let d=document.getElementById('dwview');if(!d){d=document.createElement('dialog');d.id='dwview';d.className='dwv';d.setAttribute('aria-label','그림 크게 보기');document.body.appendChild(d);
    d.addEventListener('click',e=>{const t=e.target;const b=t.closest('[data-dwv]');if(b){const[a,q]=b.dataset.dwv.split('|');if(a==='x')return d.close();if(a==='s')return dwViewStep(+q);if(a==='c')return dwViewCut(+q);DWV={i:+a,k:q};return dwViewDraw()}
      if(t===d||t.classList.contains('dwv-stage'))d.close()});
    d.addEventListener('keydown',e=>{const k=e.key;if(k==='ArrowRight'||k==='ArrowLeft'){e.preventDefault();dwViewStep(k==='ArrowRight'?1:-1)}else if(k==='ArrowDown'||k==='ArrowUp'||k==='j'||k==='k'||k==='J'||k==='K'||k==='PageDown'||k==='PageUp'){e.preventDefault();dwViewCut(/Down|j|J/.test(k)?1:-1)}
      else if(k>='1'&&k<=String(DWV_K.length)){const q=DWV_K[+k-1][0];if(dImg(DWV.i,q)){DWV.k=q;dwViewDraw()}}e.stopPropagation()});
    d.addEventListener('close',()=>{if(DWV){CT_CUR=DWV.i;DWV=null;if(CT_TAB==='draw'){renderConti();document.querySelector(`#conti .dcard[data-ct="${CT_CUR}"]`)?.scrollIntoView({block:'nearest'})}}})}
  DWV={i,k};dwViewDraw();if(!d.open)d.showModal()}
// 단계 넘기기: 이 컷의 다음 그림 → 없으면 다음 컷의 첫 그림
function dwViewStep(dir){const L=dwViewList(),all=L.flatMap(i=>DWV_K.filter(([k])=>dImg(i,k)).map(([k])=>[i,k])),n=all.findIndex(([i,k])=>i===DWV.i&&k===DWV.k),m=all[n+dir];if(!m)return;DWV={i:m[0],k:m[1]};dwViewDraw()}
// 컷 넘기기: 같은 단계 그림이 있으면 그것, 없으면 그 컷의 가장 나중 단계
function dwViewCut(dir){const L=dwViewList(),n=L.indexOf(DWV.i),i=L[n+dir];if(i==null)return;DWV={i,k:dImg(i,DWV.k)?DWV.k:[...DWV_K].reverse().find(([q])=>dImg(i,q))[0]};dwViewDraw()}
function dwViewDraw(){const d=document.getElementById('dwview');if(!d||!DWV)return;const {i,k}=DWV,L=dwViewList(),n=L.indexOf(i),im=dImg(i,k),p=state.panels[i]?.p||naiCuts().find(x=>x.i===i)?.p||{};
  const lab=DWV_K.find(q=>q[0]===k)[1],all=L.flatMap(c=>DWV_K.filter(([q])=>dImg(c,q)).map(([q])=>c+q)),pos=all.indexOf(i+k);
  d.innerHTML=`<header class="dwv-top"><b>컷 ${i+1}</b><small>${n+1} / ${L.length}컷</small><div class="dwv-tabs" role="tablist">${DWV_K.map(([q,t],j)=>`<button type="button" role="tab" data-dwv="${i}|${q}" aria-selected="${q===k}"${dImg(i,q)?'':' disabled'}><kbd>${j+1}</kbd>${t}</button>`).join('')}</div><span class="dwv-act">${esc(p.act||'')}</span><button type="button" class="dwv-x" data-dwv="x" aria-label="닫기 (Esc)">✕</button></header>
    <div class="dwv-stage"><button type="button" class="dwv-nav l" data-dwv="s|-1"${pos<=0?' disabled':''} aria-label="이전 그림 (←)">‹</button><img src="${im.src}" alt="${i+1}번 컷 ${lab}"><button type="button" class="dwv-nav r" data-dwv="s|1"${pos>=all.length-1?' disabled':''} aria-label="다음 그림 (→)">›</button></div>
    <footer class="dwv-strip">${L.map(c=>`<div class="dwv-cut${c===i?' cur':''}"><small>${c+1}</small>${DWV_K.map(([q,t])=>{const m=dImg(c,q);return m?`<button type="button" data-dwv="${c}|${q}" aria-pressed="${c===i&&q===k}" title="컷 ${c+1} ${t}"><img src="${m.src}" alt=""></button>`:''}).join('')}</div>`).join('')}</footer>
    <p class="dwv-help">← → 단계 · ↑ ↓ 컷 · 1 2 3 단계 · Esc 닫기</p>`;
  d.querySelector('.dwv-cut.cur')?.scrollIntoView({block:'nearest',inline:'center'});d.querySelector('.dwv-x').focus({preventScroll:true})}
const dwDet=(key,sum,body,open)=>`<details class="dw-det" data-dwdet="${esc(key)}"${(open&&!DW_SHUT.has(key))||DW_OPEN.has(key)?' open':''}><summary>${sum}</summary><div class="dw-detb">${body}</div></details>`;
var DW_DT='tag',DW_DQ='';
// §227 SD 사전은 NovelAI와 맞는 것만: 태그 사전 · 캐릭터 블록 · 톤 · 상황별 제외 태그 · 쓰지 말 태그 · NovelAI 태그 · NovelAI 팁 — 태그는 NovelAI 문법으로 보여 줌
const SD_DTABS=[['tag','태그 사전'],['block','캐릭터 블록'],['tone','톤 보정'],['neg','상황별 제외 태그'],['ban','쓰지 말 태그'],['nai','NovelAI 태그'],['naitip','NovelAI 팁']];
// (태그:1.2) → 1.2::태그:: (가중치 범위 0.6~0.8도) · LoRA·BREAK는 빼기
const naiTxt=s=>String(s||'').replace(/<lora:[^>]+>/gi,'').replace(/\bBREAK\b/g,',').replace(/\(((?:[^():]|\([^()]*\))+):([\d.]+(?:~[\d.]+)?)\)/g,'$2::$1::').replace(/\s*,\s*(,\s*)+/g,', ').replace(/^\s*,\s*|\s*,\s*$/g,'').trim();
function sdDictRows(){const D=SDK(),K=Object.values(D.kit||{})[0]||{},cp=t=>{t=naiTxt(t);return t?`<code class="dw-cp" data-sdcp="${esc(t)}" title="눌러서 복사">${esc(t)}</code>`:''};
  switch(DW_DT){
    case'tag':return{h:['분류','태그','효과','쓰는 이유','주의'],r:(D.dict||[]).map(d=>[d[0],cp(d[1]),d[2],d[3],d[4]])};
    case'block':return{h:['블록','프롬프트','제외 태그에 추가','메모'],r:[['얼굴',cp(K.face),'',K.faceNote||''],...(K.faceParts||[]).map(f=>['얼굴 · '+f[0],cp(f[1]),'',f[2]]),
      ...Object.values(K.expr||{}).map(e=>['표정 · '+e.label,cp(e.pos),cp(e.neg),e.note||'']),['의상 · 상반신',cp(K.costume?.upper),'',''],['의상 · 허리까지(뒤에 추가)',cp(K.costume?.waist),'',''],['의상 · 전신 상세',cp(K.costume?.full),'',''],
      ...(K.costumeParts||[]).map(c=>['의상 · '+c[0],cp(c[1]),'',c[2]]),...(K.costumeFix||[]).map(c=>['의상 · '+c[0],cp(c[1]),cp(c[2]),c[3]]),
      ...(D.props||[]).map(p=>['소품 · '+p[0],cp(p[1]),cp(p[2]),p[3]]),...(D.still?.targets||[]).map(t=>['정물·배경 · '+t[0],cp(t[1]),cp(t[2]),'']),
      ['인페인트 · 눈',cp(K.inpaint?.eye),'','인페인트 탭 「눈」'],['인페인트 · 입',cp(K.inpaint?.mouth),'','인페인트 탭 「입」'],['인페인트 · 목',cp(K.inpaint?.neck),'','인페인트 탭 「목 이음새」'],
      ...(K.exprTips||[]).map(t=>['표정 조절','','',t]),...(K.rules||[]).map(t=>['원칙','','',t])]};
    case'tone':return{h:['톤','프롬프트에 추가','제외 태그에 추가','메모'],r:Object.values(D.tone||{}).map(t=>[t.label,cp((t.posAdd||[]).join(', ')),cp((t.negAdd||[]).join(', ')),t.note||''])};
    case'neg':return{h:['상황','제외 태그 맨 앞에 추가','빼기'],r:(D.situNeg||[]).map(n=>[n[0],cp(n[1]),n[2]])};
    case'ban':return{h:['쓰지 말 태그','생기는 문제','대신 쓸 것'],r:[...(D.banned||[]).map(b=>[esc(b[0]),b[1],b[2]?cp(b[2]):'빼기']),['원칙',D.principle||'','']]};
    case'nai':return{h:['분류','태그','효과'],r:(D.nai?.tags||[]).map(t=>[t[0],cp(t[1]),t[2]])};
    case'naitip':{const P=D.nai?.presets||{};return{h:['영역','항목','내용'],r:[...(D.nai?.parts||[]).map((x,i)=>['그림체 4요소',String(i+1),x]),['추천 프리셋','퀄리티(프롬프트 끝)',cp(P.pos)],['추천 프리셋','제외 태그',cp(P.neg)],...(D.nai?.tips||[]).map(x=>x)]}}
  }return{h:[],r:[]}}
function sdDictView(){const {h,r}=sdDictRows(),q=DW_DQ.trim().toLowerCase(),plain=s=>String(s).replace(/<[^>]+>/g,''),rows=q?r.filter(x=>x.some(c=>plain(c).toLowerCase().includes(q))):r;
  return `<div class="dw-dict"><div class="dw-dtabs" role="tablist">${SD_DTABS.map(([k,t])=>`<button type="button" class="dw-chip" data-sddt="${k}" aria-pressed="${DW_DT===k}">${t}</button>`).join('')}</div>
    <input class="dw-dq" type="search" data-sddq value="${esc(DW_DQ)}" placeholder="찾기 (예: smirk, 손, 미소)" aria-label="사전 찾기"><p class="dw-note">${rows.length}줄 · 태그를 누르면 복사돼요(NovelAI 문법) · ${esc(SDK().src||'')}</p>
    <div class="dw-tblw"><table class="dw-tbl dw-dtbl"><thead><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map(x=>`<tr>${x.map(c=>`<td>${/^<code/.test(String(c))?c:esc(String(c||''))}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${h.length}">찾는 줄이 없어요</td></tr>`}</tbody></table></div></div>`}
// 「정보」 탭: 캐릭터 블록(얼굴·의상·표정을 NovelAI 인물 프롬프트에) · 사전
function drawInfoView(L){const sc=SCENES[SCUR],names=[...new Set(L.flatMap(x=>(x.o.layerCast||[]).map(c=>c.name)))],kits=Object.entries(SDK().kit||{});
  const rows=names.map(nm=>`<label class="dw-base"><b>${esc(nm)}</b><select data-sdkitsel="${esc(nm)}" aria-label="${esc(nm)} 캐릭터 블록"><option value="">블록 안 씀 · 설정집 외형 태그</option>${kits.map(([k,K])=>`<option value="${esc(k)}"${SDBASE[nm]?.kit===k?' selected':''}>${esc(K.name)} 블록</option>`).join('')}</select></label>`).join('')||'<p class="dw-note">이 씬에 나오는 인물이 없어요</p>';
  const base=`<p class="dw-note">블록을 고른 인물은 컷마다 블록의 얼굴·의상(화면 범위별)·표정을 NovelAI 문법으로 바꿔 인물 프롬프트에 넣어요. 안 고르면 설정집 외형 태그만 써요.</p>${rows}`;
  const nb=names.filter(nm=>kitOf(nm)).length;
  return `<div class="ct-head"><div class="ct-hrow"><h2 data-work>정보</h2></div><p class="ct-sub">${esc(sc.title||'제목 없는 씬')} · 캐릭터 블록 · 사전</p></div>
    <div class="dw-panels dw-info">${dwDet('base',`<b>캐릭터 블록</b><span>${nb}/${names.length}명</span>`,base,true)}${SDK().dict?dwDet('dict',`<b>사전</b><span>태그 ${SDK().dict.length}개 · 캐릭터 블록 · 톤 · NovelAI 태그 · NovelAI 팁</span>`,sdDictView()):''}</div>`}
function drawView(L){const sc=SCENES[SCUR],n=L.length;
  const nS=L.filter(x=>dImg(x.i,'sketch')).length,nD=L.filter(x=>dImg(x.i,'draft')).length,nF=L.filter(x=>dImg(x.i,'final')).length,pct=Math.round(nF/n*100);
  const todoD=L.filter(x=>dImg(x.i,'sketch')&&!dImg(x.i,'draft')).length,todoF=L.filter(x=>(dImg(x.i,'draft')||dImg(x.i,'sketch'))&&!dImg(x.i,'final')).length;
  const head=`<div class="ct-head"><div class="ct-hrow"><h2 data-work>${esc(sc.title||'제목 없는 씬')}</h2><span class="grow"></span><label class="link dw-bulk" title="파일 이름 순서대로 레퍼런스가 빈 컷에 차례로 들어가요">레퍼런스 여러 장 넣기<input type="file" accept="image/*" multiple hidden data-dwbulk></label></div>
    <div class="ct-ratio"><label>컷 비율 기준 <select data-ratioref aria-label="컷 비율 기준">${ratioOptions()}</select></label><small>식자·대사는 그림에 넣지 않아요</small></div>
    <div class="dw-ai dw-finrow"><span class="dw-flow">① 레퍼런스 → ② NovelAI 초안 → ③ NovelAI 완성</span><button type="button" class="tpill" data-naifinall="draft"${RUN_ALL.nai||!todoD?' disabled':''}>모든 컷 초안 <small>${todoD}컷</small></button><button type="button" class="tpill" data-naifinall="final"${RUN_ALL.nai||!todoF?' disabled':''}>모든 컷 완성 <small>${todoF}컷</small></button></div>
    ${runAllHtml()}
    <p class="ct-sub">${nF===n?'모든 컷을 완성했어요':`레퍼런스 ${nS} · 초안 ${nD} · 완성 ${nF} — ${!nS?'컷마다 ① 레퍼런스를 넣고 「② 초안 만들기」를 눌러 주세요 · 프롬프트는 자동으로 만들어요':nS>nD?'레퍼런스를 넣은 컷은 「② 초안 만들기」로':'초안이 마음에 들면 「③ 완성」으로 다듬어요 · 고칠 곳은 「인페인트」 탭에서'}`}</p>
    <div class="ct-progw"><div class="ct-prog" role="progressbar" aria-label="완성 컷" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${nF}"><i style="width:${pct}%"></i></div><span>${nF}/${n}</span></div></div>
    <nav class="ct-nav" aria-label="컷 이동"><div class="ct-dots">${L.map(({i})=>{const f=dImg(i,'final'),d=dImg(i,'draft'),s=dImg(i,'sketch');return `<button type="button" class="ct-dot${f?' on':''}${i===CT_CUR?' cur':''}" data-ctgo="${i}" title="${i+1}번 컷 · ${f?'완성':d?'초안까지':s?'레퍼런스까지':'비어 있음'}">${f?'✓':i+1}</button>`}).join('')}</div>
      <label class="ct-filter"><span>안 끝난 컷만</span><input type="checkbox" role="switch" data-ctempty${CT_EMPTY?' checked':''}><i aria-hidden="true"></i></label>
      <button type="button" class="tpill dw-vbtn" data-dwview="" title="컷마다 레퍼런스·초안·완성을 크게 넘겨 봐요 · ←→ 단계 · ↑↓ 컷">크게 보기</button>
      <span class="ct-keys" title="J·K 다음·이전 컷"><span><kbd>J</kbd><kbd>K</kbd>이동</span></span></nav>
    <div class="dw-panels">${dwDet('naicom',`<b>NovelAI 공통 세팅</b><span>${NAICOM.steps} steps · Guidance ${NAICOM.cfg} · ${esc(NAICOM.sampler)} · ${NAICOM.size==='free'?'Opus 무료 크기':'긴 쪽 1408'} · ${NAICOM.quality==='arca'?'총정리 프리셋':'기본 퀄리티'}</span>`,naiComHtml())}</div>`;
  L.forEach(({i})=>{const r=dImg(i,'sketch');if(r&&r.color===undefined){r.color=null;imgIsColor(r.src).then(c=>{r.color=c;idb.put(r);if(c&&CT_TAB==='draw')renderConti()})}});
  return head+L.map(x=>{const {p,i,o}=x,sk=dImg(i,'sketch'),dr=dImg(i,'draft'),fi=dImg(i,'final');
    const next=!sk?'sketch':!dr&&!fi?'draft':!fi?'final':'',rough=IMG.rough[roughId(SCENES[SCUR].id,i)];
    // §227 ① 레퍼런스는 작가가 넣음 · ② 초안 = NovelAI img2img(①에서) · ③ 완성 = NovelAI img2img(②를 바탕으로 다듬기, ②가 없으면 ①에서)
    const ph={sketch:['<b>+</b>레퍼런스를 넣어 주세요','눌러서 고르기 · 끌어다 놓기 · Ctrl+V · 선화든 색 그림이든'],draft:['② 초안','아래 「② 초안 만들기」로 NovelAI가 그려요 · 그림을 넣어도 돼요'],final:['③ 완성','「③ 완성」으로 초안을 다듬어요 · Ctrl+V로도 받아요']};
    const slot=(kind,label,im,extra)=>{const nx=next===kind,up=true;return `<div class="dw-slot${nx?' dw-next':''}">${im?`<button type="button" class="dw-zbtn" data-dwview="${i}|${kind}" title="크게 보기 · ←→ 단계 · ↑↓ 컷" aria-label="${i+1}번 컷 ${label} 크게 보기"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M10 2h4v4M6 14H2v-4M14 2 9.5 6.5M2 14l4.5-4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button>`:''}<div class="drop dw-drop${im?' has':''}${nx?' dw-next':''}" style="aspect-ratio:${o.size.w}/${o.size.h}"${up?` tabindex="0" role="button" data-dslot="${i}|${kind}" aria-label="${i+1}번 컷 ${label} ${im?'바꾸기':'넣기'}"`:''}>${im?`<img src="${im.src}" alt="${i+1}번 컷 ${label}">`:`<span class="ct-plus${nx?' dw-ask':''}">${ph[kind][0]}<small>${ph[kind][1]}</small></span>`}</div><div class="dw-cap"><b>${label}</b>${nx&&kind==='sketch'?'<span class="dw-nx">여기부터</span>':''}${extra||''}</div></div>`};
    return `<article class="ccard dcard${i===CT_CUR?' cur':''}" data-ct="${i}"${CT_EMPTY&&fi?' hidden':''}>
      <header><b class="ct-no">컷 ${i+1}</b><div class="ct-beat"><p data-work>${esc(p.act)}</p>${(p.dialogs||[]).length?`<span class="dw-dlg">${esc(p.dialogs.map(d=>`${d.who?d.who+' ':''}"${d.text}"`).join(' · '))} <small>그림에 안 넣음 · 표정 근거</small></span>`:''}<small>${esc([p.shot,p.ang,p.emo].filter(Boolean).join(' · '))} · ${o.size.w}×${o.size.h}</small></div><button type="button" class="ct-edbtn" data-ctedit="${i}" aria-expanded="${CT_EDIT.has(i)}" title="이 컷의 샷·앵글·감정·길이·칸 높이를 고쳐요 · 씬·편집·NovelAI 프롬프트가 모두 같은 값을 봐요">${CT_EDIT.has(i)?'수정 닫기':'이 컷 수정'+(ctNote(i).trim()||['shot','ang','emo','h'].some(f=>p.dir&&p.dir[f]!=null)?' •':'')}</button><button type="button" class="ct-del" data-ctdel="${i}" title="이 컷을 씬에서 지워요 · Ctrl+Z로 되돌리기" aria-label="${i+1}번 컷 지우기">지우기</button></header>
      ${CT_EDIT.has(i)?ctEditor(p,i).replace(/<button type="button" class="tpill[^"]*" data-ctregen="\d+"[^>]*>[\s\S]*?<\/button>/,'').replace('컷 프롬프트 생성(씬 전체)에도 같이 보내요','NovelAI 프롬프트에 바로 들어가요'):''}
      <div class="dw-imgs dw-imgs3">${slot('sketch','① 레퍼런스',sk,sk?`<small class="dw-mode" title="선화는 선을 따라 새로 칠하고, 색이 있는 그림은 색·옷·배경·빛까지 따라요 · 자동으로 골라요">${refMode(i)==='ref'?'색 그림 · 바탕 그림으로':'선화 · 선만 따라'}</small>`:!sk&&rough?`<button type="button" class="link" data-dwrough="${i}" title="러프 원고에서 잘라 온 이 컷 그림을 레퍼런스로 써요">러프 그림 쓰기</button>`:'')}${slot('draft','② 초안',dr,dr?origBtn('draft',draftId(SCENES[SCUR].id,i),dr):'')}${slot('final','③ 완성',fi,fi?`<small>편집 화면이 이 그림을 써요</small>${origBtn('cut',cutId(SCENES[SCUR].id,i),fi)}`:'')}</div>
      ${naiFinHtml(x)}
    </article>`}).join('')+(CT_EMPTY&&nF===n?'<p class="empty ct-alldone">모든 컷을 완성했어요</p>':'')}
// ---------- 이벤트 ----------
(function(){const el=$('#conti');if(!el)return;
  const rerenderKeep=()=>{const a=document.activeElement,sel=a&&a.matches('[data-sddq]')?['[data-sddq]',a.selectionStart]:null;renderConti();if(sel){const b=document.querySelector('#conti '+sel[0]);if(b){b.focus();try{b.setSelectionRange(sel[1],sel[1])}catch(_){}}}};
  el.addEventListener('click',e=>{const t=e.target;
    const wi=t.closest('[data-dwinp]');if(wi){const i=+wi.dataset.dwinp,has=!!inpSrcOf(i);CT_CUR=i;CT_TAB='inpaint';try{localStorage.setItem('rough-ct-tab',CT_TAB)}catch(_){}  // §208 컷 카드 → 인페인트
      if(has&&!INP.busy&&INP.i!==i)INP.i=-1;renderConti();if(!has)toast(`${i+1}번 컷은 ③ 그림이 없어요 · 인페인트에서 그림을 넣어 주세요`,3200);return}
    const tab=t.closest('[data-cttab]');if(tab){CT_TAB=tab.dataset.cttab;try{localStorage.setItem('rough-ct-tab',CT_TAB)}catch(_){}renderConti();return}
    const sl=t.closest('[data-dslot]');if(sl){target={kind:'dslot',key:sl.dataset.dslot};const inp=document.createElement('input');inp.type='file';inp.accept='image/*';inp.onchange=()=>inp.files[0]&&drawAttach(inp.files[0],sl.dataset.dslot);inp.click();return}
    if(t.closest('[data-dwinfer]')){drawInfer(()=>drawInfer(null,true),true);return}
    const rg2=t.closest('[data-dwregen]');if(rg2){e.stopPropagation();const i=+rg2.dataset.dwregen;drawRegenCut(i,rg2.closest('.ct-edit')?.querySelector('textarea')?.value.trim()||'');return}
    const nr=t.closest('[data-naistrreset]');if(nr){const i=+nr.dataset.naistrreset;setSdEdit(i,'naistr',null);if(dImg(i,'draft'))DW_ADJ.add(i);renderConti();return}
    const rg=t.closest('[data-dwrough]');if(rg){drawUseRough(+rg.dataset.dwrough);return}
    const dt=t.closest('[data-sddt]');if(dt){DW_DT=dt.dataset.sddt;DW_OPEN.add('dict');renderConti();return}
    const dc=t.closest('[data-sdcp]');if(dc){copyText(dc.dataset.sdcp);return}
    const vw=t.closest('[data-dwview]');if(vw){const[a,k]=vw.dataset.dwview.split('|');dwViewOpen(a===''?CT_CUR:+a,k);return}
    const ke=t.closest('[data-koendclr]');if(ke){const i=+ke.dataset.koendclr,a={...(sdEdit(i,'sdadd')||{})};delete a.__끝;setSdEdit(i,'sdadd',Object.keys(a).length?a:null);renderConti();return}});
  el.addEventListener('toggle',e=>{const d=e.target;if(!d.matches||!d.matches('[data-dwdet]'))return;const k=d.dataset.dwdet;if(d.open){DW_OPEN.add(k);DW_SHUT.delete(k)}else{DW_OPEN.delete(k);DW_SHUT.add(k)}},true);
  el.addEventListener('focusin',e=>{const sl=e.target.closest('[data-dslot]');if(sl)target={kind:'dslot',key:sl.dataset.dslot}});
  el.addEventListener('dragover',e=>{const s=e.target.closest('[data-dslot]');if(s){e.preventDefault();s.classList.add('over')}});
  el.addEventListener('dragleave',e=>e.target.closest('[data-dslot]')?.classList.remove('over'));
  el.addEventListener('drop',e=>{const s=e.target.closest('[data-dslot]');if(!s)return;e.preventDefault();e.stopPropagation();s.classList.remove('over');const f=[...e.dataTransfer.files].find(f=>f.type.startsWith('image/'));if(f)drawAttach(f,s.dataset.dslot)});
  el.addEventListener('change',e=>{const t=e.target;if(t.matches('[data-dwbulk]')){drawBulkSketch(t.files);t.value='';return}
    if(t.matches('[data-sdkitsel]')){const nm=t.dataset.sdkitsel,v=t.value;if(v)SDBASE[nm]={kit:v};else delete SDBASE[nm];saveSdBase();DW_OPEN.add('base');renderConti();toast(v?`${nm}: ${SDK().kit[v].name} 블록의 얼굴·의상·표정을 NovelAI 프롬프트에 넣어요`:`${nm}: 블록을 안 써요 · 설정집 외형 태그만`,2600);return}  // §227
    if(t.matches('[data-sdopt]')){const i=+t.dataset.sdopt,v=t.value,f=t.dataset.f;CT_CUR=i;setSdEdit(i,f,v==='__auto'||(/tone$/.test(f)&&!v)?null:v);if(/^nai/.test(f)&&dImg(i,'draft'))DW_ADJ.add(i);renderConti();return}
    if(t.matches('[data-ctf],[data-ctfit]')&&CT_TAB==='draw'){const i=+t.closest('.ct-edit')?.dataset.i;if(i>=0&&dImg(i,'draft')){DW_ADJ.add(i);renderConti()}}
    if(t.matches('[data-naistrc]')){const i=+t.dataset.naistrc;CT_CUR=i;setSdEdit(i,'naistr',+t.value);if(dImg(i,'draft'))DW_ADJ.add(i);renderConti();return}
    if(t.matches('[data-dwstr]')){NAI_STR=+t.value;try{localStorage.setItem('rough-nai-str',String(NAI_STR))}catch(_){}renderConti()}
    if(t.matches('[data-dwrefstr]')){NAI_REF_STR=+t.value;try{localStorage.setItem('rough-nai-refstr',String(NAI_REF_STR))}catch(_){}renderConti()}});
  el.addEventListener('input',e=>{const t=e.target;
    if(t.matches('[data-naistrc]')){const b=t.parentElement.querySelector('b');if(b)b.textContent=(+t.value).toFixed(2);return}
    if(t.matches('[data-dwstr],[data-dwrefstr]')){const b=t.parentElement.querySelector('b');if(b)b.textContent=(+t.value).toFixed(2);return}
    if(t.matches('[data-sddq]')){DW_DQ=t.value;clearTimeout(window._sdb);window._sdb=setTimeout(rerenderKeep,350);return}});
})();
