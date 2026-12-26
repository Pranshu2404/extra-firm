// The other side of the board: a person throws, the tofu dodges by itself. Rules, weapons and the tofu's head. No rendering in here.
import {Director,GOAL,SPEED,GRID,plan,full,unsafe,aimRow} from './waves.js';
import {range} from './play-block.js';
import {area,bounds,centroid,gyration2} from './play-poly.js';
const {min,max,abs,tan,sqrt,log,cos,PI,sign,exp}=Math,clamp=(v,a,b)=>v<a?a:v>b?b:v,gauss=r=>sqrt(-2*log(1-r()*.9999))*cos(2*PI*r());

/** n cuts in hand, one back every re seconds, T seconds to get there. w: takes a slab; fade: out of sight on the way; burn: stays hot; sp: the big move */
export const ARMS={
  taro:  {n:3,re:.70,T:.52,sp:'twin'},
  pip:   {n:4,re:.58,T:.60,sp:'flurry'},
  daichi:{n:3,re:.68,T:.52,sp:'grid'},
  ume:   {n:2,re:1.28,T:.50,fade:.45,sp:'dark'},
  bruno: {n:2,re:.96,T:.57,w:.42,sp:'slab'},
  kiln:  {n:3,re:1.16,T:.62,burn:.75,sp:'pen'},
  julien:{n:3,re:.70,T:.50,sp:'row'}};
/** react: s before it moves, speed: units/s, aim: how badly it judges a cut, miss: cuts it does not notice at all, ahead: how many it thinks about at once,
 *  roam: how much it wanders when nothing is coming, dizzy: s it is out of it after a hit, tire: what every unit of running costs it, time: s to cross the board */
export const FOES=[
  {react:.42,rsd:.10,speed:4.1,aim:.26,miss:.11,ahead:1,roam:.75,dizzy:.65,tire:.16,time:52},
  {react:.35,rsd:.07,speed:5.0,aim:.19,miss:.07,ahead:2,roam:1.0,dizzy:.52,tire:.15,time:49},
  {react:.31,rsd:.055,speed:5.7,aim:.15,miss:.055,ahead:9,roam:1.25,dizzy:.42,tire:.135,time:46}];
/** below this the rest is only fit for the pan */
export const DONE=.15;
/** how long the first chef keeps his second knife out */
export const TWIN=7;
export const LEAN=.86;                  // the steepest cut there is: it is hard to dodge but only takes a corner

/** the head inside the tofu */
export class Dodger{
  constructor(k,r=Math.random){this.k=k;this.r=r;this.reset()}
  reset(){this.goal=0;this.off=0;this.keep=null;this.next=0;this.dz=-9;this.walk=0;this.fear=0;this.look=0;this.wind=1}
  hurt(t){this.dz=t+this.k.dizzy;this.keep=null}
  see(h){if(h.seen===undefined){const k=this.k,r=this.r,slow=(h.tell<this.dz?1.7:1)*(1.32-.32*this.wind);h.seen=h.tell+max(.12,(k.react+k.rsd*gauss(r))*slow)+(r()<k.miss||h.unseen?9:0);h.err=k.aim*gauss(r)*(h.fade?1.5:1)}return h.seen}
  step(S,dt){const k=this.k,r=this.r,n=S.time,p=S.poly,[lo,hi]=range(p),seen=S.hits.filter(h=>h.t>n&&this.see(h)<=n),known=full(seen).map(h=>h.tick?{...h,err:0,T:1}:h).sort((a,b)=>a.t-b.t);
    this.fear+=((seen.length?1:0)-this.fear)*(1-exp(-(seen.length?14:3)*dt));this.look+=((seen.length?clamp(seen[0].x-S.x,-1,1):0)-this.look)*(1-exp(-10*dt));
    // a hot cut is a wall
    const W=[-9,9];for(const b of S.burns){const[u,v]=unsafe(p,b,.05);if(S.x<(u+v)/2)W[1]=min(W[1],u);else W[0]=max(W[0],v)}
    const way=(H,m)=>{const R=plan(p,H,k.speed,m);if(!R)return R;const o=R.map(([u,v])=>[max(u,W[0]),min(v,W[1])]).filter(([u,v])=>v>=u);return o.length?o:R};let hurry=0;
    if(known.length){hurry=1;const t0=known[0].t,use=[];let g=0,lt=-9;for(const h of known){if(h.t-lt>.09&&!h.tick){g++;lt=h.t}if(g>k.ahead)break;use.push(h.grid?h:{...h,x:h.x+(h.err||0)*(h.fade?1.1:.25+.75*(h.t-n)/h.T)})}
      let best=null;const x=S.x,G=this.goal,near=R=>{let d=1e9,b=0;for(const[u,v]of R){const e=min((v-u)/2,.1),y=x<u+e?u+e:x>v-e?v-e:x;if(abs(y-x)<d){d=abs(y-x);b=y}}return[b,d]};
      if(this.keep===p)for(const m of[.07,0]){const R=best===null&&way(use,m);if(R)for(const[u,v]of R)if(G>u-.12&&G<v+.12){const e=min((v-u)/2,.1),y=clamp(G,u+e,v-e);if(abs(y-x)<=k.speed*(t0-n)+.1)best=y}}
      if(best===null)for(const m of[.07,0])for(let c=use.length;c>0&&best===null;c--){const R=way(use.slice(0,c),m);if(!R)continue;const[b,d]=near(R);if(d<=k.speed*(t0-n)+.05||c==1&&m==0)best=b}
      this.keep=p;if(best!==null&&abs(best-this.goal)>.02){this.goal=best;this.off=k.aim*.4*gauss(r)}this.next=n+.12+r()*.3}
    else{ // nothing coming: never stand still for long, and stay out of the corners
      if(this.goal<W[0]||this.goal>W[1])this.goal=clamp(this.goal,W[0],W[1]);if(n>this.next){this.next=n+(.45+r()*.95)/k.roam;this.goal=clamp(clamp(S.x+(r()<.5+S.x*.14?-1:1)*(.4+r()*1.5)*k.roam,-1.9,1.9),max(lo,W[0]),min(hi,W[1]));this.off=0;this.walk=(.35+r()*.40)}}
    // running makes it short of breath, and short of breath it is slow to notice and slow to move
    const v=k.speed*(.52+.48*this.wind)*(hurry?1:this.walk)*(n<this.dz?.42:1)*dt,want=clamp(this.goal+this.off,lo,hi),was=S.tx;S.drive=null;S.tx=clamp(S.tx+clamp(want-S.tx,-v,v),lo,hi);this.wind=clamp(this.wind-(hurry?abs(S.tx-was)*k.tire:0)+dt*.20,0,1)}
}
/** the clock of the duel. on: arrive(L), burn(b), cold(b) as for the Director; through(): it got past you */
export class Duel extends Director{
  begin(id,foe,duo=false){const S=this.S,A=this.A=duo?{...ARMS[id],T:ARMS[id].T*1.55+.10,re:ARMS[id].re*1.3}:ARMS[id];this.reset();this.duo=duo;this.foe=duo?{...FOES[2],time:56}:FOES[foe];this.bot=new Dodger(this.foe,this.r);this.n=A.n;this.max=A.n;this.fury=0;this.thrown=0;this.unseen=0;this.twin=0;this.back=0;S.phase=0;S.next=1e9;return this}
  get T(){return this.A.T}
  /** with a song playing, a flight lasts until the next place in the bar where something may land */
  fit(T){return this.snap?this.snap(this.S.time+T,this.S.time+T*.78)-this.S.time:T}
  tick(dt,moving=true){const S=this.S;S.time+=dt;if(moving){if(!this.duo)this.bot.step(S,dt);if(this.twin>0&&(this.twin-=dt)<=0){this.twin=0;this.say('twin',0)}this.n=min(this.max,this.n+dt/this.A.re);this.fury=min(1,this.fury+dt/(this.duo?24:30));
      // a good hit throws it back a little
      const b=min(this.back,60*dt);this.back-=b;S.d=clamp(S.d-b+GOAL/this.foe.time*dt,0,GOAL);if(S.d>=GOAL&&!S.over){S.over=1;S.hits=[];this.say('through')}}this.pump()}
  /** a cut through (x at the board) leaning th. returns the hit, or null when no cut is ready */
  cut(x,th,o={}){const S=this.S,A=this.A;if(!o.free){if(this.n<1)return null;this.n--}const T=this.fit(o.T||A.T),h={x,th:clamp(th,-LEAN,LEAN),t:S.time+T,T,tell:S.time,mine:1};if(A.w)h.w=A.w;if(A.burn)h.burn=A.burn;if(A.fade)h.fade=A.fade;if(this.unseen>0&&!o.free){this.unseen--;h.unseen=1;if(this.duo)h.fade=.18}Object.assign(h,o.h);this.thrown++;this.add(h);this.say('slash',h);
    // with both knives out every cut is answered by one from the other hand, crossing it at the height of the tofu's middle
    if(this.twin>0&&!o.free){const s=abs(h.th)>.12?-h.th:(x>S.x?1:-1)*.42,y=.8;this.at(S.time+.09,()=>{const q=this.cut(x+y*(tan(h.th)-tan(s)),s,{free:1,T:o.T,h:{twin:1}});this.say('other',q)})}return h}
  /** it was hit: dazed, knocked back, and the big move is a step closer */
  hit(lost){this.bot.hurt(this.S.time);this.fury=min(1,this.fury+.16+min(.20,lost*.45));this.back+=2.5+min(7,lost*14)}
  /** the big move, around x where the person is aiming (or the tofu itself) */
  special(x=this.S.x){if(this.fury<1)return false;this.fury=0;const S=this.S,r=this.r,k=this.A.sp,t=S.time,q=this.duo?1.5:1;
    if(k=='flurry')for(let i=0;i<8;i++)this.at(t+i*.075,()=>{const s=i%2?1:-1,x=S.x+(r()-.5)*1.7;this.cut(x,s*(.1+r()*.6),{free:1,T:.62*q});this.say('swing',i)});
    else if(k=='grid'){const h={t:t+.72*q,T:.72*q,tell:t,grid:{x:clamp(S.x+S.vx*.18,-1.5,1.5),...GRID},mine:1};this.thrown++;this.add(h);this.say('cage',h)}
    else if(k=='dark'){this.unseen=4;this.n=this.max;this.say('dark',5)}
    else if(k=='twin'){this.twin=TWIN;this.n=this.max;this.say('twin',1)}
    else if(k=='slab')this.cut(clamp(S.x+S.vx*.15,-2,2),0,{free:1,T:.70*q,h:{w:1.15}});
    else if(k=='pen'){const w=(bounds(S.poly)[2]-bounds(S.poly)[0])/2+.62;for(const s of[-1,1])this.cut(S.x+s*w,0,{free:1,T:.34*q,h:{burn:3.0,w:0}});this.n=this.max}
    else if(k=='row'){const p=S.poly,[a,c]=range(p);let g=S.x+(S.x>0?-1:1)*(1.5+r()*.9);g=clamp(g,a,c);const th=(r()-.5)*.5,[lo,hi]=unsafe(p,{x:0,th},.10),L=[],F=this.fit(.66*q);for(let i=0;i<9;i++)for(const q of[g-hi-.01-i*.66,g-lo+.01+i*.66])if(abs(q)<3.2)L.push({t:t+F,T:F,x:q,th,tell:t,row:1,mine:1});L.forEach(h=>this.add(h));this.thrown++;this.say('row',L)}
    return true}
}
/** The duel on the chef's side of an online match. Everything is decided on the tofu's side, where no slash comes as a surprise; here it is played back a moment
 *  later (net-reel.js). Only the chef's own cuts fly at once, and the word about when exactly they land catches up with them on the way.
 *  net: {say(message), lag: seconds until a cut made now is known over there, on the clock of this screen; o: the picture to show} */
export class Echo extends Duel{
  begin(id,foe,net){super.begin(id,foe,true);this.net=net;this.bot={look:0,fear:0,wind:1,hurt(){},step(){}};this.sent=0;this.bigs=0;this.news=[];return this}
  /** what the other side says about blades: at once for new ones, and in its own time for what has become of them */
  tell(m){const S=this.S;
    if(m.k=='h'){const L=[];for(const q of m.l){const mine=q.o&&S.hits.find(h=>h.own==q.o);if(mine){mine.id=q.i;mine.to=q.t;if(q.f)mine.fade=q.f;continue}
        const h={id:q.i,x:q.x,th:q.h||0,t:q.t,T:max(.08,q.t-S.time),tell:S.time,mine:1};if(q.w)h.w=q.w;if(q.b)h.burn=q.b;if(q.f)h.fade=q.f;if(q.g)h.grid=q.g;if(q.r)h.row=1;this.add(h);L.push(h)}
      if(!L.length)return;if(m.y=='row')this.say('row',L);else for(const h of L){this.say(m.y=='cage'?'cage':'slash',h);if(m.y=='other')this.say('other',h)}}
    else if(m.k=='no'){const i=S.hits.findIndex(h=>h.own==m.i);if(i>=0){S.hits[i].dead=1;S.hits.splice(i,1)}}
    else this.news.push(m)}
  tick(dt){const S=this.S,o=this.net.o,b=this.bot;S.time+=dt;
    if(o){S.d=min(GOAL,o.d);this.n=min(this.max,max(0,o.n-(this.sent-o.a)+this.net.lag/this.A.re));this.fury=this.bigs>o.b?0:min(1,o.f);b.wind=clamp(b.wind-abs(o.v||0)*dt*.09+dt*.30,0,1)}
    if(this.twin>0&&(this.twin-=dt)<=0){this.twin=0;this.say('twin',0)}
    while(this.news.length&&this.news[0].t<=S.time+1e-3)this.happen(this.news.shift());
    this.due();
    for(const h of S.hits)if(h.to!=null&&h.t!==h.to){const e=h.to-h.t;h.t+=abs(e)<.003?e:e*min(1,dt*10)}
    for(let i=S.burns.length-1;i>=0;i--)if(S.time>=S.burns[i].t1)this.say('cold',S.burns.splice(i,1)[0]);
    const near=S.hits.filter(h=>h.t-S.time<.75&&h.t>S.time);b.fear+=((near.length?1:0)-b.fear)*(1-exp(-(near.length?14:3)*dt));b.look+=((near.length?clamp(near[0].x-S.x,-1,1):0)-b.look)*(1-exp(-10*dt))}
  /** a blade has landed over there, or a hot cut has bitten: the block takes the very stance it had, and then the same happens here */
  happen(m){const S=this.S;if(m.s)stand(S,m.s);
    if(m.k=='l'){const L=m.i.map(i=>S.hits.find(h=>h.id==i)).filter(Boolean);S.hits=S.hits.filter(h=>!L.includes(h));for(const h of L)h.t=h.to=m.t;for(const h of L)if(h.burn&&!h.grid)S.burns.push({x:h.x,th:h.th,t0:h.t+.05,t1:h.t+h.burn,h});if(L.length)this.say('arrive',L)}
    else if(m.k=='b'){const i=S.burns.findIndex(b=>b.h?.id==m.i);if(i>=0)this.say('burn',S.burns.splice(i,1)[0])}
    else if(m.k=='e')this.net.end(m)}
  cut(x,th){if(this.n<1)return null;const S=this.S,A=this.A,lag=this.net.lag,give=share(lag),at=S.time+lag,T=max(.35,A.T-give),t=this.snap?this.snap(at+T,at+T*.78):at+T,h={x,th:clamp(th,-LEAN,LEAN),t,T:t-S.time,tell:S.time,mine:1,own:++this.sent};this.n--;
    if(A.w)h.w=A.w;if(A.burn)h.burn=A.burn;if(A.fade)h.fade=A.fade;if(this.unseen>0){this.unseen--;h.fade=.18}this.thrown++;this.add(h);this.say('slash',h);this.net.say({k:'c',i:h.own,x:r3(x),h:r3(h.th),q:r3(give)});return h}
  hit(){}
  special(){if(this.fury<1)return false;const k=this.A.sp,t=this.S.time;this.fury=0;this.bigs++;this.net.say({k:'s',n:this.bigs});
    if(k=='flurry')for(let i=0;i<8;i++)this.at(t+i*.075,()=>this.say('swing',i));else if(k=='dark'){this.unseen=4;this.say('dark',5)}else if(k=='twin'){this.twin=TWIN;this.say('twin',1)}return true}
}
const r3=v=>Math.round(v*1e3)/1e3;
/** the way there and back is shared: the chef's blades take a little longer on his own screen, and the tofu gets a little less warning. The slower the line the
 *  more, but never more than MOST: that leaves it more time than it has against a chef on the same computer */
export const MOST=.26, share=lag=>min(MOST,max(0,lag)*.6);
/** how the block stands, in few words, and back again */
const HOW=['x','ox','rot','om','pv','drop','vd','k','kv','q','qv','hold'];
export const stance=S=>({p:S.poly.map(a=>[Math.round(a[0]*1e4)/1e4,Math.round(a[1]*1e4)/1e4,a[2]||0]),a:HOW.map(k=>Math.round(S[k]*1e4)/1e4),t:S.tip,n:S.tips});
export const stand=(S,s)=>{HOW.forEach((k,i)=>S[k]=s.a[i]);S.poly=s.p;S.tip=s.t;S.tips=s.n;S.cm=centroid(s.p);S.g2=gyration2(s.p);S.tx=S.x};
/** a blade in few words */
export const brief=h=>({i:h.id,x:r3(h.x??0),h:r3(h.th||0),t:r3(h.t),w:h.w,b:h.burn,f:h.fade,r:h.row,g:h.grid,o:h.own});
