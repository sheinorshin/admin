/* An ink centipede that walks behind the page. Own drawing: every plate is brushed once with a fixed seed, then only moved. */
(()=>{
const still=matchMedia('(prefers-reduced-motion: reduce)'),cv=document.createElement('canvas'),g=cv.getContext('2d');
cv.className='bug';cv.setAttribute('aria-hidden','true');document.body.prepend(cv);
const N=20,PI=Math.PI,LIGHT='#ececec',INK='#000';
let seed=41;const rn=()=>(seed=(seed*16807)%2147483647)/2147483647,rr=(a,b)=>a+rn()*(b-a),R=(a,b)=>a+Math.random()*(b-a);
let W=0,H=0,D=1,LEN=0,GAP=0,BW=0,LEG=0,plates=[],head,legs=[],trail=[],hx=0,hy=0,ha=0,dist=0,v=0,vt=0,mode='',until=0,tx=0,ty=0,alpha=1,ink=[],last=0,raf=0,boxes=[],boxT=0,wob=0,dropAt=0,gait=0;
const wide=i=>{const u=i/(N-1);return BW*(.66+.34*Math.min(1,u*4.2))*(1-.3*Math.max(0,(u-.72)/.28))}; /* 0 = behind the head */
/* a closed rough outline: points on a squarish curve, each pushed a little */
function blob(c,rx,ry,sq,j,n=26){c.beginPath();for(let k=0;k<n;k++){const a=k/n*2*PI,ca=Math.cos(a),sa=Math.sin(a),x=Math.sign(ca)*Math.abs(ca)**sq*rx+rr(-j,j),y=Math.sign(sa)*Math.abs(sa)**sq*ry+rr(-j,j);k?c.lineTo(x,y):c.moveTo(x,y)}c.closePath()}
/* one stroke of a dry brush: thick in the middle, thin at the ends */
function brush(c,x0,y0,x1,y1,w,col){const dx=x1-x0,dy=y1-y0,l=Math.hypot(dx,dy)||1,nx=-dy/l,ny=dx/l,m=7,b=rr(-.12,.12)*l;c.beginPath();const p=[];for(let k=0;k<=m;k++){const t=k/m,q=Math.sin(t*PI)*.85+.15,h=w/2*q*rr(.65,1.25),o=Math.sin(t*PI)*b;p.push([x0+dx*t+nx*o,y0+dy*t+ny*o,h])}
 p.forEach(([x,y,h],k)=>k?c.lineTo(x+nx*h,y+ny*h):c.moveTo(x+nx*h,y+ny*h));p.reverse().forEach(([x,y,h])=>c.lineTo(x-nx*h,y-ny*h));c.closePath();c.fillStyle=col;c.fill()}
function sprite(l,w,fn){const S=3*D,m=5,o=document.createElement('canvas');o.width=Math.ceil((l+2*m)*S);o.height=Math.ceil((w+2*m)*S);const c=o.getContext('2d');c.scale(S,S);c.translate(l/2+m,w/2+m);fn(c);return{o,w:o.width/S,h:o.height/S}}
function plate(l,w,i){return sprite(l,w,c=>{const a=l/2,b=w/2,u=BW/24;
 blob(c,a+1.7*u,b+1.8*u,.5,.7*u);c.fillStyle=INK;c.fill();                    /* black gap to the neighbour */
 blob(c,a+.1*u,b+.6*u,.5,.75*u);c.fillStyle=LIGHT;c.fill();                      /* light edge, here thick, there gone */
 for(let k=0;k<4;k++){const z=rr(0,2*PI),x=Math.cos(z)*a,y=Math.sin(z)*b;brush(c,x-Math.sin(z)*rr(2,5)*u,y+Math.cos(z)*rr(2,5)*u,x+Math.sin(z)*rr(1,4)*u,y-Math.cos(z)*rr(1,4)*u,rr(1.4,2.8)*u,INK)}
 blob(c,a-.55*u,b-.5*u,.55,.75*u);c.fillStyle=INK;c.fill();                      /* the heavy ink */
 const d=rr(-.03,.03)*w;                                                        /* two rough light patches, a dark spine between */
 for(const s of[-1,1]){const cy=d+s*b*.46,ph=b*.4*rr(.84,1.08),pl=(a-1.35*u)*rr(.86,1.05);c.save();c.translate(rr(-.4,.4)*u,cy);blob(c,pl,ph,.6,1.05*u,20);c.fillStyle=LIGHT;c.fill();c.clip();
  for(let k=0;k<4;k++){const y=rr(-ph,ph),x=rr(-pl,pl*.3);brush(c,x,y,x+rr(.5,1.3)*pl,y+rr(-.8,.8)*u,rr(.35,.95)*u,INK)}      /* bristles */
  if(rn()<.55)brush(c,-pl,s*ph*.9,pl*.9,s*ph*rr(.5,.9),rr(1.2,2.2)*u,INK);if(rn()<.4)brush(c,pl*rr(-.3,.5),-ph,pl*rr(-.2,.6),ph,rr(.6,1.1)*u,INK);c.restore()}
 for(let k=0;k<3;k++){const x=rr(-a*.6,a*.6);brush(c,x,d-rr(.6,1.6)*u,x+rr(1.5,3)*u,d+rr(-.6,.6)*u,.45*u,'#9a9a9a')}          /* a little dry grey on the spine */
})}
function headSprite(l,w){return sprite(l*1.25,w,c=>{const a=l*.62,b=w/2,u=BW/24;
 for(const s of[-1,1]){c.save();c.scale(1,s);c.beginPath();c.moveTo(a*.2,b*.72);c.quadraticCurveTo(a*1.18,b*1.02,a*1.3,b*.12);c.quadraticCurveTo(a*.98,b*.62,a*.3,b*.36);c.closePath();c.fillStyle=LIGHT;c.fill();c.lineWidth=.8*u;c.strokeStyle=INK;c.stroke();c.restore()}
 blob(c,a+1.3*u,b+1.2*u,.86,.4*u);c.fillStyle=INK;c.fill();blob(c,a,b,.86,.45*u);c.fillStyle=LIGHT;c.fill();blob(c,a-.8*u,b-.9*u,.86,.45*u);c.fillStyle=INK;c.fill();
 c.save();c.translate(a*.12,0);blob(c,a*.62,b*.6,.8,.7*u);c.fillStyle=LIGHT;c.fill();c.clip();for(let k=0;k<6;k++){const y=rr(-b*.6,b*.6);brush(c,-a*.6,y,rr(-.1,.5)*a,y*.8,rr(.35,.7)*u,INK)}brush(c,-a*.7,0,a*.35,0,1.1*u,INK);c.restore();
 for(const s of[-1,1]){c.beginPath();c.ellipse(a*.5,s*b*.52,1.7*u,1.25*u,s*.5,0,2*PI);c.fillStyle=INK;c.fill()}})}
function build(){W=innerWidth;H=innerHeight;D=Math.min(2,devicePixelRatio||1);cv.width=W*D;cv.height=H*D;cv.style.width=W+'px';cv.style.height=H+'px';
 const L=W<620?98:W<1000?130:165;if(L!==LEN){LEN=L;GAP=LEN/(N+1);BW=LEN*.093;LEG=LEN*.106;seed=41;plates=[];legs=[];for(let i=0;i<N;i++){plates.push(plate(GAP*1.02,wide(i),i));const f=Math.min(1,.5+i*.12)*(i>N-3?1.12:1);legs.push([-1,1].map(()=>({l:LEG*f*rr(.9,1.1),b:rr(.8,1.15),j:rr(.44,.6),dark:rn()<.3,off:rr(-.05,.05)})))}head=headSprite(GAP*1.55,wide(0)*1.34)}}
/* the way the head went: newest first, one point every 2 px */
function at(s){const k=s/2,i=Math.min(trail.length-2,Math.floor(k)),f=Math.min(1,k-i),a=trail[i],b=trail[i+1];return[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]}
function pose(s){const[x,y]=at(s),p=at(Math.max(0,s-4)),q=at(s+4);return{x,y,a:Math.atan2(p[1]-q[1],p[0]-q[0])}}
/* a leg or feeler: tapered, bent, pointed */
function limb(x0,y0,xk,yk,x1,y1,w,o){const n=9,L=[],Q=[];for(let k=0;k<=n;k++){const t=k/n,m=1-t,x=m*m*x0+2*m*t*xk+t*t*x1,y=m*m*y0+2*m*t*yk+t*t*y1,dx=2*m*(xk-x0)+2*t*(x1-xk),dy=2*m*(yk-y0)+2*t*(y1-yk),d=Math.hypot(dx,dy)||1,h=w/2*(1-t**1.5*.94)*(1+.13*Math.sin(k*2.1+(o.b||1)*9));L.push([x-dy/d*h,y+dx/d*h]);Q.push([x+dy/d*h,y-dx/d*h])}
 g.beginPath();L.forEach((p,k)=>k?g.lineTo(...p):g.moveTo(...p));Q.reverse().forEach(p=>g.lineTo(...p));g.closePath();g.lineWidth=w*.5;g.strokeStyle=INK;g.stroke();g.fillStyle=LIGHT;g.fill();
 if(o.dark){g.beginPath();for(let k=1;k<=5;k++){const a=L[k],b=Q[n-k];g[k>1?'lineTo':'moveTo']((a[0]+b[0])/2,(a[1]+b[1])/2)}g.lineWidth=w*.42;g.strokeStyle=INK;g.stroke()}
 for(const t of o.cut||[]){const k=Math.round(t*n),a=L[k],b=Q[n-k];g.beginPath();g.moveTo(...a);g.lineTo(...b);g.lineWidth=Math.max(.8,w*.3);g.strokeStyle=INK;g.stroke()}}
/* longer steps when it hurries; the gait counts steps, so a foot on the ground never slides */
const stride=()=>.72+.5*Math.min(1,v/(LEN*2));
function draw(t){g.setTransform(D,0,0,D,0,0);g.clearRect(0,0,W,H);
 for(const d of ink){const f=1-(t-d.t)/d.life;if(f<=0)continue;g.globalAlpha=Math.min(1,f*1.6)*.8*alpha;g.fillStyle=LIGHT;g.beginPath();d.p.forEach(([x,y],k)=>k?g.lineTo(d.x+x,d.y+y):g.moveTo(d.x+x,d.y+y));g.fill()}ink=ink.filter(d=>t-d.t<d.life);
 g.globalAlpha=alpha;const P=[];for(let i=0;i<N;i++)P.push(pose(GAP*(i+1.15)));const h=pose(GAP*.1),ST=LEG*stride(),duty=.66;
 const e=P[N-1],c0=Math.cos(e.a),s0=Math.sin(e.a);                                        /* the two long tail legs */
 for(const s of[-1,1]){const sw=Math.sin(t/900+s)*.05+Math.sin(dist/26+s)*.05,a=e.a+PI-s*(.36+sw),a2=e.a+PI-s*(.6+sw*2),L=LEG*1.75,x=e.x-c0*GAP*.3-s0*s*BW*.26,y=e.y-s0*GAP*.3+c0*s*BW*.26;limb(x,y,x+Math.cos(a)*L*.55,y+Math.sin(a)*L*.55,x+Math.cos(a)*L*.5+Math.cos(a2)*L*.55,y+Math.sin(a)*L*.5+Math.sin(a2)*L*.55,BW*.25,{b:1,cut:[.33,.62]})}
 for(let i=N-1;i>=0;i--)for(const k of[0,1]){const s=k?1:-1,q=P[i],l=legs[i][k],ca=Math.cos(q.a),sa=Math.sin(q.a),w=wide(i)*.4;
  let p=(gait+i*.115+(k?.5:0)+l.off)%1;if(p<0)p++;let along,lift=0;if(p<duty)along=ST*(.5-p/duty);else{const z=(p-duty)/(1-duty);along=ST*(-.5+z*z*(3-2*z));lift=Math.sin(z*PI)}   /* on the ground it stays where it stands */
  const f=(x,y)=>[q.x+ca*x-sa*y*s,q.y+sa*x+ca*y*s],reach=l.l*(1-.16*lift),base=f(0,w),knee=f(GAP*.45+along*.35,w+reach*.62*l.b),tip=f(along-l.l*.34,w+reach);
  limb(...base,...knee,...tip,BW*.23*(1+.12*lift),{b:l.b,dark:l.dark,cut:[l.j]})}
 for(let i=N-1;i>=0;i--){const q=P[i],s=plates[i];g.save();g.translate(q.x,q.y);g.rotate(q.a);g.drawImage(s.o,-s.w/2,-s.h/2,s.w,s.h);g.restore()}
 const taste=mode==='taste'?1:.3,hh=h.a+(mode==='taste'?Math.sin(t/420)*.16:0);
 for(const s of[-1,1]){const w1=Math.sin(t/(taste>.5?150:330)+s*1.4)*(.12+.3*taste),a=hh+s*(.42+w1*.5),a2=hh+s*(.78+w1),L=LEG*1.02,x=h.x+Math.cos(hh)*GAP*.8-Math.sin(hh)*s*BW*.17,y=h.y+Math.sin(hh)*GAP*.8+Math.cos(hh)*s*BW*.17;limb(x,y,x+Math.cos(a)*L*.55,y+Math.sin(a)*L*.55,x+Math.cos(a)*L*.5+Math.cos(a2)*L*.55,y+Math.sin(a)*L*.5+Math.sin(a2)*L*.55,BW*.15,{b:1.1,cut:[.3,.52,.74]})}
 g.save();g.translate(h.x,h.y);g.rotate(hh);g.drawImage(head.o,-head.w/2,-head.h/2,head.w,head.h);g.restore();g.globalAlpha=1}
/* where the words are: it likes the empty places and turns pale when it has to pass behind text */
function look(){boxes=[...document.querySelectorAll('main .top,main .tabs,main .sub,main .hd,main .r,main .empty,main .in,main .btn,main .find,.corner')].map(e=>e.getBoundingClientRect()).filter(r=>r.width&&r.bottom>0&&r.top<H)}
const over=(x,y,m=0)=>boxes.some(b=>x>b.left-m&&x<b.right+m&&y>b.top-m&&y<b.bottom+m);
function goal(){let best=-9;for(let k=0;k<14;k++){const x=R(30,W-30),y=R(30,H-30),d=Math.hypot(x-hx,y-hy);let s=Math.random()+(d>LEN*.7?1:0);for(let q=1;q<=4;q++)if(over(hx+(x-hx)*q/4,hy+(y-hy)*q/4,14))s-=.6;if(s>best){best=s;tx=x;ty=y}}}
function set(m,t){mode=m;if(m==='walk'){vt=LEN*R(.6,.86);until=t+R(1800,5200);goal()}if(m==='run'){vt=LEN*R(1.5,2.1);until=t+R(500,1300);goal()}if(m==='taste'){vt=0;until=t+R(600,2200)}
 if(m==='leave'){vt=LEN*R(.8,1.7);until=t+2e4;const a=[[-1,hy],[W+1,hy],[hx,-1],[hx,H+1]].sort((p,q)=>Math.hypot(p[0]-hx,p[1]-hy)-Math.hypot(q[0]-hx,q[1]-hy))[Math.random()<.7?0:1],o=LEN*1.6;tx=a[0]<0?-o:a[0]>W?W+o:a[0]+R(-80,80);ty=a[1]<0?-o:a[1]>H?H+o:a[1]+R(-80,80)}
 if(m==='away'){vt=v=0;until=t+R(3e3,9e3);ink=[]}}
function enter(t){const e=Math.floor(R(0,4)),o=LEG*2;[hx,hy,ha]=[[-o,R(.15,.9)*H,0],[W+o,R(.15,.9)*H,PI],[R(.1,.9)*W,-o,PI/2],[R(.1,.9)*W,H+o,-PI/2]][e];lay();set('walk',t)}
function lay(){trail=[];for(let k=0;k<=LEN*.75+20;k++)trail.push([hx-Math.cos(ha)*k*2,hy-Math.sin(ha)*k*2])}
function step(t,dt){if(t>boxT){look();boxT=t+700}
 if(mode==='away'){if(t>until)enter(t);return}
 const n=Math.hypot(tx-hx,ty-hy);
 if(mode==='leave'){if(trail.every(([x,y])=>x<-LEG*2||y<-LEG*2||x>W+LEG*2||y>H+LEG*2)||t>until)return set('away',t)}
 else if(t>until||(vt&&n<24)){const z=Math.random();set(mode==='taste'?(z<.45?'walk':z<.9?'run':'leave'):(z<.42?'taste':z<.62?'run':z<.9?'walk':'leave'),t)}
 v+=(vt-v)*Math.min(1,dt*(vt?6:11));if(v<.4&&!vt)v=0;wob+=v*dt;
 let d=Math.atan2(ty-hy,tx-hx)-ha+Math.sin(wob/(LEN*.13))*.75;d=Math.atan2(Math.sin(d),Math.cos(d));const m=v/(LEN*.155)*dt;ha+=Math.max(-m,Math.min(m,d*Math.min(1,dt*9)));
 let go=v*dt;dist+=go;gait+=go/(LEG*stride()/.66);hx+=Math.cos(ha)*go;hy+=Math.sin(ha)*go;
 for(;;){const[a,b]=trail[0],l=Math.hypot(hx-a,hy-b);if(l<2)break;trail.unshift([a+(hx-a)*2/l,b+(hy-b)*2/l]);trail.pop()}
 if(v&&dist>dropAt){dropAt=dist+R(LEN*.18,LEN*.75);const[x,y]=at(R(.2,.95)*LEN),s=Math.random()<.5?-1:1,a=R(0,6.3),r=LEN*R(.0028,.0092),q=[];for(let k=0;k<9;k++){const z=k/9*2*PI,o=r*R(.8,1.2);q.push([Math.cos(z)*o,Math.sin(z)*o])}ink.push({x:x+Math.cos(a)*LEG*1.3,y:y+Math.sin(a)*LEG*1.3*s,t,life:R(4e3,8e3),p:q})}
 let c=0;for(let i=0;i<=8;i++){const p=at(LEN*i/8);if(over(p[0],p[1],6))c++}const z=c?Math.max(.3,.62-c*.05):1;alpha+=(z-alpha)*Math.min(1,dt*6)}
function tick(t){raf=requestAnimationFrame(tick);const dt=Math.min(.05,(t-last)/1000||0);last=t;step(t,dt);if(mode==='away')g.clearRect(0,0,cv.width,cv.height);else draw(t)}
function rest(){hx=W<620?W*.72:W*.34;hy=H-LEN*.32;ha=.25;trail=[];let x=hx,y=hy,a=ha;for(let k=0;k<=LEN*.75+20;k++){trail.push([x,y]);a=ha+Math.sin(k*2/(LEN*.2))*.6;x-=Math.cos(a)*2;y-=Math.sin(a)*2}look();const c=trail.filter(p=>over(p[0],p[1],6)).length;alpha=c>4?.3:.9;draw(0)}
function start(){cancelAnimationFrame(raf);build();if(still.matches){mode='still';return rest()}if(!trail.length||mode==='still'){const t=performance.now();enter(t);hx=W<620?W*.2:W*.12;hy=H*.72;ha=-.2;lay();set('walk',t)}last=performance.now();if(!document.hidden)raf=requestAnimationFrame(tick)}
addEventListener('resize',()=>{const l=LEN;build();if(l!==LEN)lay();if(still.matches)rest()});
document.addEventListener('visibilitychange',()=>{cancelAnimationFrame(raf);if(!document.hidden&&!still.matches){const t=performance.now(),d=t-last;until+=d;for(const i of ink)i.t+=d;last=t;raf=requestAnimationFrame(tick)}});
still.addEventListener('change',start);start();
if(typeof BUG_TEST!=='undefined')window.__bug={T:0,get s(){return{mode,hx,hy,v,alpha,LEN}},set,run(ms){cancelAnimationFrame(raf);let t=this.T||(this.T=performance.now());for(let k=0;k<ms/16;k++){t+=16;step(t,.016)}this.T=t;if(mode!=='away')draw(t);last=performance.now()}};
})();
