/* The frames of the two corner clips: inked by hand, redrawn about six times a second, and now and then a thin thread runs along them. */
document.querySelectorAll('.corner').forEach((box,no)=>{
const cv=document.createElement('canvas'),g=cv.getContext('2d'),M=18,FPS=6,still=matchMedia('(prefers-reduced-motion: reduce)');cv.setAttribute('aria-hidden','true');box.append(cv);
let W,H,D,V=[],cur=0,thr=null,next=0,shown=0,raf=0;
const rnd=s=>()=>(s=(s*16807)%2147483647)/2147483647;
/* one side: a long brush stroke that starts before the corner and ends behind it; base = what all versions share, r = this version's hand */
function side(c,x0,y0,x1,y1,base,r){const l=Math.hypot(x1-x0,y1-y0),ux=(x1-x0)/l,uy=(y1-y0)/l,nx=-uy,ny=ux,a=-(2+base()*8+r()*3),b=l+2+base()*9+r()*3,n=Math.round(l/7),bow=(base()-.5)*2.4,w0=1.35+base()*.9,f1=base()*6,f2=base()*6,P=[],Q=[];let j=0;
 for(let k=0;k<=n;k++){const t=k/n,s=a+(b-a)*t,env=Math.min(1,t*9+.12)*Math.min(1,(1-t)*5+.08);j=j*.6+(r()-.5)*1.15;const o=bow*Math.sin(t*Math.PI)+j,h=w0*env*(.72+.38*Math.sin(t*9+f1)+.22*Math.sin(t*23+f2)+(r()-.5)*.8);const x=x0+ux*s+nx*o,y=y0+uy*s+ny*o,q=Math.max(.22,h);P.push([x+nx*q,y+ny*q]);Q.unshift([x-nx*q*.85,y-ny*q*.85])}
 c.fillStyle='#f0f0f0';c.beginPath();P.concat(Q).forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.fill();
 /* dry places, where the brush ran out */
 c.strokeStyle='#000';for(let k=0;k<5;k++){const s=base()*l*.92+r()*6,e=s+5+base()*20,o=(base()-.5)*2;c.lineWidth=.35+r()*.6;c.beginPath();c.moveTo(x0+ux*s+nx*o,y0+uy*s+ny*o);c.lineTo(x0+ux*e+nx*(o+r()-.5),y0+uy*e+ny*(o+r()-.5));c.stroke()}
 /* a second, thinner go at the same line */
 const s=l*(.05+base()*.35),e=l*(.6+base()*.38),o=2.6+base()*1.6+r()*.7;c.strokeStyle='#cfcfcf';c.lineWidth=.5+r()*.3;c.beginPath();for(let k=0;k<=12;k++){const q=s+(e-s)*k/12,z=o+(r()-.5)*.9;c[k?'lineTo':'moveTo'](x0+ux*q+nx*z,y0+uy*q+ny*z)}c.stroke()}
function build(){W=box.clientWidth;H=box.clientHeight;D=Math.min(2,devicePixelRatio||1);if(!W||!H)return;cv.width=(W+2*M)*D;cv.height=(H+2*M)*D;V=[0,1,2,3].map(k=>{const o=document.createElement('canvas');o.width=cv.width;o.height=cv.height;const c=o.getContext('2d'),b=rnd(77+no*5021),r=rnd(901+k*137+no*3001);c.scale(D,D);c.translate(M,M);side(c,W,0,0,0,b,r);side(c,0,0,0,H,b,r);side(c,0,H,W,H,b,r);side(c,W,H,W,0,b,r);return o});paint(0)}
/* a thread: follows the edge, floats a little off it, and leaves past a corner */
const edge=s=>{const p=2*(W+H);s=((s%p)+p)%p;return s<W?[s,0,1,0]:s<W+H?[W,s-W,0,1]:s<2*W+H?[W-(s-W-H),H,-1,0]:[0,H-(s-2*W-H),0,-1]};
function start(t){const C=[W,W+H,2*W+H,2*(W+H)],i=Math.floor(Math.random()*4),run=60+Math.random()*(i%2?H:W)*.8;thr={t,end:C[i],from:C[i]-run,len:70+Math.random()*50,v:150+Math.random()*90,f:Math.random()*6,a:1.5+Math.random()*2.5,c:(Math.random()-.5)*.09}}
function thread(t){const e=thr,h=(t-e.t)/1000*e.v,tail=h-e.len,total=e.end-e.from+M*.95;if(tail>total){thr=null;next=t+4e3+Math.random()*6e3;return}
 g.beginPath();let on=0;for(let s=Math.max(0,tail);s<=Math.min(h,total);s+=3){const past=e.from+s-e.end,q=edge(Math.min(e.from+s,e.end-.01)),o=e.a*Math.sin(s/17+e.f)*Math.min(1,s/30)-1,x=q[0]+q[3]*o+(past>0?q[2]*past-q[3]*past*past*e.c:0),y=q[1]-q[2]*o+(past>0?q[3]*past+q[2]*past*past*e.c:0);g[on++?'lineTo':'moveTo'](x,y)}g.lineWidth=.8;g.strokeStyle='#fff';g.lineCap='round';g.globalAlpha=.9;g.stroke();g.globalAlpha=1}
function paint(t){g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,cv.width,cv.height);if(V[cur])g.drawImage(V[cur],0,0);g.setTransform(D,0,0,D,M*D,M*D);if(thr)thread(t)}
function tick(t){raf=requestAnimationFrame(tick);if(!V.length)return build();let ch=!!thr;if(t-shown>1000/FPS){shown=t;cur=(cur+1+Math.floor(Math.random()*3))%4;ch=true}if(!thr&&t>next&&next){start(t);ch=true}if(!next)next=t+2500;if(ch)paint(t)}
function go(){cancelAnimationFrame(raf);if(!document.hidden&&!still.matches)raf=requestAnimationFrame(tick)}
new ResizeObserver(()=>{if(box.clientWidth!==W||box.clientHeight!==H)build()}).observe(box);document.addEventListener('visibilitychange',()=>{thr=null;next=0;go()});still.addEventListener('change',()=>{thr=null;build();go()});build();go();
});
/* the clips run only while they can be seen; with reduced motion their first picture stands still */
(()=>{const V=[...document.querySelectorAll('.corner video')],still=matchMedia('(prefers-reduced-motion: reduce)'),seen=new Set();
const go=()=>V.forEach(v=>{v.muted=true;if(!still.matches&&!document.hidden&&seen.has(v)){const p=v.play();if(p)p.catch(()=>{})}else{v.pause();if(still.matches&&v.currentTime)v.load()}});
const io=new IntersectionObserver(e=>{e.forEach(x=>seen[x.isIntersecting?'add':'delete'](x.target));go()});V.forEach(v=>{v.removeAttribute('autoplay');io.observe(v)});
document.addEventListener('visibilitychange',go);still.addEventListener('change',go)})();
