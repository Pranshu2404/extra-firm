// Attack director: phases, patterns and timing, plus a planner that proves every wave can be dodged. No rendering in here.
//
// Every slash is a "hit": {t: when it reaches the block, x, th} or {t, grid}. Because both the flight time and the
// block's outline are known, the block positions a hit would cut are one interval on the board, so "can a person get
// out of this, given what is already in the air?" is exact interval arithmetic rather than a guess.
import {bounds,area,AREA0} from './play-poly.js';
import {HALF,range,gap} from './play-block.js';
export {HALF,range};
const {min,max,abs,tan,cos}=Math, clamp=(v,a,b)=>v<a?a:v>b?b:v;

export const GOAL=300, SPEED=300/56, LAST=288;
const H=(react,speed,margin)=>({react,speed,margin});
/** Every chef fights to a table of their own. at: cm where a phase starts; T: flight time; gap: time between attacks; pause: breather first;
 *  pair: chance of two at once, dt apart; pick: throws the most demanding of this many fair ones; H: how much of a player it asks for (see HUMAN).
 *  What flies: a plain slash unless grid, row (every blade but one gap), slab (two edges w apart that take everything between them),
 *  blind (never seen) or mix (chances of each). fade: gone from sight after this part of the flight. burn: the cut stays hot this many seconds.
 *  hang: a red line waits where it will cut. burst: this many one after another, step apart. split: the kitchen comes apart. dark: the lamps go out.
 *  two: the second knife is out from here on. fumble: chance that nothing comes of a swing. fin: the last barrage, n blades with one way through */
export const WAVES={
  taro:[ // the table the game began with
    {at:0,  msg:'Hit the chef with your corner',     T:1.10,gap:1.30,pause:.2,H:H(.35,4.4,.12)},
    {at:50, msg:'The slashes get faster',            T:.72, gap:.76, pair:.40,pause:.3,pick:2,H:H(.34,5.0,.10)},
    {at:100,msg:'He draws a second knife',           T:.66, gap:.70, pair:.70,two:1,pause:1.2,pick:2,H:H(.33,5.4,.09)},
    {at:132,msg:'Don’t get diced',                   T:1.00,gap:1.08,grid:1,two:1,pause:.45,pick:2,H:H(.33,5.4,.10)},
    {at:155,msg:'Invisible slashes. Watch the knives.',T:.58,gap:.76,blind:1,pair:.40,two:1,pause:.95,pick:2,H:H(.33,5.4,.10)},
    {at:200,msg:'Faster still',                      T:.54, gap:.57, pair:.50,mix:{grid:.09,blind:.31,fly:.60},two:1,pause:.6,pick:3,H:H(.32,5.8,.08)},
    {at:245,msg:'He’s cutting up the whole kitchen', T:.72, gap:.46, hang:1,burst:[7,9],step:.13,split:1,two:1,pause:1.0,pick:3,H:H(.32,5.8,.08)}],
  pip:[
    {at:0,  msg:'Hit the chef with your corner',     T:1.38,gap:1.62,pause:.2,H:H(.42,3.4,.16)},
    {at:55, msg:'Pip is warming up',                 T:1.14,gap:1.30,pause:.3,fumble:.24,H:H(.40,3.7,.15)},
    {at:115,msg:'Two in a row now',                  T:1.08,gap:1.36,pair:.60,dt:.40,pause:.5,fumble:.16,H:H(.40,4.0,.14)},
    {at:175,msg:'She’s getting the hang of it',      T:.94, gap:1.06,pair:.30,dt:.36,pause:.4,fumble:.14,pick:2,H:H(.38,4.2,.13)},
    {at:238,msg:'She has shut her eyes and is just swinging',T:.98,gap:.95,burst:[4,5],step:.36,pause:.8,H:H(.38,4.3,.13)}],
  daichi:[
    {at:0,  msg:'Hit the chef with your corner',     T:1.10,gap:1.28,pause:.2,H:H(.35,4.4,.12)},
    {at:46, msg:'Now they come in pairs',            T:.76, gap:.86, pair:.70,pause:.4,pick:2,H:H(.34,4.9,.10)},
    {at:98, msg:'Don’t get diced',                   T:1.02,gap:1.14,grid:1,pause:.6,pick:2,H:H(.34,5.2,.10)},
    {at:138,msg:'Both knives, no waiting',           T:.66, gap:.70, pair:.85,pause:.5,pick:2,H:H(.33,5.4,.09)},
    {at:190,msg:'Blades and grids together',         T:.62, gap:.66, pair:.5,mix:{grid:.22,fly:.78},pause:.6,pick:2,H:H(.33,5.5,.09)},
    {at:243,msg:'He’s dicing the whole board',       T:.74, gap:.52, hang:1,burst:[6,8],step:.145,pause:.9,pick:3,H:H(.32,5.7,.08)}],
  ume:[
    {at:0,  msg:'Her slashes fade. Remember where they were.',T:1.06,gap:1.20,fade:.62,pause:.3,H:H(.35,4.6,.12)},
    {at:50, msg:'When her eyes open, she cuts',      T:.86, gap:.94, fade:.50,pair:.45,dt:.30,pause:.4,pick:2,H:H(.34,4.9,.11)},
    {at:104,msg:'They fade sooner now',              T:.76, gap:.84, fade:.38,pair:.55,dt:.27,pause:.5,pick:2,H:H(.33,5.3,.10)},
    {at:154,msg:'She blew out the lamps',            T:.76, gap:.86, fade:.46,pair:.50,dt:.27,dark:1,pause:1.3,pick:2,H:H(.33,5.3,.10)},
    {at:204,msg:'Invisible now. Watch her hands.',   T:.66, gap:.84, blind:1,pair:.45,dark:1,pause:.9,pick:2,H:H(.33,5.4,.10)},
    {at:250,msg:'One breath, six cuts',              T:.84, gap:.66, fade:.45,burst:[5,6],step:.21,dark:1,pause:.9,pick:2,H:H(.32,5.6,.09)}],
  bruno:[
    {at:0,  msg:'He takes the whole slab',           T:1.16,gap:1.26,slab:.30,pause:.3,H:H(.35,4.6,.12)},
    {at:48, msg:'One cleaver after the other',       T:.90, gap:.98, slab:.34,pair:.45,dt:.30,pause:.4,pick:2,H:H(.34,5.0,.10)},
    {at:102,msg:'Thicker slabs',                     T:.88, gap:.90, slab:.56,pair:.25,dt:.34,pause:.5,pick:2,H:H(.33,5.5,.10)},
    {at:150,msg:'Slabs and slices',                  T:.66, gap:.70, slab:.34,pair:.65,dt:.16,mix:{slab:.5,fly:.5},pause:.5,pick:2,H:H(.33,5.7,.09)},
    {at:200,msg:'Now with both arms',                T:.80, gap:.80, slab:.44,pair:.80,dt:.22,pause:.6,pick:3,H:H(.32,6.0,.09)},
    {at:248,msg:'He has lost his temper',            T:.80, gap:.55, slab:.30,hang:1,burst:[6,8],step:.17,pause:.9,pick:3,H:H(.32,6.1,.08)}],
  kiln:[
    {at:0,  msg:'Don’t touch the fire',              T:1.00,gap:1.14,burn:.85,pause:.3,H:H(.34,4.9,.11)},
    {at:46, msg:'The cuts burn longer',              T:.78, gap:.88, burn:1.15,pair:.45,dt:.22,pause:.4,pick:2,H:H(.33,5.4,.10)},
    {at:98, msg:'A burning grid',                    T:.96, gap:1.02,mix:{grid:.6,fly:.4},burn:.8,pause:.5,pick:2,H:H(.33,5.6,.10)},
    {at:140,msg:'Both hands in the fire',            T:.62, gap:.66, burn:.75,pair:.75,dt:.13,pause:.5,pick:2,H:H(.32,5.9,.09)},
    {at:186,msg:'The kitchen splits apart',          T:.70, gap:.46, hang:1,burst:[7,9],step:.13,split:1,pause:1.0,pick:3,H:H(.32,6.0,.08)},
    {at:240,msg:'Now all of it burns',               T:.72, gap:.50, hang:1,burst:[6,8],step:.15,burn:.45,pause:.7,pick:3,H:H(.32,6.2,.08)}],
  julien:[
    {at:0,  msg:'A whole row at once. Find the gap.',T:1.14,gap:1.22,row:1,pause:.3,H:H(.33,5.2,.10)},
    {at:44, msg:'He only points',                    T:.62, gap:.64, pair:.75,dt:.12,pause:.4,pick:2,H:H(.32,5.8,.09)},
    {at:92, msg:'Rows and blades',                   T:.80, gap:.80, pair:.6,dt:.12,mix:{row:.45,fly:.55},pause:.5,pick:2,H:H(.32,6.0,.09)},
    {at:138,msg:'He hides them now',                 T:.66, gap:.68, fade:.36,pair:.65,dt:.13,mix:{row:.25,fly:.75},pause:.5,pick:2,H:H(.32,6.1,.09)},
    {at:184,msg:'Everything he has seen the others do',T:.72,gap:.76,pair:.6,dt:.13,slab:.40,burn:.6,mix:{grid:.22,row:.22,slab:.26,fly:.30},pause:.6,pick:2,H:H(.32,6.3,.08)},
    {at:236,msg:'The ring opens',                    T:.68, gap:.42, hang:1,burst:[9,11],step:.115,split:1,pause:1.0,pick:3,H:H(.31,6.5,.08)}]};
/** the last turn of the screw, found with sim2.mjs: flight time, gap, speed asked for, stricter pick, air, slab width, chance of pairs */
for(const[id,[T,g,v,k,m,w,p]]of Object.entries({daichi:[1.08,1.07,1,0,1,1,1],bruno:[.80,.76,1.18,3,.72,1.35,1.4],kiln:[.79,.75,1.20,3,.66,1,1.4],julien:[.88,.86,1.12,2,.85,1,1.15]}))WAVES[id].forEach((q,i)=>{q.T*=T;q.gap*=g;if(q.step)q.step*=g;if(q.slab)q.slab*=w;if(q.pair)q.pair=min(1,q.pair*p);if(i)q.pick=(q.pick||1)+k;q.H=H(q.H.react/(v>1?1.03:1),q.H.speed*v,q.H.margin*m)});
const fin=(id,o)=>WAVES[id].fin=o;
fin('taro',{n:24,T:1.22,m:.14});fin('pip',{n:10,T:1.55,m:.20});fin('daichi',{n:24,T:1.22,m:.14});fin('ume',{n:16,T:1.42,m:.15,fade:.42});fin('bruno',{n:7,T:1.24,m:.13,slab:.42});fin('kiln',{n:26,T:1.12,m:.13});fin('julien',{n:26,T:1.10,m:.12,twice:.74});
/** the head chef's table is the one everything was first tuned on; tools and tests fall back to it */
export const PHASES=WAVES.daichi;
export const phaseAt=(d,W=PHASES)=>{let i=0;while(i<W.length-1&&d>=W[i+1].at)i++;return i};
export const GRID={g:2.3,n:6};
/** What the director assumes of a player at most, unless a phase says otherwise: they start to move this late (.27 s to react, the rest is the block catching up
 *  with the hand), move this fast (units/s), and want this much air. */
export const HUMAN={react:.35,speed:4.3,margin:.12};
const LAG=.11, TICK=.07;               // LAG: getting the block going again between two hits; closer ones need one spot that beats both

/* ---------- planner: interval arithmetic on the block's position ---------- */
/** the block positions (for outline p) that a hit would cut, widened by m */
export function unsafe(p,h,m=0){
  if(h.grid){const b=bounds(p),g=h.grid.g/2;return[h.grid.x-g-b[2]-m,h.grid.x+g-b[0]+m]}
  const t=tan(h.th),e=m/cos(h.th)+(h.w||0)/2;let lo=1e9,hi=-1e9;for(const q of p){const s=q[1]*t-q[0];if(s<lo)lo=s;if(s>hi)hi=s}return[h.x+lo-e,h.x+hi+e]}
const minus=(R,u,v)=>{const o=[];for(const[a,b]of R){if(v<=a||u>=b){o.push([a,b]);continue}if(u>a)o.push([a,u]);if(v<b)o.push([v,b])}return o};
const grow=(R,g,lo,hi)=>{const o=[];for(const[a,b]of R){const c=max(lo,a-g),d=min(hi,b+g),l=o[o.length-1];if(l&&c<=l[1])l[1]=max(l[1],d);else o.push([c,d])}return o};
const nearest=(R,x)=>{let b=null,k=1e9;for(const[u,v]of R){const y=clamp(x,u,v),d=abs(y-x);if(d<k){k=d;b=y}}return b};
/** A cut that stays hot is a wall until it cools: written as hits in quick succession, so the planner never sends anybody through it */
export const full=L=>{let o=L;for(const h of L)if(h.burn){if(o===L)o=[...L];for(let k=1;k*TICK<=h.burn;k++)o.push({t:h.t+k*TICK,x:h.x,th:h.th,tell:h.tell,tick:1})}return o};
/** Safe intervals to be in when the first of `hits` (sorted by t) lands, such that all the later ones can still be dodged at speed V */
export function plan(p,hits,V,m){const[lo,hi]=range(p);let R=[[lo,hi]];for(let i=hits.length-1;i>=0;i--){const[u,v]=unsafe(p,hits[i],m);R=minus(R,u,v);if(!R.length)return null;if(i){const dt=hits[i].t-hits[i-1].t;R=grow(R,hits[i].tick?V*dt*.8:V*max(0,dt-(hits[i-1].tick?.03:LAG)),lo,hi)}}return R}
/** can a block at x at time t get through all of them? */
export function possible(p,x,t,hits,V,m){hits=hits.filter(h=>h.t>=t);if(!hits.length)return true;const R=plan(p,hits,V,m);return!!R&&abs(nearest(R,x)-x)<=V*(hits[0].t-t)+1e-9}
const byTime=(a,b)=>a.t-b.t;
/** Would adding the hits `add` still be fair to a player at x, moving at vx, with `air` already coming?
 *  Walks through the moments at which each slash is noticed. Until then the player dodges only what they have seen, to
 *  either side that still works, so they may well be going the wrong way. Whichever way they went, from the last surprise
 *  on there must still be a way through. */
export function fair(p,x,vx,now,air,add,H=HUMAN){
  const all=full([...air,...add]).sort(byTime),[lo,hi]=range(p),V=H.speed,m=H.margin,news=[...all].sort((a,b)=>a.tell-b.tell);
  let Y=[clamp(x+vx*.035,lo,hi)],t=now;const seen=[];
  for(const h of news){const k=h.tell+H.react;
    if(k>t){const c=seen.filter(q=>q.t>t).sort(byTime);
      if(c.length){const R=plan(p,c,V,.04)||[],g=V*(k-t),o=[];
        for(const y of Y){let any=false;for(const[u,v]of R){const z=clamp(y,u,v);if(abs(z-y)<=V*(c[0].t-t)+.02){any=true;const w=y+clamp(z-y,-g,g);if(!o.some(q=>abs(q-w)<.06))o.push(w)}}if(!any)o.push(y)}
        Y=o}
      t=k}
    seen.push(h)}
  return Y.every(y=>possible(p,y,t,all,V,m))&&(add.length>1||possible(p,x,now+H.react,all,V,m))}

export function safeSpots(p,lines,grid,margin=.07){lines=full(lines);const[a,b]=range(p),o=[];const H=lines.map(l=>unsafe(p,l,margin));if(grid)H.push(unsafe(p,{grid},margin));for(let x=a;x<=b+1e-6;x+=.1)if(H.every(([u,v])=>x<=u||x>=v))o.push(x);return o}

/* ---------- aiming ---------- */
const rr=(r,a,b)=>a+(b-a)*r();
/** a slash through the block: at a random height, not far off its middle */
const through=(p,x,th,r,off=.38)=>{const b=bounds(p),y=rr(r,.15,.92)*b[3];return x+(b[0]+b[2])/2+rr(r,-off,off)*(b[2]-b[0])-y*tan(th)};
const elsewhere=(th,r)=>rr(r,-2.35,2.35)-.75*tan(th);
/** leans for n slashes: crossing, side by side, or free */
export function leans(n,r,blind,last=0){const one=()=>{let s=r()<.5?-1:1;if(last&&r()<.35)s=-last;return blind?(r()<.68?0:s*rr(r,.16,.34)):s*rr(r,.12,.78)},a=[one()];for(let i=1;i<n;i++){const k=r(),t=a[i-1];a.push(blind?(k<.6?t:one()):k<.45?-Math.sign(t||1)*rr(r,.15,.7):k<.8?clamp(t+rr(r,-.1,.1),-.78,.78):one())}return a}
/** Choose where the slashes land. L: [{th,dt}]; air: hits already flying; ph: {pick,H}. Of `pick` fair throws the one that
 *  asks for the longest move is taken. Returns hits, or null when nothing fair was found. */
export function aim(tofu,L,t0,T,now,air,r,want=.86,ph={}){const p=tofu.poly,x=tofu.x,vx=tofu.vx||0,H=ph.H||HUMAN;let spare=null,best=null,top=-1,k=0;
  for(let i=0;i<70;i++){const N=L.map((l,k)=>({t:t0+(l.dt||0)+T,x:k==0&&r()<.94||r()<.45?through(p,clamp(x+vx*rr(r,0,.16),-2.4,2.4),l.th,r):elsewhere(l.th,r),th:l.th,dt:l.dt||0,tell:t0+(l.dt||0),...l.o}));
    if(!fair(p,x,vx,now,air,[...N].sort(byTime),H))continue;
    const must=N.some(h=>{const[u,v]=unsafe(p,h,.02);return x>u&&x<v});if(!must&&r()<=want){spare??=N;continue}
    const R=plan(p,full([...air,...N]).sort(byTime),H.speed,H.margin),d=R?abs(nearest(R,x)-x):0;if(d>top){top=d;best=N}if(++k>=(ph.pick||1))break}
  if(best||spare)return best||spare;
  // nothing threatening is fair right now: throw one wide, on the side away from the block
  for(let i=0;i<24;i++){const s=x>0?-1:1,h={t:t0+T,x:s*rr(r,1.5,3),th:s*rr(r,.1,.6),dt:0,tell:t0,wide:1};if(fair(p,x,vx,now,air,[h],H))return[h]}
  return null}
export function aimGrid(tofu,t0,T,now,air,r,H=HUMAN){for(let i=0;i<40;i++){const grid={x:clamp(tofu.x+rr(r,-.75,.75),-1.5,1.5),...GRID},h={t:t0+T,grid,tell:t0};if(fair(tofu.poly,tofu.x,tofu.vx||0,now,air,[h],H))return h}return null}
/** Every blade in a row but one gap that just fits the block: parallel lines sp apart. Returns hits, or null. */
export function aimRow(tofu,t0,T,now,air,r,H=HUMAN,o={},sp=.70){const p=tofu.poly,[a,c]=range(p),x=tofu.x;let best=null,top=-1;
  for(let i=0;i<34;i++){const th=(r()<.5?-1:1)*rr(r,.0,.30),gx=clamp(x+(r()<.5?-1:1)*rr(r,.45,2.7),a,c),[lo,hi]=unsafe(p,{x:0,th},H.margin+.04),L=[];for(let k=0;k<9;k++){L.push(gx-hi-.01-k*sp,gx-lo+.01+k*sp)}
    const N=L.filter(q=>abs(q)<3.3).map(q=>({t:t0+T,x:q,th,dt:0,tell:t0,row:1,...o}));if(!fair(p,x,tofu.vx||0,now,air,N,H))continue;const d=abs(gx-x);N.gap=gx;if(d>top){top=d;best=N}if(top>.9&&i>5)break}
  return best}
/** the last barrage: many blades at once with a single way through. F: the chef's fin */
export function aimFinal(tofu,t,r,F={},from){const p=tofu.poly,[a,c]=range(p),n=F.n||24,m=F.m||.14,w=F.slab||0,out=h=>{const[u,v]=unsafe(p,h,m);return gx<=u||gx>=v},x=from??tofu.x;let gx=0,k=0;do{gx=rr(r,a,c)}while(k++<200&&(abs(gx-x)<(from==null?.7:.5)||abs(gx-x)>(from==null?2.5:2.0)));
  const H=[];k=0;while(H.length<n&&k++<2000){const h={t,x:rr(r,-3.5,3.5),th:rr(r,-.75,.75)*(w?.4:1),dt:0,w};if(out(h))H.push(h)}
  // no comfortable second gap: close the widest ones
  for(let i=0;i<40&&H.length<n+5;i++){let R=[[a,c]];for(const h of H){const[u,v]=unsafe(p,h,0);R=minus(R,u,v)}R=R.filter(([u,v])=>v-u>.12&&!(gx>=u-.01&&gx<=v+.01));if(!R.length)break;const[u,v]=R[0],th=rr(r,-.7,.7)*(w?.4:1),h={t,x:through(p,(u+v)/2,th,r,.2),th,dt:0,w};if(out(h))H.push(h)}
  H.gap=gx;return H}

/* ---------- the director ---------- */
/** Runs an attack timeline on S = {W, time, d, phase, next, ev, hits, burns, fin, ease, poly, x, vx}. `on` hears about everything that
 *  should be seen or heard; the simulation leaves it empty. ease > 1 stretches all timings (a little help after a loss). */
export class Director{
  constructor(S,rng=Math.random,on={}){this.S=S;this.r=rng;this.on=on;S.W??=PHASES;this.reset()}
  reset(){Object.assign(this.S,{time:0,d:0,phase:-1,next:.7,ev:[],hits:[],burns:[],fin:0,over:0});this.last=0;this.n=0;this.big=-9}
  at(t,f){this.S.ev.push({t,f})}
  say(k,...a){this.on[k]?.(...a)}
  /** everything still to come, and every cut that is still hot */
  air(){const n=this.S.time,o=this.S.hits.filter(h=>h.t>n&&!h.dead);for(const b of this.S.burns)for(let t=n+.02;t<b.t1;t+=TICK)o.push({t,x:b.x,th:b.th,tell:-9,tick:1});return o.sort(byTime)}
  add(h){this.S.hits.push(h);return h}
  /** dt of game time; moving=false holds the clock of the run (intro) but keeps what is in the air going */
  tick(dt,moving=true){const S=this.S,W=S.W;S.time+=dt;
    if(moving){S.d=min(GOAL,S.d+SPEED*dt);const ph=phaseAt(S.d,W);
      if(ph!=S.phase){S.phase=ph;S.next=max(S.next,S.time+W[ph].pause);this.n=0;this.big=-9;this.say('phase',ph,W[ph]);
        // the room only comes apart once the air is clear: the flash must never hide a slash
        if(W[ph].split){const t=max(S.time+.12,...S.hits.map(h=>h.t+.08));S.ev=[];this.at(t,()=>this.say('shatterUp'));this.at(t+.42,()=>this.say('shatter'));S.next=t+.92}}
      if(S.d<LAST){if(S.time>=S.next)this.launch()}
      else if(!S.fin&&!S.hits.length&&!S.ev.length){S.fin=1;this.launch(true)}
      if(S.d>=GOAL&&S.fin&&!S.hits.length&&!S.ev.length&&!S.over){S.over=1;this.say('done')}}
    this.pump()}
  /** whatever was planned for a moment that has come */
  due(){const S=this.S;for(;;){let k=-1;for(let i=0;i<S.ev.length;i++)if(S.ev[i].t<=S.time&&(k<0||S.ev[i].t<S.ev[k].t))k=i;if(k<0)break;S.ev.splice(k,1)[0].f()}}
  pump(){const S=this.S;this.due();
    // hits that land together are one cut
    for(;;){let t=1e9;for(const h of S.hits)if(h.t<t)t=h.t;if(t>S.time)break;const g=S.hits.filter(h=>h.t<=t+.001);S.hits=S.hits.filter(h=>h.t>t+.001);for(const h of g)if(h.burn&&!h.grid)S.burns.push({x:h.x,th:h.th,t0:h.t+.05,t1:h.t+h.burn,h});this.say('arrive',g)}
    // a hot cut slices whatever leans into it, once, and is out
    for(let i=S.burns.length-1;i>=0;i--){const b=S.burns[i];if(S.time>=b.t1){S.burns.splice(i,1);this.say('cold',b)}else if(S.time>b.t0&&gap(S,b)<-.075){S.burns.splice(i,1);this.say('burn',b)}}}
  launch(final){const S=this.S,r=this.r,W=S.W,ph=W[max(0,S.phase)],e=S.ease||1,F=W.fin,T=(final?F.T:ph.T*(S.phase==0&&this.n<2?1.12:1))*e,gap=ph.gap*e;this.n++;
    if(final){const go=(t0,from)=>{this.at(t0-.5,()=>this.say('finalUp'));this.at(t0-.05,()=>this.say('finalStrike'));this.at(t0,()=>{const H=aimFinal(S,t0+T,r,F,from);for(const h of H){Object.assign(h,{T,tell:t0,hang:1,final:1,fade:F.fade});this.add(h)}this.say('slashes',H,{type:'hang',final:1,T,gap:H.gap});if(F.twice&&from==null)go(t0+F.twice*e,H.gap)})};go(S.time+.55);S.next=1e9;return}
    if(ph.burst)return this.burst(ph,T,gap);
    let type=ph.grid?'grid':ph.row?'row':ph.blind?'blind':ph.slab?'slab':'fly';if(ph.mix){let k=r();for(const m in ph.mix)if((k-=ph.mix[m])<0){type=m;break}if((type=='grid'||type=='row')&&this.big>this.n-2)type='slab'in ph.mix?'slab':'fly'}
    const o={};if(ph.fade)o.fade=ph.fade;if(ph.burn)o.burn=ph.burn*e;if(type=='slab')o.w=ph.slab;
    if(type=='grid'){this.big=this.n;const G=max(T,.98*e),t0=S.time+.42;this.at(S.time+.02,()=>this.say('gridUp'));
      this.at(t0-.05,()=>{const h=aimGrid(S,t0,G,S.time,this.air(),r,ph.H);this.say('gridStrike');if(!h)return;Object.assign(h,{T:G,tell:t0});this.add(h);this.at(t0,()=>this.say('cage',h))});S.next=S.time+gap+(ph.mix?.16:0);return}
    if(type=='row'){this.big=this.n;const G=max(T,.92*e),t0=S.time+.46;this.at(S.time+.02,()=>this.say('rowUp'));
      this.at(t0-.05,()=>{const L=aimRow(S,t0,G,S.time,this.air(),r,ph.H,ph.fade?{fade:max(ph.fade,.5)}:{});this.say('rowStrike',L);if(!L)return;for(const h of L){h.T=G;this.add(h)}this.at(t0,()=>this.say('row',L))});S.next=S.time+gap+(ph.mix?.18:0);return}
    if(ph.fumble&&this.n>1&&this.last0!='fumble'&&r()<ph.fumble){this.last0='fumble';const th=(r()<.5?-1:1)*rr(r,.2,.6),t0=S.time+.40;this.at(S.time+.06,()=>this.say('windup',{th,x:S.x},0,.28));this.at(t0,()=>{const x=(S.x>0?-1:1)*rr(r,2.5,3.1);this.say('fumble',{x,th:-Math.sign(x)*abs(th),t:t0+T,T,tell:t0,wide:1},0)});S.next=S.time+gap*.9;return}this.last0='';
    const n=r()<(ph.pair?ph.pair+(1-ph.pair)*.55*(1-area(S.poly)/AREA0):0)?2:1,L=leans(n,r,type=='blind',this.last).map((th,i)=>({th:o.w?th*.5:th,dt:i?(type=='blind'?.26:ph.dt||.11):0,o}));this.last=Math.sign(L[L.length-1].th)||this.last;const two=(ph.dt||.11);
    if(type=='blind'){ // the body has to get there, so the place is fixed early; the body is the warning
      const t0=S.time+.46,H=aim(S,L,t0,T,S.time,this.air(),r,.86,ph);if(H)H.forEach((h,i)=>{const t=t0+h.dt;Object.assign(h,{T,tell:t-.16,blind:1});this.add(h);this.at(max(S.time,t-.42),()=>this.say('stepTo',h,i));this.at(max(S.time,t-.34),()=>this.say('windup',h,i,.24));this.at(t-.06,()=>this.say('strike',h,i));this.at(t,()=>this.say('slash',h,i))})}
    else{const t0=S.time+.34;L.forEach((l,i)=>this.at(max(S.time,t0+l.dt-(i?min(.26,two+.04):.32)),()=>this.say('windup',{...l,...o,x:S.x},i,i?min(.2,two):.26)));
      this.at(t0-.06,()=>{let H=null,l=L;while(!H&&l.length){H=aim(S,l,t0,T,S.time,this.air(),r,.86,ph);if(!H)l=l.slice(0,-1)}if(!H)return;
        H.forEach((h,i)=>{Object.assign(h,{T,tell:t0+h.dt});this.add(h);this.at(t0+h.dt-.05,()=>this.say('strike',h,i));this.at(t0+h.dt,()=>this.say('slash',h,i))})})}
    S.next=S.time+gap+(n-1)*(type=='blind'?.26:two)}
  /** strikes rain down one after another, each aimed at wherever the block is right now */
  burst(ph,T,gap){const S=this.S,r=this.r,e=S.ease||1,n=ph.burst[0]+(r()*(ph.burst[1]-ph.burst[0]+1)|0),slow=ph.step>.2;let t=S.time+.2,s=r()<.5?-1:1;const o={};if(ph.hang)o.hang=1;if(ph.fade)o.fade=ph.fade;if(ph.slab)o.w=ph.slab;if(ph.burn)o.burn=ph.burn*e;
    for(let i=0;i<n;i++){const k=i,at=t;if(r()<.42)s=-s;const th=s*rr(r,.14,.72)*(ph.slab?.5:1);
      this.at(at-(slow?min(.24,ph.step*.8):.13),()=>this.say('windup',{th,x:S.x},k,slow?.17:.1));
      this.at(at-.04,()=>{const H=aim(S,[{th,o}],at,T,S.time,this.air(),r,.6,ph)||aim(S,[{th:-th,o}],at,T,S.time,this.air(),r,.6,ph);if(!H)return;const h=Object.assign(H[0],{T,tell:at});this.add(h);this.say('strike',h,k);this.at(at,()=>this.say('slash',h,k))});
      t+=ph.step*e*rr(r,.72,1.3)}
    S.next=t-ph.step*e+gap}}
/** a deterministic random source, so a run can be replayed */
export const rngFrom=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
