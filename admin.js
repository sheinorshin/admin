/* The owner's page. The lists open only for the owner's Google account: the database rules check that, not this page.
   Names, reports and errors are written by strangers: every piece of them goes through esc(), none becomes a link or a path. */
const $=document.getElementById('app'),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const IC={ok:'<path d="M5 12.500l4.500 4.500L19 7"/>',no:'<path d="M6 6l12 12M18 6L6 18"/>',out:'<path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9"/>',lock:'<path d="M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3"/>',bin:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',more:'<path d="M6 9l6 6 6-6"/>'};
const ic=n=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
/* D accounts, A when they were read and whether that worked, R reports and errors, F the site's own files, by class; cur 'all' is the first screen; gen grows with every change made here, so that an older answer never overwrites it */
let token=null,signIn,signOut,D={},A={},R={},F={},cur='all',sub='acc',all0={rep:false,err:false},find='',pick='',open=new Set,asking='',timer=null,busy=false,loading=false,again=false,eager=false,gen=0,note='';
const SUB=[['acc','Accounts'],['rep','Reports'],['err','Errors'],['notes','Patch notes']],MAX={rep:20,err:30,box:40},HOUR=3600e3,WEEK=168*HOUR;
try{const c=sessionStorage.getItem('acc.tab'),s=sessionStorage.getItem('acc.sub');if(CONF.sites.some(x=>x.id===c))cur=c;if(SUB.some(x=>x[0]===s))sub=s}catch{}
const site=id=>CONF.sites.find(s=>s.id===id),TZ={timeZone:'Asia/Almaty'},yr=t=>new Date(t).toLocaleDateString('en-GB',{...TZ,year:'numeric'});
const when=t=>t?new Date(t).toLocaleString('en-GB',{...TZ,day:'numeric',month:'short',...(yr(t)===yr(Date.now())?{hour:'2-digit',minute:'2-digit'}:{year:'numeric'})}):'';
const many=(n,a,b=a+'s')=>`${n} ${n===1?a:b}`,rows=x=>Object.entries(x||{}).filter(e=>e[1]);
let db=async function(m,p,v,shallow){
  const r=await fetch(`${CONF.db}/sites/${p}.json?${CONF.ns?'ns='+CONF.ns+'&':''}${shallow?'shallow=true&':''}auth=${encodeURIComponent(await token())}`,{method:m,body:v===undefined?undefined:JSON.stringify(v)});
  if(!r.ok)throw Object.assign(new Error('database '+r.status),{s:r.status});return r.json();
}
let file=(id,n)=>fetch(site(id).url+n+'?'+Date.now(),{cache:'no-store'});
const denied=e=>e.s===401||e.s===403;
/* ---------- one class written in many ways, one pupil registered twice ---------- */
/* 6A in Latin letters, 6а, "6 А" and 6-А are the class 6А. Only letters that can mean one thing are changed (a Latin B can be Б or В, so it stays);
   the row in the database is never touched */
const LAT={A:'А',E:'Е',K:'К',M:'М',O:'О',T:'Т',D:'Д',G:'Г',V:'В',Z:'З',L:'Л',I:'І'};
const cls=c=>{const t=String(c??'').normalize('NFKC').toUpperCase().replace(/[^\p{L}\p{N}]/gu,''),m=t.match(/^0?(\d{1,2})(\p{L}?)$/u);return m?m[1]+(LAT[m[2]]||m[2]):t};
const clsName=k=>k?esc(k)+(/^\d+[A-Z]$/.test(k)?' <small>Latin letter</small>':''):'No class';
const kk=(a,b)=>String(a).localeCompare(String(b),'kk',{numeric:true});
/* names: a word with letters of both alphabets is read as Cyrillic, order and dots don't matter */
const SAME={a:'а',e:'е',o:'о',p:'р',c:'с',y:'у',x:'х',i:'і',k:'к',m:'м',t:'т',h:'һ',b:'в'};
const words=f=>String(f??'').normalize('NFKC').toLowerCase().replace(/ё/g,'е').split(/[^\p{L}\p{M}-]+/u).filter(Boolean).map(w=>/[а-яәғқңөұүһі]/.test(w)?w.replace(/[a-z]/g,c=>SAME[c]||c):w);
const PATR=/(қызы|кызы|ұлы|улы|овна|евна|ович|евич)$/;
/* "Айдана Қ." -> a name and one letter; everything else -> whole words */
function person(f){const w=words(f),i=w.findIndex(x=>x.length===1);return w.length===2&&i>=0&&w[1-i].length>1?{n:w[1-i],l:w[i]}:{w}}
function samePerson(a,b){
  if(a.n&&b.n)return a.n===b.n&&a.l===b.l;
  if(b.n)return samePerson(b,a);
  if(a.n){if(b.w.length<2)return false;const r=b.w.filter(x=>x!==a.n),s=r.filter(x=>!PATR.test(x));return r.length<b.w.length&&(s.length?s:r).some(x=>x.length>1&&x[0]===a.l)}
  const [s,l]=a.w.length<=b.w.length?[a.w,b.w]:[b.w,a.w];if(!s.length||s.length===1&&l.length>1)return false;return s.every(x=>l.includes(x));
}
/* who has the same name in the same class: account -> the others. Worked out once for every list that was read */
const TW=new WeakMap;
function twins(id){
  const L=D[id];if(!L)return new Map;if(TW.has(L))return TW.get(L);const M=new Map,by=new Map;
  L.forEach(x=>{const k=cls(x.c);if(!k)return;const p={x,p:person(x.f)},g=by.get(k)||by.set(k,[]).get(k);for(const o of g)if(samePerson(o.p,p.p))for(const [a,b] of [[o.x,x],[x,o.x]])M.set(a.uid,[...(M.get(a.uid)||[]),b]);g.push(p)});
  TW.set(L,M);return M;
}
/* ---------- reading ---------- */
/* The class on the screen is read whole. For the others only the names of the entries are asked for (shallow), and the entries themselves
   when there are other names than before, or every ten minutes. When the first screen is opened or come back to, after two minutes already:
   the last visits stand there. */
async function readAcc(id,g,soon){
  const a=A[id]=A[id]||{at:0,bad:0},known=id!==cur&&Date.now()-a.at<(soon?120000:600000)&&D[id],[u,k]=await Promise.all([db('GET',id+'/users',undefined,!!known),db('GET',id+'/ok')]);if(g!==gen)return;
  const ok=k||{};if(known&&known.length===rows(u).length&&known.every(x=>u[x.uid])){known.forEach(x=>x.s=ok[x.uid]||'w');a.bad=0;return}
  const w=known?await db('GET',id+'/users'):u;if(g===gen){D[id]=rows(w).filter(e=>typeof e[1]==='object').map(([uid,x])=>({...x,uid,s:ok[uid]||'w'}));a.at=Date.now();a.bad=0}
}
async function readRep(id,g,now){
  const r=R[id],K=['rep','err','box'],sig=a=>a.map(x=>rows(x).map(e=>e[0]).sort().join()).join('|');
  try{
    if(!now&&r&&Date.now()-r.at<600000&&!(id===cur&&(sub==='rep'||sub==='err'))){if(r.off)return;const s=await Promise.all(K.map(k=>db('GET',id+'/'+k,undefined,true)));if(g!==gen||sig(s)===r.sig)return}
    const [rep,err,box,st]=await Promise.all([...K,'st'].map(k=>db('GET',id+'/'+k)));if(g===gen)R[id]={rep,err,box,st:st||{},at:Date.now(),sig:sig([rep,err,box])};
  }catch(e){if(!denied(e))throw e;if(g===gen)R[id]={off:1,at:Date.now()}}
}
async function all(){
  if(loading){again=true;return}loading=true;clearTimeout(timer);const g=gen,soon=eager;eager=false;
  /* one class that doesn't load doesn't stop the others */
  const res=await Promise.all(CONF.sites.map(s=>Promise.all([readAcc(s.id,g,soon),readRep(s.id,g)]).then(()=>null,e=>{(A[s.id]=A[s.id]||{at:0}).bad=1;return e}))),bad=res.filter(Boolean);
  loading=false;if(!token)return;if(bad.length===res.length&&bad.every(denied))return gate('This Google account can’t open the lists. Sign in with the owner’s account.');
  if(g===gen)note='';if(bad.length)note=bad.length===res.length?'No connection to the database. The lists may be old.':`Class ${CONF.sites.filter((s,i)=>res[i]).map(s=>s.g).join(', ')} didn’t load. The numbers there may be old.`;
  steady(paint);if(cur!=='all')files(cur);
  if(again){again=false;return all()}timer=setTimeout(()=>{if(!document.hidden)all()},45000);
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&token){eager=cur==='all';all()}});
/* the site's own files: version, patch notes and, for reports, the questions. The key that opens them stays inside this function */
async function files(id){
  const S=site(id),f=F[id]=F[id]||{at:0,v:0,notes:null,q:null};if(!S.url)return;
  if(Date.now()-f.at>600000){f.at=Date.now();await version(id);try{const r=await file(id,'notes.json'),j=r.ok?await r.json():[];f.notes=(Array.isArray(j)?j:[]).filter(n=>n&&+n.v>0).sort((a,b)=>b.v-a.v)}catch{f.notes=f.notes||'bad';f.at=0}if(token)steady(paint)}
  if(sub==='rep'&&id===cur&&f.q===null&&groups(id).rep.some(g=>g.q)){
    f.q='wait';try{
      const [b,k]=await Promise.all([file(id,'data.bin').then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}),db('GET',id+'/key')]),a=new Uint8Array(b);
      const key=await crypto.subtle.importKey('raw',Uint8Array.from(atob(k),c=>c.charCodeAt(0)),'AES-GCM',false,['decrypt']);
      const z=await crypto.subtle.decrypt({name:'AES-GCM',iv:a.subarray(0,12)},key,a.subarray(12)),d=await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).json();
      const tn=Object.fromEntries(d.sections.flatMap(s=>s.p.map(p=>[p.n,p.t])));f.q=new Map([...d.questions,...(d.example||[])].map(q=>[q.i,{...q,tn:tn[q.p]||''}]));
    }catch{f.q='bad';setTimeout(()=>{if(f.q==='bad')f.q=null},60000)}if(token)steady(paint)}
}
async function version(id){try{const r=await file(id,'v.txt');if(r.ok)F[id].v=parseInt(await r.text(),10)||0}catch{}}
/* ---------- reports and errors in groups ---------- */
/* one group: the same question, the same error, or one person's reports of one kind; from people who are not signed in every report stands alone */
function groups(id){
  const r=R[id];if(!r||r.off)return {rep:[],err:[]};if(r.g)return r.g;
  const M={rep:new Map,err:new Map},add=(x,w,u,n)=>{const t=x.f?'err':'rep',q=t==='rep'&&/^[A-Za-z0-9_-]{1,16}$/.test(x.q||'')?x.q:'',k=t==='err'?'e_'+x.f:q?'q_'+q:u?`r_${x.z}_${u}`:`b_${n}_${(+x.d).toString(36)}`;
    if(!M[t].has(k))M[t].set(k,{k,t,q,a:[]});M[t].get(k).a.push({...x,u,path:`${w}/${u?u+'/':''}${n}`})};
  for(const w of ['rep','err'])rows(r[w]).forEach(([u,a])=>rows(a).forEach(([n,x])=>add(x,w,u,n)));rows(r.box).forEach(([n,x])=>add(x,'box','',n));
  const done=m=>[...m.values()].map(g=>{g.a.sort((a,b)=>b.d-a.d);g.last=g.a[0].d;g.s=state(g,r.st[g.k]);return g}).sort((a,b)=>b.last-a.last);
  return r.g={rep:done(M.rep),err:done(M.err)};
}
/* n new, c confirmed, f fixed, r rejected, b came back: seen after the mark in the fixed version or a newer one (a page still open in the old version doesn't count).
   A rejected report comes back when someone writes new words about it */
function state(g,m){
  if(!m||m.s==='n')return 'n';if(m.s==='f'&&g.a.some(x=>x.d>m.t&&x.v>=m.v))return 'b';
  if(m.s==='r'&&g.t==='rep'&&g.a.some(x=>x.d>m.t&&x.x))return 'b';return m.s;
}
const isNew=g=>g.s==='n'||g.s==='b',isOpen=g=>g.s!=='f'&&g.s!=='r',news=(id,t)=>groups(id)[t].filter(isNew).length;
const people=a=>new Set(a.map((x,i)=>x.u||'?'+i)).size;
const part=(id,s)=>(D[id]||[]).filter(x=>x.s===s);
function newNotes(id){const n=F[id]?.notes;if(!Array.isArray(n))return 0;let s=0;try{s=+localStorage.getItem('acc.notes.'+id)||0}catch{}return n.filter(x=>x.v>s).length}
/* ---------- drawing: only the pieces that changed are replaced, so open rows, typed text and the place on the page stay ---------- */
function fill(el,list){
  const old=new Map([...el.children].map(c=>[c.dataset.k||c,c]));let at=el.firstElementChild;
  for(const [k,h] of list){let c=old.get(k);old.delete(k);
    if(!c||c._h!==h){const t=document.createElement('template');t.innerHTML=h;const n=t.content.firstElementChild,a=document.activeElement,f=c&&c.contains(a)&&a.dataset.a?[a.dataset.a,a.dataset.v]:null;n.dataset.k=k;n._h=h;
      if(c){if(at===c)at=n;c.replaceWith(n);if(f)[...n.querySelectorAll('[data-a]')].find(b=>b.dataset.a===f[0]&&b.dataset.v===f[1])?.focus({preventScroll:true})}c=n}
    if(c===at)at=at.nextElementSibling;else el.insertBefore(c,at)}
  old.forEach(c=>c.remove());
}
/* a refresh nobody asked for: the row at the top of the window stays where it was, also when new ones came in above it */
function steady(f){
  const a=[...$.querySelectorAll('.list>*,#app>*')].filter(e=>!e.matches('.list')).find(e=>e.getBoundingClientRect().bottom>8),k=a?.dataset.k,y=a?.getBoundingClientRect().top;f();
  if(!k||!scrollY)return;const n=[...$.querySelectorAll('[data-k]')].find(e=>e.dataset.k===k);if(n){const d=n.getBoundingClientRect().top-y;if(Math.abs(d)>1)scrollBy(0,d)}
}
const btn=(a,v,i,t,c='')=>`<button class="btn ${c}" data-a="${a}" data-v="${esc(v)}">${i?ic(i):''}${t}</button>`;
/* second step of everything that can't be undone; the harmless answer stands where the first button was */
const sure=(t,yes,v,w)=>`<div class="ask" role="alertdialog" aria-label="Are you sure?"><p>${t}</p><div class="a">${btn(yes,v,'bin',w,'del')}${btn('keep','','','Keep')}</div></div>`;
const STATE={w:'waiting',y:'approved',n:'no access'};
function twin(x){
  const t=twins(cur).get(x.uid);if(!t)return '';
  return `<p class="tw"><span>Same name</span> ${t.slice(0,3).map(o=>`<bdi>${esc(o.n)}</bdi> ${STATE[o.s]||''}${o.s==='w'?`, registered ${when(o.r)}`:o.v?`, last visit ${when(o.v)}`:''}`).join('; ')}${t.length>3?` and ${t.length-3} more`:''}</p>`;
}
function row(x,acts,visit){
  const a=asking==='d:'+x.uid;return ['u:'+x.uid,`<div class="r${a?' on':''}"><b><bdi>${esc(x.f)}</bdi></b><span class="l" data-h="login">${esc(x.n)}</span><span class="k">${clsName(cls(x.c))}</span><span class="d" data-h="registered">${when(x.r)}</span><span class="d" ${visit?'data-h="last visit"':''}>${visit?when(x.v):''}</span>${a?'':`<div class="a">${acts.map(a=>`<button class="btn ${a[3]||''}" data-a="set" data-v="${esc(x.uid)}" data-s="${a[0]}">${ic(a[1])}${a[2]}</button>`).join('')}</div><button class="x" data-a="del" data-v="${esc(x.uid)}" aria-label="Delete ${esc(x.f)}">${ic('bin')}<span>Delete</span></button>`}${twin(x)}${a?sure(`Delete <bdi>${esc(x.f)}</bdi>, login <bdi>${esc(x.n)}</bdi>? Login, answers and reports go. This can’t be undone.`,'delyes',x.uid,'Delete'):''}</div>`]}
const head=v=>['th',`<div class="r th"><span>Name</span><span>Login</span><span>Class</span><span>Registered</span><span>${v?'Last visit':''}</span><span></span><span></span></div>`],empty=t=>['none',`<p class="empty">${t}</p>`],LIST='<div class="list"></div>';
/* approved pupils stand by class; a press on a class shows only that one, a search looks through all of them */
function accounts(){
  const q=find.trim().toLowerCase(),qw=words(q),hit=x=>!q||(x.f+' '+x.n+' '+x.c+' '+cls(x.c)).toLowerCase().includes(q)||cls(q)===cls(x.c)||qw.length>0&&qw.every(w=>words(x.f).some(y=>y.startsWith(w)));
  const byName=(a,b)=>kk(a.f??'',b.f??'')||kk(a.n??'',b.n??''),w=part(cur,'w').sort((a,b)=>(a.r||0)-(b.r||0)),y=part(cur,'y'),n=part(cur,'n').sort((a,b)=>(b.r||0)-(a.r||0)),nh=n.filter(hit);
  const G=new Map;y.forEach(x=>{const k=cls(x.c);G.has(k)?G.get(k).push(x):G.set(k,[x])});const K=[...G.keys()].sort((a,b)=>!a-!b||(parseInt(a)||99)-(parseInt(b)||99)||/[A-Z]$/.test(a)-/[A-Z]$/.test(b)||kk(a,b));if(pick&&!G.has(pick.slice(1)))pick='';
  const on=pick&&!q?pick.slice(1):null,L=K.filter(k=>on===null||k===on).map(k=>[k,G.get(k).filter(hit).sort(byName)]).filter(g=>g[1].length),tw=twins(cur),same=w.filter(x=>tw.has(x.uid)).length;
  return [['h1',`<div class="hd"><h2 class="${w.length?'w':''}">Requests<em>${w.length}</em></h2>${w.length>1?btn('allok','','ok','Approve all '+w.length,'go'):''}${same&&w.length>1?`<p class="tw">${same} of them ${same===1?'has':'have'} <span>the same name</span> as another account.</p>`:''}</div>`],
  ['l1',LIST,w.length?[head(),...w.map(x=>row(x,[['n','no','Decline'],['y','ok','Approve','go']]))]:[empty('Nobody is waiting.')]],
  ['h2',`<div class="hd"><h2>Approved<em>${y.length}</em></h2></div>`],
  ...(y.length+n.length>8?[['find',`<input class="find" id="find" type="search" placeholder="Find by name, login or class" aria-label="Find by name, login or class">`]]:[]),
  ...(K.length>1?[['cls',`<div class="cl2" role="group" aria-label="Class">${[['','All',y.length],...K.map(k=>['='+k,clsName(k),G.get(k).length])].map(([v,t,c])=>`<button data-a="cls" data-v="${esc(v)}" aria-pressed="${v===(on===null?'':'='+on)}">${t}<em>${c}</em></button>`).join('')}</div>`]]:[]),
  ['l2',LIST,L.length?[head(1),...L.flatMap(([k,a])=>[['g:'+k,`<h3 class="gr">${clsName(k)}<em>${a.length}</em></h3>`],...a.map(x=>row(x,[['n','lock','Take access away']],1))])]:[empty(y.length?'No account like that.':'No approved accounts yet.')]],
  ...(n.length?[['h3',`<div class="hd"><h2>No access<em>${n.length}</em></h2></div>`],['l3',LIST,nh.length?[head(1),...nh.map(x=>row(x,[['y','ok','Approve']],1))]:[empty('No account like that.')]]]:[])];
}
/* ---------- the first screen: all sites in numbers ---------- */
function numbers(id){
  const y=part(id,'y'),t=Date.now(),g=groups(id),known=!!D[id],r=R[id]&&!R[id].off;
  return {known,r,ok:y.length,seen:y.filter(x=>t-(+x.v||0)<=WEEK).length,wait:part(id,'w').length,rep:g.rep.filter(isOpen).length,repNew:g.rep.some(isNew),err:g.err.filter(isNew).length};
}
function overview(){
  const N=CONF.sites.map(s=>[s,numbers(s.id)]),sum=k=>N.reduce((a,[,n])=>a+n[k],0),T={known:N.some(x=>x[1].known),r:N.some(x=>x[1].r),ok:sum('ok'),seen:sum('seen'),wait:sum('wait'),rep:sum('rep'),repNew:N.some(x=>x[1].repNew),err:sum('err')};
  const seen=n=>n.known?`<span class="sn${n.seen?'':' z'}"><b>${n.seen}</b><span>/ ${n.ok}</span></span><span class="br"><u style="width:${n.ok?Math.round(100*n.seen/n.ok):0}%"></u></span>`:'<span class="sn z">…</span><span class="br"></span>';
  const cell=(id,t,v,has,hot,label)=>{const c=`n${has&&v?hot?' hot':'':' z'}`,h=has?v:'…';return id?`<button class="${c}" data-a="at" data-v="${id} ${t}" aria-label="${label}: ${h}">${h}</button>`:`<span class="${c}">${h}</span>`};
  const line=(id,g,n)=>`<div class="ov${id?'':' sum'}">${id?`<button class="om" data-a="at" data-v="${id} acc" aria-label="Class ${esc(g)}, ${n.seen} of ${n.ok} approved seen in 7 days"><b>${esc(g)}</b>${seen(n)}</button>`:`<div class="om"><b>${g}</b>${seen(n)}</div>`}${cell(id,'acc',n.wait,n.known,1,`Class ${esc(g)}, waiting`)}${cell(id,'rep',n.rep,n.r,n.repNew,`Class ${esc(g)}, open reports`)}${cell(id,'err',n.err,n.r,1,`Class ${esc(g)}, new errors`)}</div>`;
  return [['ov',LIST.replace('list','list ovs'),[['oh','<div class="ov oh"><div class="om"><span>Class</span><span>Seen in 7 days / approved</span></div><span>Waiting</span><span>Open reports</span><span>New errors</span></div>'],['sum',line('','All',T)],...N.map(([s,n])=>[s.id,line(s.id,s.g,n)])]]];
}
const ST={n:'New',c:'Confirmed',f:'Fixed',r:'Rejected',b:'Came back'};
const ZR={a:'Wrong answer',t:'Text mistake',w:'Site doesn’t work',l:'Can’t sign in',o:'Other'};
const ZE={js:'Code error',promise:'Code error in the background',load:'A file didn’t load',blank:'The page stayed blank',save:'Answers not saved',db:'The database refused',storage:'Phone memory full or blocked',lost:'Questions of a test are gone',auth:'Sign-in didn’t work',data:'Broken questions',open:'The site didn’t open'};
const MODE={practice:'Practice',exam:'Exam',review:'Exam results'},zr=z=>Object.hasOwn(ZR,z)?ZR[z]:'Other',ze=z=>Object.hasOwn(ZE,z)?ZE[z]:'Other error',mode=m=>Object.hasOwn(MODE,m)?MODE[m]:esc(m);
const PG={'':'Home',topics:'Practice topics',practice:'Practice',mock:'Exam start','mock/run':'Exam','mock/result':'Exam results',essay:'Essays',open:'Open questions',terms:'Terms',people:'Figures',me:'Account',report:'Report page'};
const pgName=p=>{const h=String(p||'').replace(/^#\/?/,''),k=Object.hasOwn(PG,h)?h:h.split('/')[0];return Object.hasOwn(PG,k)?PG[k]:esc(p)};
const uniq=(a,f)=>[...new Set(a.map(f).filter(Boolean))],txt=(t,c)=>`<p class="${c}" dir="auto">${esc(t)}</p>`;
function who(x){if(!x.u)return 'Not signed in';const p=(D[cur]||[]).find(p=>p.uid===x.u);return p?`<bdi>${esc(p.f)}</bdi>, ${esc(cls(p.c))}, ${esc(p.n)}`:'Account without a name'}
const line=x=>[`v${esc(x.v)}`,esc(x.b),esc(x.w),mode(x.m||'')||(x.p?'Page: '+pgName(x.p):''),x.n===false?'offline':''].filter(Boolean).join(' · ');
const def=(a,b)=>b?`<div><dt>${a}</dt><dd dir="auto">${b}</dd></div>`:'';
function question(g){
  const Q=F[cur]?.q;if(!(Q instanceof Map))return `<p class="mt">${!site(cur).url?'The site is not live yet, so the question can’t be shown.':Q==='bad'?'The question can’t be opened right now.':'Opening the question…'} Number ${esc(g.q)}</p>`;
  const q=Q.get(g.q);if(!q)return `<p class="mt">This question is no longer on the site. Number ${esc(g.q)}</p>`;
  const n=q.o.map((_,i)=>g.a.filter(x=>x.o===String(i)).length);
  return `<ul class="op">${q.o.map((o,i)=>`<li class="${i?'':'y'}"><span>${esc(o)}</span>${i?'':'<i>right</i>'}${n[i]?`<i class="ch">chosen${n[i]>1?' '+n[i]:''}</i>`:''}</li>`).join('')}</ul><p class="mt">Topic: ${esc(q.tn)}. ${esc(q.e)}</p><p class="mt">Number ${esc(g.q)}</p>`;
}
function report(g){
  const o=open.has(g.k),Q=F[cur]?.q,q=g.q&&Q instanceof Map?Q.get(g.q):null,x=g.a[0],k=Object.entries(g.a.reduce((m,x)=>{const z=zr(x.z);m[z]=(m[z]||0)+1;return m},{})).map(([z,n])=>z+(n>1?' '+n:'')).join(', ');
  return wrap(g,g.q?(q?esc(q.q):'Question '+esc(g.q)):esc(x.x)||k,[k,g.q?many(people(g.a),'person','people'):who(x)],()=>`${g.q?question(g):''}${!g.q&&g.a.length===1?`<p class="mt">${line(x)}</p>`:g.a.map(x=>`<div class="en"><p class="z">${zr(x.z)}<span>${when(x.d)}</span></p>${x.x?txt(x.x,'tx'):''}<p>${who(x)}</p>${g.q?`<p class="mt">${q&&q.o[x.o]?'Chose: '+esc(q.o[x.o]):x.o?'Chose option '+esc(x.o):'No answer chosen yet'}</p>`:''}<p class="mt">${line(x)}</p></div>`).join('')}`);
}
function error(g){
  const a=g.a,x=a[0],n=a.reduce((s,x)=>s+(+x.c||1),0),plus=a.some(x=>x.c>1)?' or more':'',p=people(a),f=a[a.length-1],names=[...new Map(a.map((x,i)=>[x.u||'?'+i,x])).values()];
  return wrap(g,esc(x.e),[ze(x.z),esc(x.l),`${n}${plus} ${n===1?'time':'times'}`,many(p,'person','people')],()=>`<dl>${def('Place',esc(x.l))}${def('People',names.slice(0,12).map(x=>`<p>${who(x)}<span>${when(x.d)}</span></p>`).join('')+(p>12?`<p>and ${p-12} more</p>`:''))}
  ${def('First',when(f.d)+(f.c>1?' or earlier':''))}${def('Last',when(g.last))}${def('Version',uniq(a,x=>x.v).sort((a,b)=>b-a).map(v=>'v'+esc(v)).join(', '))}${def('Browser',uniq(a,x=>x.b).map(b=>`<p>${esc(b)}</p>`).join(''))}${def('Window',esc(uniq(a,x=>x.w).join(', ')))}${def('Page',uniq(a,x=>x.p).map(p=>`<p>${pgName(p)}${p[0]==='#'?`<span>${esc(p)}</span>`:''}</p>`).join(''))}${def('Question',esc(uniq(a,x=>x.q).join(', ')))}${def('Before it',esc(x.a))}${def('Internet',a.some(x=>x.n===false)?'was off':'')}${def('Words',esc(x.x))}</dl>${x.s?`<details data-d="${esc(g.k)}" ${open.has('s:'+g.k)?'open':''}><summary>Stack</summary><pre>${esc(x.s)}</pre></details>`:''}`);
}
function wrap(g,title,meta,body){
  const o=open.has(g.k),m=R[cur].st[g.k];
  return [g.k,`<section class="g s-${g.s}"><button class="gh" data-a="open" data-v="${esc(g.k)}" aria-expanded="${o}"><span class="s">${ST[g.s]}${g.s==='f'||g.s==='b'&&m.s==='f'?` <small>${g.s==='b'?'fixed in ':''}v${esc(m.v)}</small>`:''}</span><b dir="auto">${title}</b><span class="mt">${meta.filter(Boolean).join(' · ')} · ${when(g.last)}</span>${ic('more')}</button>
  ${o?`<div class="gb">${body()}<div class="sb" role="group" aria-label="Status">${['n','c','f','r'].map(s=>`<button class="btn" data-a="st" data-v="${esc(g.k)} ${s}" aria-pressed="${g.s===s}">${ST[s]}</button>`).join('')}</div></div>`:''}</section>`];
}
function entries(t){
  const r=R[cur],what=t==='rep'?'reports':'errors';if(!r)return [empty('Loading…')];if(r.off)return [empty(`The database doesn’t give out ${what} yet.`)];
  const g=groups(cur)[t],s=all0[t]?g:g.filter(isOpen),c=g.filter(x=>!isOpen(x)).reduce((n,x)=>n+x.a.length,0),a=asking==='c:'+t;
  return [['bar',`<div class="fb"><div class="sg" role="group" aria-label="Show">${[['','Open',g.filter(isOpen).length],['1','All',g.length]].map(([v,n,k])=>`<button data-a="show" data-v="${v}" aria-pressed="${!!v===all0[t]}">${n}<em>${k}</em></button>`).join('')}</div>${c&&!a?btn('clean',t,'bin','Clean up '+c,'cl'):''}</div>`],
  ...(a&&c?[['ask',sure(`Remove ${many(c,'entry','entries')} marked fixed or rejected? This can’t be undone.`,'cleanyes',t,'Remove')]]:[]),
  ['l',LIST,s.length?s.map(t==='rep'?report:error):[empty(g.length?`Nothing open. ${many(g.length,'group')} under All.`:`No ${what}.`)]]];
}
function notes(){
  const n=F[cur]?.notes;if(!site(cur).url)return [empty('No notes yet. The site is not live.')];if(!n)return [empty('Loading…')];if(n==='bad')return [empty('The notes didn’t load. They are asked for again by themselves.')];if(!n.length)return [empty('No notes yet.')];
  const L=(t,a)=>Array.isArray(a)&&a.length?`<div><dt>${t}</dt><dd>${a.map(x=>`<p>${esc(x)}</p>`).join('')}</dd></div>`:'',day=d=>/^\d{4}-\d\d-\d\d$/.test(d)?new Date(d+'T12:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'';
  return n.map(x=>['v'+x.v,`<section class="pn"><h2>v${esc(x.v)}<em>${day(x.d)}</em></h2><dl>${L('New',x.new)}${L('Fixed',x.fixed)}${L('Known',x.known)}</dl></section>`]);
}
/* lines at the top of a class, only when something needs a look now */
function alerts(){
  const r=R[cur];if(!r||r.off)return [];const E=groups(cur).err.filter(isOpen),now=Date.now(),A=[],since=(z,h)=>people(E.filter(g=>z.includes(g.a[0].z)).flatMap(g=>g.a.filter(x=>now-x.d<h*HOUR)));
  E.forEach(g=>{const n=people(g.a.filter(x=>now-x.d<HOUR));if(n>=5)A.push(['err',`${n} people had the same error in the last hour.`,g.k])});
  let n=since(['save'],24);if(n)A.push(['err',`Answers were not saved for ${many(n,'person','people')} in the last 24 hours.`]);
  n=since(['blank','open'],24);if(n>2)A.push(['err',`The site stayed blank for ${n} people in the last 24 hours.`]);
  const b=rows(r.box);if(b.length>=MAX.box*.8)A.push([b.filter(e=>e[1].f).length>b.length/2?'err':'rep',`${b.length} of ${MAX.box} places for people who are not signed in are taken.${b.length>=MAX.box?' New ones don’t arrive.':''}`]);
  for(const [t,w] of [['rep','reports'],['err','errors']]){const f=rows(r[t]).filter(e=>rows(e[1]).length>=MAX[t]);if(f.length)A.push([t,`${f.slice(0,3).map(e=>`<bdi>${esc((D[cur]||[]).find(p=>p.uid===e[0])?.f||'One account')}</bdi>`).join(', ')}${f.length>3?` and ${f.length-3} more`:''}: all ${MAX[t]} places for ${w} are taken. New ones don’t arrive.`])}
  return A.map(([t,h,g],i)=>['a'+i,`<button class="al" data-a="go" data-v="${t} ${esc(g||'')}"><span>${h}</span></button>`]);
}
function paint(){
  const home=cur==='all',S=home?null:site(cur),v=F[cur]?.v,cnt=home?{}:{acc:part(cur,'w').length,rep:news(cur,'rep'),err:news(cur,'err'),notes:newNotes(cur)};
  const B=[...(CONF.demo?[['demo','<p class="demo">Preview with invented names. Nothing here is saved.</p>']]:[]),['top',`<div class="top"><h1>Panel</h1>${btn('so','','out','Sign out')}</div>`],
  ['tabs',`<div class="tabs" role="tablist" aria-label="Class"><button role="tab" data-a="tab" data-v="all" aria-selected="${home}">All</button>${CONF.sites.map(s=>{const k=part(s.id,'w').length,e=news(s.id,'rep')+news(s.id,'err');return `<button role="tab" data-a="tab" data-v="${s.id}" aria-selected="${s.id===cur}">${s.g}${k?`<i aria-label="${k} waiting">${k}</i>`:''}${e?`<i class="e" aria-label="${e} new in reports and errors">${e}</i>`:''}</button>`}).join('')}</div>`],
  ...(home?[['note',`<p class="msg" role="status">${note}</p>`],...overview()]:[
  ['name',`<div class="nm"><h2>${esc(S.name)}</h2><p class="sub">${S.url?`<a href="${esc(S.url)}" target="_blank" rel="noopener">${esc(S.url.replace(/^https?:../,''))}</a>${v?` v${v}`:''}`:'The address comes when the site is ready.'}</p></div>`],
  ['alerts','<div class="als"></div>',alerts()],
  ['sub',`<div class="tabs sub2" role="tablist" aria-label="Part">${SUB.map(([k,t])=>`<button role="tab" data-a="sub" data-v="${k}" aria-selected="${k===sub}"><span>${t}</span>${cnt[k]?`<i aria-label="${cnt[k]} new">${cnt[k]}</i>`:''}</button>`).join('')}</div>`],
  ['note',`<p class="msg" role="status">${note}</p>`],
  ...(sub==='acc'?(D[cur]?accounts():[empty('Loading…')]):sub==='notes'?notes():entries(sub)).map(b=>[sub+cur+b[0],b[1],b[2]])])];
  fill($,B);B.forEach((b,i)=>{if(b[2])fill($.children[i],b[2])});
  if(!home&&sub==='notes'&&cnt.notes&&!document.hidden)try{localStorage.setItem('acc.notes.'+cur,F[cur].notes[0].v)}catch{}
}
/* ---------- what the buttons do ---------- */
async function write(f){
  if(busy)return;busy=true;gen++;$.classList.add('busy');
  try{await f();note=''}catch(e){note=denied(e)?'Not saved. The database refused it.':'Not saved. Check the connection and press again.'}
  gen++;busy=false;$.classList.remove('busy');if(token)paint();
}
const set=m=>{const id=cur;return write(async()=>{await db('PATCH',id+'/ok',m);D[id].forEach(x=>{if(Object.hasOwn(m,x.uid))x.s=m[x.uid]})})};
const go=()=>{asking='';try{sessionStorage.setItem('acc.tab',cur);sessionStorage.setItem('acc.sub',sub)}catch{}eager=cur==='all';paint();all()};
const ACT={
  tab(v){cur=v;find=pick='';go()},at(v){[cur,sub]=v.split(' ');find=pick='';go();scrollTo(0,0)},cls(v){pick=v;const f=document.getElementById('find');if(f)f.value=find='';paint()},sub(v){sub=v;find='';go()},go(v){const [t,g]=v.split(' ');sub=t;if(g)open.add(g);go()},
  set(v,b){set({[v]:b.dataset.s})},allok(){set(Object.fromEntries(part(cur,'w').map(x=>[x.uid,'y'])))},
  del(v){asking='d:'+v;paint();keep()},clean(v){asking='c:'+v;paint();keep()},keep(){asking='';paint()},
  delyes(u){const id=cur,r=R[id];write(async()=>{
    const m={['users/'+u]:null,['data/'+u]:null,['rep/'+u]:null,['err/'+u]:null,['ok/'+u]:'x'},st=Object.keys(r?.st||{}).filter(k=>k.startsWith('r_')&&k.endsWith('_'+u));st.forEach(k=>m['st/'+k]=null);
    await db('PATCH',id,m);await db('PATCH',id,{['on/'+u]:null,['late/'+u]:null}).catch(()=>{});D[id]=D[id].filter(x=>x.uid!==u);if(r&&!r.off){for(const t of ['rep','err'])if(r[t])delete r[t][u];st.forEach(k=>delete r.st[k]);delete r.g}asking=''})},
  /* read again first: a place may have been taken by a new entry since. Marks of single reports go with their report */
  cleanyes(t){const id=cur;write(async()=>{
    await readRep(id,gen,1);const L=Object.values(groups(id)).flat(),g=groups(id)[t].filter(x=>!isOpen(x)),a=g.flatMap(x=>x.a),m=Object.fromEntries([...a.map(x=>[x.path,null]),...Object.keys(R[id].st).filter(k=>k.startsWith('b_')&&!L.some(x=>x.k===k&&isOpen(x))).map(k=>['st/'+k,null])]);
    if(Object.keys(m).length)await db('PATCH',id,m);await readRep(id,gen,1);asking=''})},
  open(v){if(!open.delete(v))open.add(v);paint()},show(v){all0[sub]=!!v;asking='';paint()},
  st(v){const id=cur,t=sub,[k,s]=v.split(' ');write(async()=>{
    if(s==='f'&&site(id).url)await version(id);const g=groups(id)[t].find(x=>x.k===k);if(!g)return;const top=Math.max(F[id]?.v||0,...g.a.map(x=>+x.v||0));
    R[id].st[k]=await db('PUT',`${id}/st/${k}`,{s,v:top,t:{'.sv':'timestamp'}});delete R[id].g})},
  async so(){clearTimeout(timer);gen++;await signOut();token=null;D={};A={};R={};F={};open.clear();asking='';gate()},
  async si(){const g=document.querySelector('.msg');g.textContent='';try{await signIn();$.innerHTML='<p class="sub">Loading…</p>';await all()}catch(e){g.textContent=/popup-closed|cancelled/.test(e.code||'')?'The Google window was closed before signing in.':/popup-blocked/.test(e.code||'')?'The browser blocked the Google window. Allow pop-ups for this page and press again.':'Signing in didn’t work: '+(e.code||e.message)}},
};
const keep=()=>$.querySelector('[data-a=keep]')?.focus({preventScroll:true});
$.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b&&!busy)ACT[b.dataset.a](b.dataset.v,b)});
$.addEventListener('input',e=>{if(e.target.id==='find'){find=e.target.value;paint()}});
$.addEventListener('toggle',e=>{const k=e.target.dataset?.d;if(k)open[e.target.open?'add':'delete']('s:'+k)},true);
function gate(m=''){
  clearTimeout(timer);$.innerHTML=`<div class="in"><h1>Panel</h1><p class="sub">It opens only for the owner’s Google account.</p><p><button class="btn" id="si" data-a="si">${ic('lock')}Sign in with Google</button></p><p class="msg" role="alert">${m}</p></div>`;
}
/* the preview: the same page over an invented database that lives only in memory */
function demo(){
  const first=JSON.stringify(CONF.demo);let T=JSON.parse(first);const at=p=>p.split('/').reduce((o,k)=>o?.[k],T)??null,copy=x=>JSON.parse(JSON.stringify(x));
  db=async(m,p,v)=>{if(m==='GET')return copy(at(p));const put=(q,x)=>{const a=q.split('/'),k=a.pop(),o=a.reduce((o,k)=>o[k]=o[k]||{},T);if(x===null)delete o[k];else o[k]=x};
    if(v&&v.t&&v.t['.sv'])v={...v,t:Date.now()};if(m==='PUT')put(p,v);else for(const k in v)put(p+'/'+k,v[k]);return v};
  file=async()=>({ok:false});token=async()=>'';signIn=async()=>{token=async()=>''};signOut=async()=>{T=JSON.parse(first);setTimeout(fs,0)};
  const fs=()=>{for(const id in CONF.files){const f=CONF.files[id];F[id]={at:Infinity,v:f.v,notes:f.notes,q:new Map(f.q.map(q=>[q.i,q]))}}};fs();all();
}
if(CONF.demo)demo();
else try{
  const A=await import('./firebase-auth.js?v=10'),{initializeApp}=A;
  const auth=A.getAuth(initializeApp({apiKey:CONF.apiKey,authDomain:CONF.authDomain,projectId:CONF.projectId},'accounts')),P=new A.GoogleAuthProvider();P.setCustomParameters({prompt:'select_account'});
  if(CONF.emu)A.connectAuthEmulator(auth,CONF.emu,{disableWarnings:true});
  await A.setPersistence(auth,A.browserLocalPersistence);
  const take=()=>{token=()=>auth.currentUser.getIdToken()};
  signIn=async()=>{await(CONF.emu?A.signInWithCredential(auth,A.GoogleAuthProvider.credential(window.TESTCRED)):A.signInWithPopup(auth,P));take()};signOut=()=>A.signOut(auth);
  await auth.authStateReady();if(auth.currentUser&&!auth.currentUser.isAnonymous){take();await all()}else gate();
}catch(e){$.innerHTML='<p class="msg">The sign-in part didn’t load. Check the connection and reload the page.</p>'}
