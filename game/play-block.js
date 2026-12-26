// The block as a moving body: follows the player, leans and jiggles, gets cut, drops, and tips onto a new face.
// Everything it does to its outline is affine, so the outline used for cutting is exactly the outline on screen.
// Pure logic on a plain state object (no three.js), shared by the game and the simulation.
import {fresh,area,bounds,centroid,gyration2,cut,clearance,clean,shift,turn} from './play-poly.js';
const {min,max,abs,sin,cos,exp,hypot,atan2,ceil}=Math, clamp=(v,a,b)=>v<a?a:v>b?b:v;

export const HALF=2.55;                      // the board, minus a finger's width of rim
export const range=p=>{const b=bounds(p);return[-HALF-b[0],HALF-b[2]]};
const G=30, W=68, VMAX=26;                   // gravity, how tightly the block follows a finger or the mouse, top speed
const GO=150, STOP=60;                       // keys and sticks push the block itself: how fast it takes up speed and loses it again (1/s)
const JX=230, JD=7.5, QX=330, QD=10;         // jelly: sideways lean, squash

/** poly rests on y=0, centred on x=0; x,ox where it is; tx where the hand wants it; rot,om,pv tipping about (pv,0);
 *  tip -1/+1 falling left/right, -2/+2 bouncing; drop,vd height above the board; k,kv lean; q,qv squash;
 *  drive: speed asked for by a key or a stick, null when nobody is pushing
 *  led: {x,v}, when somebody on another computer moves it
 *  slid: how far cuts and tips have moved the block's middle, so a mouse can keep its grip */
export const newBlock=()=>({poly:fresh(),x:0,tx:0,vx:0,ox:0,rot:0,om:0,pv:0,tip:0,tips:0,hold:0,drop:0,vd:0,k:0,kv:0,q:0,qv:0,slid:0,drive:null,led:null});

/** the affine map from the resting outline to the world: X = a*x + c*y + e, Y = b*x + d*y + f */
export function matrix(S){const c=cos(S.rot),s=sin(S.rot),sx=1-.42*S.q,sy=1+S.q,k=S.k,p=S.pv;
  return[sx*c+k*s,sy*s,-sx*s+k*c,sy*c,sx*p*(1-c)-k*p*s+S.x+S.ox,-sy*p*s+S.drop]}
/** the outline exactly as it stands right now */
export function outline(S){const m=matrix(S);return S.poly.map(q=>[m[0]*q[0]+m[2]*q[1]+m[4],m[1]*q[0]+m[3]*q[1]+m[5],q[2]||0])}

/** Give the piece K (relative to the control point, not jellied) a face to stand on. Tips if it has none. */
function settle(S,K,om=0){
  const lift=bounds(K)[1];if(abs(lift)>1e-9){S.drop=max(0,S.drop+lift*(1+S.q));K=shift(K,0,-lift)}
  const n=K.length,c=centroid(K);let l=-1,r=-1;
  K.forEach((q,i)=>{if(q[1]<.012){if(l<0||q[0]<K[l][0])l=i;if(r<0||q[0]>K[r][0])r=i}});
  const base=K[r][0]-K[l][0],b=bounds(K),tol=.07+.06*c[1],need=min(.10,.34*(b[2]-b[0])); // wet tofu clings a little past its balance point
  let piv,a=0,dir=0;
  if(S.tips>4&&base>.002||base>=need&&c[0]>K[l][0]-tol&&c[0]<K[r][0]+tol){piv=K[l][1]<=K[r][1]?l:r;a=atan2(K[r][1]-K[l][1],base)}
  else{dir=c[0]>(K[l][0]+K[r][0])/2?1:-1;piv=dir>0?r:l;const o=K[(piv+(dir>0?1:n-1))%n],p=K[piv];a=dir>0?atan2(o[1]-p[1],o[0]-p[0]):-atan2(o[1]-p[1],p[0]-o[0])}
  const px=K[piv][0];let P=turn(shift(K,0,-K[piv][1]),px,-a);const e=bounds(P),m=(e[0]+e[2])/2;P=P.map(q=>[q[0]-m,q[1]<.004?0:q[1],q[2]]);P=clean(P)||P;
  const was=S.x+S.ox;S.poly=P;S.pv=px-m;S.rot=a;S.om=dir?(dir>0?min(om,-.7):max(om,.7)):0;S.tip=dir;if(dir)S.tips++;
  S.x+=m;S.tx+=m;S.slid+=m;const[lo,hi]=range(P),x=clamp(S.x,lo,hi);S.ox+=S.x-x;S.x=x;S.tx=clamp(S.tx,lo,hi);
  S.cm=centroid(P);S.g2=gyration2(P);return was}

/** how close a slash came: more than 0 is a miss by that much, less is how deep it went in */
export const gap=(S,h)=>clearance(outline(S),0,h.x,h.th);
/** a slash that only strokes the skin does not count as a cut */
export const GRAZE=.03;
/** below this area (square units; the whole block is 1.5) there is nothing left worth calling a block */
export const DEAD=.12;
/** Cut the block where it stands. Returns {frags (world outlines), lost, keep (world outline)} or null if nothing was touched. */
export function carve(S,lines,grid){
  const w=outline(S);lines=lines.filter(l=>clearance(w,0,l.x,l.th)<-GRAZE);const r=cut(w,0,lines,grid);if(!r.frags.length)return null;
  const sx=1-.42*S.q,sy=1+S.q,ox=S.x+S.ox,K=r.keep.map(q=>{const y=(q[1]-S.drop)/sy;return[(q[0]-ox-S.k*y)/sx,y,q[2]]});
  S.tips=0;settle(S,K,S.om);
  // the jelly scales about the control point, which just moved: take up the difference so nothing jumps on screen
  const b0=bounds(r.keep),b1=bounds(outline(S));S.ox+=(b0[0]+b0[2]-b1[0]-b1[2])/2;
  return{keep:r.keep,frags:r.frags,lost:r.frags.reduce((a,f)=>a+area(f),0)}}

/** the jelly springs: sideways lean and squash */
export function jiggle(S,dt){const n=max(1,ceil(dt/.004)),h=dt/n;for(let i=0;i<n;i++){S.kv+=(-JX*S.k-JD*S.kv)*h;S.k+=S.kv*h;S.qv+=(-QX*S.q-QD*S.qv)*h;S.q+=S.qv*h}
  S.k=clamp(S.k,-.075,.075);S.q=clamp(S.q,-.28,.2)}
/** dt is game time; move is the time the hand gets (more than dt in slow motion, so slow motion is never unfair) */
export function stepBlock(S,dt,move=dt,on){
  const[lo,hi]=range(S.poly);S.tx=clamp(S.tx,lo,hi);
  if(S.led){const v0=S.vx;S.vx=S.led.v;S.x=S.tx=clamp(S.led.x,lo,hi);S.kv-=clamp(S.vx-v0,-9,9)*.08} // online, on the chef's screen: it is where its own player has it
  else if(S.drive!=null){ // pushed: no target, no spring, the block answers in the very frame the key goes down
    const v0=S.vx,v=S.drive+(v0-S.drive)*exp(-(S.drive?GO:STOP)*move);S.vx=v;S.x=clamp(S.x+v*move,lo,hi);if(S.x<=lo&&v<0||S.x>=hi&&v>0)S.vx=0;S.tx=S.x;S.kv-=clamp(S.vx-v0,-9,9)*.08;if(!S.drive&&abs(S.vx)<.25){S.drive=null;S.vx=0}}
  else{const y=S.x-S.tx,t=(S.vx+W*y)*move,e=exp(-W*move),v0=S.vx;let v=(S.vx-W*t)*e;S.x=S.tx+(y+t)*e;v=clamp(v,-VMAX,VMAX);
    if(S.x<lo){S.x=lo;v=max(0,v)}if(S.x>hi){S.x=hi;v=min(0,v)}S.vx=v;const dv=clamp(v-v0,-9,9);S.kv-=dv*.08}
  S.ox*=exp(-9*dt);if(abs(S.ox)<1e-4)S.ox=0;
  jiggle(S,dt);
  if(S.drop>0||S.vd<0){S.vd-=G*dt;S.drop+=S.vd*dt;if(S.drop<=0){const v=-S.vd;S.drop=0;S.vd=0;if(v>1){S.qv-=min(4.5,v*.5);on?.land?.(v,0)}}}
  if(S.tip){
    if(S.hold>0){S.hold-=dt;S.om=0}
    else{const m=max(1,ceil(dt/.004)),g=dt/m,dx=S.cm[0]-S.pv,dy=S.cm[1],I=S.g2+dx*dx+dy*dy,d=S.tip>0?1:-1;
      for(let i=0;i<m&&S.tip;i++){const rx=dx*cos(S.rot)-dy*sin(S.rot);S.om-=G*rx/I*g;if(abs(S.tip)==1)S.om=d>0?min(S.om,-.7):max(S.om,.7);S.rot+=S.om*g;
        if(S.rot*d<=0){const v=abs(S.om)*hypot(dx,dy);S.rot=0;S.qv-=min(4,v*.7);S.kv-=d*min(1.2,v*.25);if(v>.6)on?.land?.(v,d);
          if(v>1.2&&dx*d>0){S.tip=2*d;S.om*=-.24}else{S.om=0;S.tip=0;settle(S,S.poly.map(q=>[...q]))}}}}}
  else if(S.rot){S.rot*=exp(-20*dt);if(abs(S.rot)<.002)S.rot=0}
  return S}
/** is the block still finding its feet? */
export const busy=S=>S.tip!==0||S.drop>.01;
