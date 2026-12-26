/* The border of the two corner clips: TV static, the same black and white dots as on the screen in the clip. One dot = 2 px, about 13 changes a second,
   and only a part of the dots changes each time, so that it seethes and does not flash. Now and then a strip of rows slips sideways for a moment. */
(()=>{
const still=matchMedia('(prefers-reduced-motion: reduce)'),S=2,M=9,R=Math.random;
const F=[...document.querySelectorAll('.corner')].map(box=>{const cv=document.createElement('canvas');cv.setAttribute('aria-hidden','true');box.append(cv);const f={box,cv,g:cv.getContext('2d'),seen:true,next:0,slip:null};
 /* where the dots are: a band of four or five round the picture, its two edges uneven */
 f.size=()=>{const w=Math.round(box.clientWidth/S),h=Math.round(box.clientHeight/S);if(!w||!h||(w===f.w&&h===f.h))return;f.w=w;f.h=h;const W=f.W=w+2*M,H=f.H=h+2*M;cv.width=W;cv.height=H;cv.style.cssText=`left:${-M*S}px;top:${-M*S}px;width:${W*S}px;height:${H*S}px`;
  const wave=n=>{const a=R()*6,b=R()*6;return i=>Math.round((Math.sin(i/n+a)+Math.sin(i/(n*.37)+b)*.8+(R()-.5)*1.1)*.55)},o=[0,1,2,3].map(()=>wave(9)),q=[0,1,2,3].map(()=>wave(7));f.on=[];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const l=x-M,t=y-M,r=w-1-l,b=h-1-t,d=Math.min(l+o[0](y),t+o[1](x),r+o[2](y),b+o[3](x)),e=Math.min(l+q[0](y),t+q[1](x),r+q[2](y),b+q[3](x));if(d>=-4&&e<=0)f.on.push(y*W+x)}
  f.px=new Uint8Array(W*H);f.img=f.g.createImageData(W,H);f.on.forEach(i=>{f.px[i]=dot(0)});draw(f,0)};
 new ResizeObserver(f.size).observe(box);new IntersectionObserver(e=>{f.seen=e[e.length-1].isIntersecting}).observe(box);return f});
function dot(prev){return prev&&R()<.34?prev:R()<.44?132+R()*66:14+R()*40}
function draw(f,t){const {W,H,px,img}=f,d=img.data;let p=0;for(const i of f.on){if(t&&R()<.45)px[i]=dot(p);p=px[i]}
 if(t){if(f.slip&&t>f.slip.end)f.slip=null;if(!f.next)f.next=t+1500+R()*3000;if(!f.slip&&t>f.next){const h=3+R()*7|0;f.slip={y:R()*(H-h)|0,h,dx:(R()<.5?-1:1)*(3+R()*5|0),end:t+110+R()*170};f.next=t+2500+R()*5500}}
 d.fill(0);const s=f.slip;for(const i of f.on){let k=i;if(s){const y=i/W|0;if(y>=s.y&&y<s.y+s.h){const x=i%W+s.dx;if(x<0||x>=W)continue;k=y*W+x}}k*=4;d[k]=d[k+1]=d[k+2]=px[i];d[k+3]=255}
 f.g.putImageData(img,0,0)}
let last=0,raf=0;function tick(t){raf=requestAnimationFrame(tick);if(t-last<76)return;last=t;F.forEach(f=>{if(f.on&&f.seen)draw(f,t)})}
function go(){cancelAnimationFrame(raf);if(!document.hidden&&!still.matches)raf=requestAnimationFrame(tick)}
document.addEventListener('visibilitychange',go);still.addEventListener('change',go);F.forEach(f=>f.size());go();
})();
/* the clips run only while they can be seen; with reduced motion their first picture stands still */
(()=>{const V=[...document.querySelectorAll('.corner video')],still=matchMedia('(prefers-reduced-motion: reduce)'),seen=new Set();
const go=()=>V.forEach(v=>{v.muted=true;if(!still.matches&&!document.hidden&&seen.has(v)){const p=v.play();if(p)p.catch(()=>{})}else{v.pause();if(still.matches&&v.currentTime)v.load()}});
const io=new IntersectionObserver(e=>{e.forEach(x=>seen[x.isIntersecting?'add':'delete'](x.target));go()});V.forEach(v=>{v.removeAttribute('autoplay');io.observe(v)});
document.addEventListener('visibilitychange',go);still.addEventListener('change',go)})();
