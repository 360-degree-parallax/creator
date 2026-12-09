// ---------- §249 태그 사전으로 프롬프트 다듬기 — 씬(컷 프롬프트 생성) · 작화(화풍 · 인물 외형 태그 생성) ----------
// 사전 = 단보루 태그 DB(rough/danbooru-ko.js · 약 3만 개 · 분류 · 게시물 수) + NovelAI 태그 사전(rough/nai-db.js nai.tags)
// ① tagVocab(kind): Claude에 보낼 「태그 목록」 — 분류마다 게시물 수가 많은 태그(성인용 · 작품 · 캐릭터 이름은 뺌)
// ② tagFit(text, keep): Claude가 돌려준 태그를 사전 표기로 맞춤(밑줄 · 대소문자 · 단수/복수 · 하이픈 · 흔한 지어낸 꼴) · 사전에 없는 태그는 그대로 두고 알려 줌
const TAG_ALIAS={'looking at camera':'looking at viewer','looking at the viewer':'looking at viewer','looking at the camera':'looking at viewer','smiling':'smile','grinning':'grin','frowning':'frown','blushing':'blush','pouting':'pout','smirking':'smirk','sad expression':'sad','angry expression':'angry','happy expression':'happy','serious expression':'serious','surprised expression':'surprised','scared expression':'scared','worried expression':'worried','neutral expression':'expressionless','blank expression':'expressionless','no expression':'expressionless','teary eyes':'tearing up','teary-eyed':'tearing up','eyes closed':'closed eyes','mouth open':'open mouth','mouth closed':'closed mouth','close up':'close-up','closeup':'close-up','extreme closeup':'extreme close-up','extreme close up':'extreme close-up','medium shot':'cowboy shot','mid shot':'cowboy shot','long shot':'wide shot','full shot':'full body','full-body':'full body','upper-body':'upper body','eye level':'eye-level shot','eye-level':'eye-level shot','eye level shot':'eye-level shot','low angle shot':'low angle','high angle shot':'high angle','low-angle':'low angle','high-angle':'high angle','birds eye view':"bird's-eye view",'bird eye view':"bird's-eye view",'worms eye view':"worm's-eye view",'dutch tilt':'dutch angle','tilted angle':'dutch angle','side view':'from side','back view':'from behind','rear view':'from behind','3/4 view':'three quarter view','three-quarter view':'three quarter view','backlit':'backlighting','back lighting':'backlighting','rim light':'rim lighting','sun rays':'light rays','sunbeams':'sunbeam','god ray':'god rays','depth-of-field':'depth of field','dof':'depth of field','bokeh effect':'bokeh','indoor':'indoors','outdoor':'outdoors','night time':'night','nighttime':'night','day time':'day','daytime':'day','sunset sky':'sunset','running pose':'running','walking pose':'walking','sitting pose':'sitting','standing pose':'standing','crossed arms':'crossed arms','arms folded':'crossed arms','hands in pocket':'hands in pockets','hand in pockets':'hand in pocket','holding cellphone':'holding phone','holding smartphone':'holding phone','smartphone':'phone','cellphone':'cellphone','talking on the phone':'talking on phone','reaching out hand':'reaching out','black haired':'black hair','short haired':'short hair','long haired':'long hair','cel shading':'cell shading','cel-shading':'cell shading','cel shaded':'cell shading','line art':'lineart','thin line art':'thin lineart','thick line art':'thick lineart'};
// 성인용 · 품질과 무관한 낱말이 든 태그는 목록에 넣지 않음
const TAG_NSFW=/\b(nude|naked|nipple|sex|cum|penis|pussy|vagina|ahegao|orgasm|erection|panties|lingerie|topless|bottomless|breast grab|groping|fellatio|masturbat|bdsm|bondage|lewd|condom|areola|cleavage|underboob|sideboob|ass|crotch|cameltoe|thong|bikini|spread legs|pantyshot|upskirt|bra\b|bulge|loli|shota)/i;
var TAG_IDX=null;
// 사전 묶음: 이름 → {t, n(게시물 수), m(대분류), s(소분류)} · NovelAI 사전은 n을 크게
function tagIdx(){if(TAG_IDX&&TAG_IDX.src===window.DANBOORU_KO)return TAG_IDX;const M=new Map();
  for(const r of window.DANBOORU_KO||[])M.set(r[0],{t:r[0],n:r[5]||0,m:r[3],s:r[4]});
  for(const r of (typeof naiDB==='function'?naiDB().nai?.tags:null)||[]){const t=String(r[1]||'').trim().toLowerCase();if(t&&!/::/.test(t)&&!M.has(t))M.set(t,{t,n:1e9,m:-1,s:r[0]})}
  for(const t of ['no text','very aesthetic','masterpiece','best quality','amazing quality','location','photo background','year 2024','year 2025'])if(!M.has(t))M.set(t,{t,n:1e9,m:-1,s:'NovelAI'});
  TAG_IDX={src:window.DANBOORU_KO,M};return TAG_IDX}
async function tagDictLoad(){if(typeof koLoad==='function')await koLoad();return tagIdx()}
// 분류별 많이 쓰는 태그 [제목, [[대분류, 소분류, 개수]…]]
const TAG_VOCAB={
  scene:[['구도 · 카메라',[[0,'Composition & Angle',70],[0,'Focus',30],[0,'Camera & Rendering Techniques',25]]],['표정 · 감정',[[2,'State & Emotion',110]]],['몸짓 · 손',[[4,'Gesture',60],[4,'Partial Pose',100]]],['자세',[[4,'Full Body Pose',80]]],
    ['동작',[[5,'Daily Activities',110],[5,'Physical Activities',80],[5,'Interaction',110],[5,'Supernatural/Special Actions',30]]],['장소 · 배경',[[6,'Indoor Environment',60],[6,'Outdoor Environment',60],[6,'Natural Environment',60],[6,'Architectural Elements',50],[6,'Solid & Abstract',25]]],
    ['시간 · 날씨',[[6,'Time & Weather',60]]],['빛 · 효과 · 색',[[0,'In-World Effects & Elements',40],[0,'Color & Tone',30]]]],
  art:[['머리',[[2,'Hairstyle & Color',150]]],['눈',[[2,'Eye Traits',70]]],['몸 · 특징',[[2,'Physical Traits',60],[2,'Species & Traits',20]]],
    ['옷',[[3,'Shirts and Topwear',70],[3,'Pants and Bottomwear',50],[3,'Dress',50],[3,'Costume',50],[3,'Footwear',40],[3,'Style',30],[3,'State',20]]],['머리 장식 · 장신구',[[3,'Headwear and Headgear',40],[3,'Accessories',80]]],['화풍(단보루)',[[0,'Art Style',60],[0,'Color & Tone',40]]]]};
const TAG_NAI_CATS={scene:['샷','앵글','시선','특수 구도','조명·효과','색감','배경'],art:['매체','선화','채색·명암','화풍','장르·분위기','디지털·레트로','색감']};
function tagVocab(kind){const I=tagIdx(),rows=window.DANBOORU_KO||[];if(!rows.length)return '';const L=[];
  const nai=(typeof naiDB==='function'?naiDB().nai?.tags:null)||[];
  const nk=TAG_NAI_CATS[kind]||[];const nl=nai.filter(r=>nk.includes(r[0])).map(r=>String(r[1]).trim().toLowerCase()).filter(t=>t&&!/::|,/.test(t));
  if(nl.length)L.push(`NovelAI 태그 사전: ${[...new Set(nl)].join(', ')}`);
  for(const [title,parts] of TAG_VOCAB[kind]||[]){const seen=new Set(),got=[];
    for(const [m,s,n] of parts){let k=0;for(const r of rows){if(k>=n)break;if(r[3]!==m||r[4]!==s||seen.has(r[0])||TAG_NSFW.test(r[0])||!/[a-z]/.test(r[0]))continue;seen.add(r[0]);got.push(r[0]);k++}}
    if(got.length)L.push(`${title}: ${got.join(', ')}`)}
  return `# 태그 목록(이 툴의 단보루 태그 DB · NovelAI 태그 사전, 분류마다 많이 쓰는 순)\n같은 뜻이면 아래 표기를 그대로 쓴다. 없는 것은 실제 단보루 태그로.\n${L.join('\n')}`}
// 태그 하나를 사전 표기로. 못 찾으면 null
function tagKnown(norm){const M=tagIdx().M;if(M.has(norm))return norm;
  const a=TAG_ALIAS[norm];if(a&&(M.has(a)||!window.DANBOORU_KO))return a;
  const tries=[norm.replace(/-/g,' '),norm.replace(/ /g,'-'),norm.replace(/^(a|an|the) /,''),norm.replace(/ (expression|face|look|pose)$/,''),norm.replace(/ies$/,'y'),norm.replace(/es$/,''),norm.replace(/s$/,''),norm+'s',norm.replace(/ing$/,''),norm.replace(/ing$/,'e')];
  for(const t of tries)if(t&&t!==norm&&t.length>1&&M.has(t))return t;return null}
// 쉼표로 나눈 태그 목록을 사전에 맞춤. keep = 사전 밖이어도 그대로 둘 태그(설정집 외형 · 고정 소품 · 작가 태그 등, 소문자 이름)
function tagFit(text,keep){const fixed=[],unknown=[],K=keep instanceof Set?keep:new Set();
  if(!window.DANBOORU_KO)return {text:String(text||''),fixed,unknown};
  const one=raw=>{const t=String(raw||'').trim();if(!t)return '';
    const w=/^(-?[\d.]+)::([\s\S]*)::$/.exec(t);if(w){const inner=w[2].split(',').map(one).filter(Boolean).join(', ');return inner?`${w[1]}::${inner}::`:''}
    if(/:/.test(t)&&!/^[:;]/.test(t))return t;  // artist:… 같은 NovelAI 문법 · :d 같은 표정은 아래로
    const norm=t.toLowerCase().replace(/_/g,' ').replace(/\\([()])/g,'$1').replace(/\s+/g,' ').trim();
    if(K.has(norm))return t;const hit=tagKnown(norm);
    if(hit){if(hit!==t)fixed.push([t,hit]);return hit}
    if(norm!==t&&tagIdx().M.has(norm)){fixed.push([t,norm]);return norm}
    const keepCase=t.replace(/_/g,' ').replace(/\s+/g,' ').trim();unknown.push(keepCase);return keepCase};  // 사전 밖: 밑줄만 공백으로, 나머지는 그대로
  const out=[];let cur='',g=false;const s=String(text||'');  // 쉼표로 나누되 2::a, b:: 묶음은 하나
  for(let i=0;i<s.length;i++){if(s.startsWith('::',i)){g=!g&&/(^|,)\s*-?[\d.]+$/.test(cur)?true:g?false:g;cur+='::';i++;continue}if(s[i]===','&&!g){out.push(cur);cur='';continue}cur+=s[i]}out.push(cur);
  const seen=new Set(),res=[];for(const x of out){const y=one(x);if(!y)continue;const k=y.toLowerCase();if(seen.has(k))continue;seen.add(k);res.push(y)}
  return {text:res.join(', '),fixed,unknown}}
// 사전 밖이어도 지킬 태그: 설정집 외형 · 고정 소품 · 세계관 · 작가 태그 · 화풍
function tagKeepSet(){const S=new Set(),add=s=>String(s||'').split(',').forEach(t=>{const n=t.trim().replace(/^-?[\d.]+::/,'').replace(/::$/,'').trim().toLowerCase();if(n)S.add(n)});
  try{(CHARS||[]).forEach(c=>{add(c.tags);add(typeof charTagStr==='function'?charTagStr(c):'')})}catch(_){}
  try{add(WORLD?.tags);(WORLD?.items||[]).forEach(x=>add(x.tags))}catch(_){}
  try{add(NAIARTIST);add(typeof artTags==='function'?artTags():'');add(NAISTYLE)}catch(_){}
  return S}
// Claude 컷 응답(cuts[].base · chars[].prompt)을 사전에 맞춤 → 컷마다 tagfix:{fixed, unknown}
function tagFitCuts(cuts){const keep=tagKeepSet();let nf=0,nu=0;
  for(const c of cuts||[]){if(!c)continue;const F=[],U=[];
    if(typeof c.base==='string'&&c.base){const r=tagFit(c.base,keep);c.base=r.text;F.push(...r.fixed);U.push(...r.unknown)}
    for(const ch of c.chars||[])if(ch&&typeof ch.prompt==='string'){const r=tagFit(ch.prompt,keep);ch.prompt=r.text;F.push(...r.fixed);U.push(...r.unknown)}
    c.tagfix={fixed:F,unknown:[...new Set(U)]};nf+=F.length;nu+=c.tagfix.unknown.length}
  return {nf,nu}}
// 사전을 불러와 Claude에 보낼 목록 — 못 불러오면 빈 글(목록 없이 보냄)
async function tagVocabFor(kind){try{await tagDictLoad();return tagVocab(kind)}catch(e){console.warn('tag dict',e);return ''}}
const tagFitMsg=r=>r&&(r.nf||r.nu)?`태그 사전에 맞춤 · 표기 고침 ${r.nf}개${r.nu?` · 사전에 없는 태그 ${r.nu}개(프롬프트 보기에서 확인)`:''}`:'';
// 작화 생성 응답(style · chars[].tags)을 사전에 맞춤 → 알림 글
function tagFitArt(r){if(!r)return '';const keep=new Set();let nf=0,nu=0;
  if(typeof r.style==='string'){const x=tagFit(r.style,keep);r.style=x.text;nf+=x.fixed.length;nu+=x.unknown.length}
  for(const c of r.chars||[])if(c&&typeof c.tags==='string'){const x=tagFit(c.tags,keep);c.tags=x.text;nf+=x.fixed.length;nu+=x.unknown.length}
  return tagFitMsg({nf,nu})}
// 프롬프트 보기 아래: Claude 태그를 사전에 맞춘 기록(고친 표기 · 사전에 없는 태그)
function tagFixHtml(i){const c=(typeof ainFor==='function'?ainFor():null)?.cuts?.find(c=>c.n===i+1),f=c?.tagfix;if(!f||(!f.fixed.length&&!f.unknown.length))return '';
  return `<div class="nf ct-tagfix"><header><h4>태그 사전에 맞춤</h4></header>${f.fixed.length?`<p>표기 고침: ${f.fixed.map(([a,b])=>`<s>${esc(a)}</s> → <b>${esc(b)}</b>`).join(' · ')}</p>`:''}${f.unknown.length?`<p>사전에 없는 태그(그대로 둠): ${f.unknown.map(t=>`<code>${esc(t)}</code>`).join(' ')}</p>`:''}</div>`}
