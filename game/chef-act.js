// Acting for the chef. Every move is a set of keys on short tracks (hips, spine, arms); a track starts from its current
// value and speed, so any move can cut into any other without a pop. On top of that: a head that stays on the tofu
// whatever the body does, a real shuffle step, breathing and blinking, faces, and springs for hat, cloth and cords.
import * as THREE from 'three';
import {POSES} from './cast-pose.js';
import {TIME,HEAT} from './cast-mat.js';
const V=(x,y,z)=>new THREE.Vector3(x,y,z), {min,max,abs,sin,cos,exp,PI,hypot,sqrt,floor}=Math, clamp=(v,a,b)=>min(b,max(a,v)), ss=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)}, lerp=(a,b,t)=>a+(b-a)*t;
let sd=77;const rnd=()=>{sd=(sd*16807)%2147483647;return sd/2147483647};

/** cubic Hermite track through n numbers. key: {t, v:[...], f} with f = flow through the key, 0 stops there, 1 passes smoothly */
export class Track{
  constructor(v){this.n=v.length;this.v=[...v];this.d=v.map(()=>0);this.k=null;this.t=0}
  play(keys,vmax=60){const n=this.n,K=[{t:0,v:[...this.v],m:this.d.map(x=>clamp(x,-vmax,vmax))},...keys];
    for(let i=1;i<K.length;i++){const a=K[i-1],b=K[i],c=K[i+1],f=b.f??.9;b.m=b.v.map((_,j)=>c?f*(c.v[j]-a.v[j])/(c.t-a.t):0)}this.k=K;this.t=0;this.i=0}
  step(dt){const K=this.k;if(!K){for(let j=0;j<this.n;j++)this.d[j]=0;return}this.t+=dt;while(this.i<K.length-2&&this.t>K[this.i+1].t)this.i++;const a=K[this.i],b=K[this.i+1],h=b.t-a.t,u=clamp((this.t-a.t)/h,0,1),u2=u*u,u3=u2*u;
    const A=2*u3-3*u2+1,B=(u3-2*u2+u)*h,C=-2*u3+3*u2,D=(u3-u2)*h,A1=(6*u2-6*u)/h,B1=3*u2-4*u+1,D1=3*u2-2*u;
    for(let j=0;j<this.n;j++){this.v[j]=A*a.v[j]+B*a.m[j]+C*b.v[j]+D*b.m[j];this.d[j]=A1*a.v[j]+B1*a.m[j]-A1*b.v[j]+D1*b.m[j]}
    if(this.i==K.length-2&&this.t>=b.t){this.k=null}}
}
/** rotation track: slerp between keys, each with its own ease */
const EZ={io:u=>u*u*(3-2*u),in:u=>u*u,in3:u=>u*u*u,out:u=>1-(1-u)*(1-u),out3:u=>1-(1-u)**3,lin:u=>u};
export class Turn{
  constructor(q){this.q=q.clone();this.k=null;this.t=0}
  play(keys){this.k=[{t:0,q:this.q.clone()},...keys];this.t=0;this.i=0}
  step(dt){const K=this.k;if(!K)return;this.t+=dt;while(this.i<K.length-2&&this.t>K[this.i+1].t)this.i++;const a=K[this.i],b=K[this.i+1],u=clamp((this.t-a.t)/(b.t-a.t),0,1);this.q.slerpQuaternions(a.q,b.q,EZ[b.e||'io'](u));if(this.i==K.length-2&&u>=1)this.k=null}
}
const m4=new THREE.Matrix4(),bx=V(0,0,0),by_=V(0,0,0),bz=V(0,0,0);
export const basis=(k,f)=>{bx.set(...k).normalize();bz.crossVectors(bx,by_.set(...f)).normalize();by_.crossVectors(bz,bx);return new THREE.Quaternion().setFromRotationMatrix(m4.makeBasis(bx,by_,bz))};
/* Poses are written for the right hand and mirrored for the left. p = middle of the grip measured from the belt line,
   k = where the blade points, f = where the knuckles point, e = where the elbow points, c = how much it rides with the chest,
   t = lean of the blade in the fist, g = fingers (0 closed, 1 relaxed, 2 splayed), s = extra shrug */
const P=(p,k,f,o={})=>({p,k,f,e:[-.75,-.45,-.55],c:.35,t:.30,g:0,s:0,...o});

/** The body these moves were written on: right shoulder, belt line, arm length. A pose keeps its place relative to the shoulder,
 *  measured in arm lengths, when somebody bigger or smaller plays it. */
const REF={x:-2.0731,y:7.2242-2.73951,z:.1544,L:5.78644};
/** belt half width, belt front, chest half width, chest front of each of the cast, measured on their clothes */
const BODY={taro:[2.0625,1.8891,2.1786,1.521],pip:[1.53,1.42,1.55,1.63],daichi:[1.69,1.92,1.83,1.36],ume:[1.6,1.69,1.54,1.56],bruno:[1.98,2.28,2.15,2.1],kiln:[1.78,1.57,2.23,1.8],julien:[1.83,1.93,2.06,1.65]};
/** two: fights with both hands. late: draws the second knife on the way. st: 'chop' the full swing, 'draw' one long cut from the hip, 'cast' never touches a knife */
export const STYLE={taro:{two:0,late:1,st:'chop'},pip:{two:0,st:'chop'},daichi:{two:1,st:'chop'},ume:{two:0,st:'draw'},bruno:{two:1,st:'chop'},kiln:{two:1,st:'chop'},julien:{two:0,st:'cast'}};
const CALM={angry:0,grit:0,open:0,shock:0,blink:0,ko:0,oh:0,smirk:0,wince:0};
/** her other answer: a low cut the other way, for slashes that lean left */
const LOW={...POSES.ume.H,to:[.18,-.20,0,-.06,.18,.02],R:{p:[.40,-.42,.62],k:[-.62,-.12,.78],f:[-.30,-.86,.41],e:[.95,-.7,-.3]}};

export class Act{
  constructor(chef){
    this.c=chef;this.w=chef.H.waist;this.t=0;this.by=chef.group.position.y;
    const id=chef.id,Q_=this.Q=POSES[id],y=STYLE[id],b=BODY[id],rz=chef.by.root.x.z+.52,cz=chef.by.spine01.x.z+.42;this.st=y.st;this.k=(chef.arm.R.a+chef.arm.R.b)/REF.L;this.S0=chef.arm.R.S;
    this.bod=[b[0]*1.12+.14,b[1]-rz,b[2]*1.12+.16,b[3]-cz,.46*clamp(chef.arm.R.hs,.8,1.2)];this.bare={R:!!Q_.I.R.h,L:!!Q_.I.L.h};this.duo=!!y.two;this.late=!!y.late;this.bb=1;this.gone=new Array(20).fill(0);this.ring=0;this.spin=0;this.hot=1;this.nx=0;
    // how far the chest and hips stand off the plain upright stance when nothing is going on
    this.B0=Q_.I.to;this.H0=Q_.I.hi;this.m0={...CALM,...Q_.I.m};this.m1={...this.m0};for(const m in Q_.W.m)if(m!='blink'&&m!='shock'&&m!='oh')this.m1[m]=lerp(this.m0[m]||0,Q_.W.m[m],.6);Object.assign(this.m1,Q_.A);
    const own=s=>this.from(s,Q_.I[s],Q_.I['f'+s]),I_=own('R');
    this.REST={idle:I_,left:own('L'),
      loom:P([-4.25,.95,2.55],[.02,.42,.91],[-.10,-.62,.78],{e:[-1,-.35,-.30],t:.10,c:.8}),
      guard:P([-2.9,1.5,3.0],[.10,.86,.50],[.10,-.35,.93],{e:[-.8,-.6,-.3],t:.1,c:.7})};
    this.two=this.duo;this.dead=0;this.lean=0;this.x=0;this.xt=0;this.z=0;this.zt=0;this.ag=0;this.agT=0;
    this.h={};for(const s of['L','R']){const r=this.enc(s,this.rest(s));this.h[s]={s,g:s=='L'?1:-1,pos:new Track(r.v),rot:new Turn(r.q),low:0,busy:0,P:V(0,0,0),T:V(0,0,0),k:V(0,0,0),f:V(0,0,0),e:V(0,0,0),q:new THREE.Quaternion(),roll:0}}
    this.hip=new Track([0,0,0,0,0,0]);this.spn=new Track([.04,0,0]);this.hd=new Track([0,0,0,0,0]);  // hd: pitch, yaw, roll offsets, lock on the tofu, hat hop
    this.hd.v[3]=1;this.tl=[];this.step=null;this.sx=0;this.sy=0;this.sr=0;this.sl=0;
    this.face={};this.ft={...this.m0};this.fr={blink:46,grit:26,wince:60,shock:30,oh:24,ko:9};for(const m in this.ft)this.face[m]=this.ft[m];this.nb=2;this.hold=0;
    this.hq=new THREE.Quaternion();this.hx=0;this.hy=0;this.gx=0;this.gy=0;this.sp={};this.look=V(0,.8,-10);this.wave=0;this.wph=0;this.nr=5;this.landed=0;
    this.arms();
  }
  arms(){const c=this.c;for(const s of['L','R'])c.arm[s].knife.visible=!this.bare[s]&&(s=='R'||this.duo)}
  /* ---------- plumbing ---------- */
  /** a stance from cast-pose.js, in the terms used here: points in arm lengths from the shoulder become points of the reference body */
  from(s,q,g){const m=s=='L'?-1:1;return P([REF.x-q.p[0]*REF.L,REF.y+q.p[1]*REF.L,REF.z+q.p[2]*REF.L],[q.k[0]*m,q.k[1],q.k[2]],[q.f[0]*m,q.f[1],q.f[2]],{e:[-q.e[0],q.e[1],q.e[2]],c:q.c??.5,t:q.t??.3,g:g=='pt'?1:g||0})}
  /** this body's place for a point of the reference body, right hand; and back again */
  put(p){const k=this.k,S=this.S0;return[S.x+(p[0]-REF.x)*k,S.y+(p[1]-REF.y)*k,S.z+(p[2]-REF.z)*k]}
  dec(s,v){const k=this.k,S=this.S0;return[((s=='L'?-v[0]:v[0])-S.x)/k+REF.x,(v[1]-S.y)/k+REF.y,(v[2]-S.z)/k+REF.z]}
  enc(s,o){const mx=a=>[s=='L'?-a[0]:a[0],a[1],a[2]];return{v:[...mx(this.put(o.p)),...mx(o.e),o.c,o.g,o.t,o.s],q:basis(mx(o.k),mx(o.f))}}
  /** play a move on one hand: [[time, pose, flow, turn time, turn ease], ...] */
  move(s,keys,low=0){const h=this.h[s],K=[],R=[];for(const[t,o,f,rt,re]of keys){const e=this.enc(s,o);K.push({t,v:e.v,f});R.push({t:rt||t,q:e.q,e:re})}h.pos.play(K);h.rot.play(R);h.low=low;h.busy=K[K.length-1].t}
  hips(keys){this.hip.play(keys.map(([t,v,f])=>({t,v,f})))} spine(keys){this.spn.play(keys.map(([t,v,f])=>({t,v:[v[0]+this.bend(),v[1],v[2]],f})))}
  headk(keys){this.hd.play(keys.map(([t,v,f])=>({t,v,f})))}
  at(t,f,id){this.tl.push({t:this.t+t,f,id})} drop(id){this.tl=this.tl.filter(e=>e.id!==id);if(this.h[id])this.h[id].strk=0}
  bend(){return .045+this.lean*1.0}
  mood(o){Object.assign(this.ft,o)}
  calm(){const a=this.ag,o={};for(const m in this.m0)o[m]=lerp(this.m0[m],this.m1[m],a);this.mood(o);this.hotT=1}
  /** the face of one of the cast's own moves */
  wear(q){this.mood({...CALM,...q.m});this.hotT=q.heat||1}
  /** where the left hand is at home: beside him, or up with the second knife once that is out */
  get left(){return this.late&&this.two?this.REST.idle:this.REST.left}
  rest(s){const r=s=='L'?this.left:this.REST.idle;return this.bare[s]||!this.two&&s=='L'||this.st!='chop'?r:this.mix(r,this.REST.loom,this.agT)}
  /** a whole-body stance from cast-pose.js, played over t seconds */
  pose(q,t,o={}){for(const s of['R','L'])this.move(s,[[t,this.from(s,q[s],q['f'+s]),o.f??0,o.r||t,o.e||'io']],o.low);const d=(a,b)=>a.map((x,i)=>x-b[i]);this.hips([[t,d(q.hi,this.H0),o.f??0]]);const w=d(q.to,this.B0);this.spn.play([{t,v:[w[0]+this.bend(),w[1],w[2]],f:o.f??0}]);this.headk([[t,[w[3],0,w[5],1,0],0]]);this.wear(q)}
  mix(a,b,u){if(u<=0)return a;if(u>=1)return b;const l=(p,q)=>p.map((x,i)=>lerp(x,q[i],u));return{p:l(a.p,b.p),k:l(a.k,b.k),f:l(a.f,b.f),e:l(a.e,b.e),c:lerp(a.c,b.c,u),t:lerp(a.t,b.t,u),g:lerp(a.g,b.g,u),s:lerp(a.s,b.s,u)}}
  hand(th){return!this.two?'R':th>0?'L':'R'}
  other(s){return s=='L'?'R':'L'}

  reset(){
    this.tl=[];this.two=this.duo;if(this.late)this.bare.L=true;this.dead=0;this.lean=0;this.xt=0;this.gone.fill(0);this.fall=0;this.zt=0;this.agT=0;this.step=null;this.landed=0;const c=this.c;this.arms();c.lump.visible=false;c.eyeMat.emissiveIntensity=0;this.calm();
    for(const s of['L','R'])this.move(s,[[.5,this.rest(s)]]);this.hips([[.5,[0,0,0,0,0,0]]]);this.spine([[.5,[0,0,0]]]);this.headk([[.4,[0,0,0,1,0]]]);
  }
  /* ---------- a cut: gather, swing, land, settle ---------- */
  /** where the knife waits before a cut that leans by th */
  up(s,th){const l=clamp(abs(th)/.78,0,1),own=(s=='L'?1:-1)*th>0?1:-1,o=l*own; // leaning to his own side lifts out wide, across the body lifts closer to the head
    return P([-(3.25+.95*o),7.15-.75*max(0,o)-.15*l,1.15],[-.10-.42*o,1,-.24],[.05,.30,.95],{e:[-1,-.45-.2*o,.10],c:.62+.33*this.agT,t:.16,s:.05})}
  windup(s,th,x,d=.3){
    const g=s=='L'?1:-1,h=this.h[s],a=this.ag;this.drop(s);h.th=th;h.X=x;this.wear(this.Q.W);this.hold=d+.5;
    if(this.st!='chop'){this.drop('R');this.pose(this.Q.W,max(.05,d*.9),{e:'out',r:max(.05,d*.8)});this.ringT=.35;this.spinT=3;return}
    if(d<.2&&h.low){ // no time to lift again: coil low for a return cut
      h.back=1;const X=-(h.lx||0)*g;this.move(s,[[d,P([X*.9+.25,.55,2.75],[.55,-.05,.83],[.35,-.80,.48],{e:[-1,-.55,.05],c:.15,t:.4}),0]],1);this.spine([[d,[.16,-g*.30,-g*.05],0]]);return}
    h.back=0;const u=this.up(s,th),dip=P([u.p[0]*.35-2.75,this.rest(s).p[1]-.25,this.rest(s).p[2]+.25],[.25,.75,.62],[-.1,-.8,.6],{e:[-1,-.3,-.2],t:-.1,c:.4+.5*this.agT});
    const over={...u,p:[u.p[0]-.10,u.p[1]+.22,u.p[2]-.30]},hold={...u,p:[u.p[0]-.06,u.p[1]+.10,u.p[2]-.34],k:[u.k[0]-.02,u.k[1],u.k[2]-.10]};
    this.move(s,d>.24?[[d*.20,dip,.55,d*.26],[d*.86,over,.25,d*.98,'out'],[d+.10,u,.4],[d+.8,hold,0]]:[[d*.88,over,.2,d,'out'],[d+.12,u,0]]);
    // weight goes over the leg on the cutting side, the chest winds back, the collarbone rides up
    this.hips([[d*.25,[g*.03,-.10,.03,.02,-g*.02,-g*.01],.6],[d*.9,[g*.20,.02,-.16,-.03,g*.17,-g*.045],.2],[d+.8,[g*.23,-.02,-.20,-.03,g*.20,-g*.05],0]]);
    this.spine([[d*.30,[.03,-g*.05,0],.5],[d*1.0,[-.09,g*.30,-g*.085],.2],[d+.8,[-.11,g*.34,-g*.10],0]]);
    }
  strike(s,th,x){
    const g=s=='L'?1:-1,h=this.h[s],o=this.other(s),busy=this.h[o].busy>.05&&this.h[o].strk;this.drop(s);h.strk=1;this.at(.24,()=>{h.strk=0},s);
    // land in line with the cut, in his own space; keep to his own half when the other hand is cutting too
    this.wear(this.Q.H);
    if(this.st!='chop'){const q=this.st=='draw'&&th<0?LOW:this.Q.H;this.pose(q,.085,{e:'in',low:1,f:0,r:.075});this.ringT=1;this.spinT=7;this.hold=.4;this.at(this.st=='draw'?.34:.42,()=>{this.h.R.strk=0;this.ringT=0;this.spinT=.16;this.calm();for(const s of['R','L'])this.move(s,[[.5,this.rest(s),0]]);this.hips([[.5,[0,0,0,0,0,0]]]);this.spine([[.5,[0,0,0]]]);this.headk([[.5,[0,0,0,1,0]]])},'R');return}
    let X=((x-this.xt)*-g-this.S0.x)/this.k+REF.x;X=busy?clamp(X,-2.6,-1.05):clamp(X,-2.5,.75);const sl=sin(th)*-g;h.lx=X*-g;const st=.98;
    if(h.back){ // return cut: up and out along the same line
      h.back=0;const u=this.up(s,th);this.move(s,[[.075,P([X*.6-.9,3.6,4.0],[.30,.45,.84],[-.55,.15,.82],{e:[-1,-.5,.10],c:.2,t:.3}),1.15,.06,'out'],[.17,{...u,p:[u.p[0]-.45,u.p[1]+.1,u.p[2]+.2],k:[-.62,.72,-.10],t:.34},.35,.15],[.30,{...u,p:[u.p[0]-.55,u.p[1]-.35,u.p[2]]},.3]]);
      this.hips([[.12,[g*.16,.06,.10,0,g*.10,-g*.03],.4],[.5,[g*.05,-.02,0,0,0,0]]]);this.spine([[.14,[-.03,g*.30,-g*.06],.4],[.5,[0,g*.05,0]]]);this.after(s,.34,.46);return}
    const mid=P([lerp(-2.9,X,.52)-sl*.55,4.15,4.15],[-.12-.30*sl,.30,.95],[.25*sl,-.62,.76],{e:[-1,-.35,.10],c:.22,t:.34}),
      low=P([X,.62,3.75],[.16*sl+.04,-.10,1],[.30*sl,-.86,.48],{e:[-1,-.62,.10],c:.10,t:.62}),
      thru=P([X+.42+.35*sl,.46,3.60],[.30+.2*sl,-.06,.95],[.36*sl+.1,-.86,.46],{e:[-1,-.62,.05],c:.10,t:.62});
    this.move(s,[[.070,mid,1.25,.055,'in'],[.128*st,low,.42,.135,'in'],[.215,thru,.25,.22,'out'],[.30,{...thru,p:[thru.p[0]-.05,.54,3.5]},.2]],1);
    // hips drive first, chest follows, both overshoot and settle
    this.hips([[.075,[-g*.10,-.20,.34,.05,-g*.13,g*.03],.5],[.17,[-g*.16,-.27,.30,.06,-g*.17,g*.04],.2],[.34,[-g*.08,-.12,.12,.02,-g*.07,g*.02],.6],[.72,[0,0,0,0,0,0]]]);
    this.spine([[.045,[-.05,g*.26,-g*.06],.6],[.135,[.25,-g*.30,g*.07],.5],[.215,[.29,-g*.36,g*.09],.1],[.42,[.10,-g*.12,g*.02],.7],[.62,[-.015,g*.03,0],.4],[.85,[0,0,0]]]);
    this.headk([[.13,[.07,0,g*.05,1,0],.3],[.40,[0,0,0,1,0]]]);this.after(s,.30,.50);this.hold=.3}
  /** back to rest once a move has landed */
  after(s,t,d){this.at(t,()=>{const h=this.h[s],r=this.rest(s),q=this.dec(s,h.pos.v),m={...r,p:[lerp(q[0],r.p[0],.62)-.25,lerp(q[1],r.p[1],.45)+.45,lerp(q[2],r.p[2],.35)+.15]};h.low=0;this.move(s,[[d*.45,{...m,k:[(m.k[0]+.1)*.6,.55,.75],f:[-.05,-.75,.65],t:.1},.8,d*.5],[d*.86,{...r,p:[r.p[0]-.04,r.p[1]-.10,r.p[2]]},.2],[d*1.35,r,0]]);if(!Object.values(this.h).some(z=>z.strk&&z!==h))this.calm()},s)}
  gridUp(){if(this.st!='chop'){this.windup('R',.3,0,.34);return}for(const s of['L','R']){this.drop(s);this.h[s].back=0;const o=P([-2.95,8.05,1.05],[-.50,.86,-.18],[.12,.34,.93],{e:[-1,-.25,.15],c:.7+.28*this.agT,t:.2,s:.09}),r=this.rest(s);
      this.move(s,[[.07,P([r.p[0]+.35,r.p[1]-.3,r.p[2]+.2],[.3,.7,.6],[-.1,-.8,.6],{t:-.1}),.5,.09],[.31,{...o,p:[-3.05,8.25,.85]},.25,.34,'out'],[.45,o,.3],[1.2,{...o,p:[-3.05,8.15,.75]},0]])}
    this.hips([[.08,[0,-.16,.04,.03,0,0],.5],[.32,[0,.10,-.20,-.05,0,0],.2],[1.2,[0,.08,-.24,-.05,0,0],0]]);this.spine([[.08,[.10,0,0],.5],[.34,[-.17,0,0],.2],[1.2,[-.19,0,0],0]]);this.wear(this.Q.W);this.hold=.7}
  gridStrike(){if(this.st!='chop'){this.strike('R',.3,0);return}for(const s of['L','R']){const a=s=='R';this.drop(s);this.h[s].strk=1;this.at(.3,()=>{this.h[s].strk=0},s);this.h[s].lx=0;
      const e=a?{p:[.62,2.75,3.75],e:[-.9,-.75,.15]}:{p:[.62,1.55,2.75],e:[-1,-.65,.05]},o={k:[.74,.34,.58],f:[.72,-.62,.30],c:.12,t:.55};
      this.move(s,[[.070,P([-1.5,5.2,a?4.35:3.7],[.10,.62,.78],[.30,-.35,.89],{e:[-1,-.5,.15],c:.25,t:.35}),1.2,.06,'in'],[.140,P(e.p,o.k,o.f,{...o,e:e.e}),.45,.145,'in'],[.24,P([e.p[0]+.28,e.p[1]-.22,e.p[2]-.05],[.86,.20,.47],[.66,-.70,.27],{...o,e:e.e}),.2,.25,'out'],[.42,P([e.p[0]+.24,e.p[1]-.16,e.p[2]],[.86,.20,.47],[.66,-.70,.27],{...o,e:e.e}),.2]],1);
      this.at(.44,()=>{const r=this.rest(s);this.h[s].low=0;this.move(s,[[.20,P([-1.9,a?2.6:1.9,3.1],[.2,.70,.68],[.25,-.55,.80],{e:[-1,-.55,-.05],t:.2,c:.3}),1,.24],[.44,{...r,p:[r.p[0]-.05,r.p[1]-.1,r.p[2]]},.25],[.62,r,0]]);if(a)this.calm()},s)}
    this.hips([[.08,[0,-.24,.40,.08,0,0],.4],[.18,[0,-.31,.38,.09,0,0],.1],[.45,[0,-.20,.24,.05,0,0],.5],[.95,[0,0,0,0,0,0]]]);this.spine([[.05,[-.10,0,0],.6],[.145,[.30,0,0],.4],[.24,[.35,0,0],.1],[.48,[.22,0,0],.5],[.78,[-.02,0,0],.3],[1.05,[0,0,0]]]);
    this.headk([[.14,[.05,0,0,1,0],.2],[.5,[0,0,0,1,0]]]);this.wear(this.Q.H);this.hold=.5}
  /** both blades straight down in front of him: a whole slab at once */
  slam(x,w=.3){for(const s of['L','R']){const g=s=='L'?1:-1;this.drop(s);const h=this.h[s];h.strk=1;h.back=0;this.at(.24,()=>{h.strk=0},s);const X=clamp(((x-this.xt+g*w*.5)*-g-this.S0.x)/this.k+REF.x,-2.4,.1);h.lx=X*-g;
      this.move(s,[[.075,P([lerp(-2.4,X,.5),4.9,4.1],[.0,.55,.83],[.1,-.42,.9],{e:[-1,-.45,.10],c:.22,t:.3}),1.2,.06,'in'],[.135,P([X,.55,3.85],[.03,-.04,1],[.05,-.93,.36],{e:[-1,-.55,.05],c:.10,t:.62}),.35,.14,'in'],[.34,P([X-.04,.62,3.75],[.05,.0,1],[.05,-.92,.38],{e:[-1,-.55,.05],c:.10,t:.62}),.2]],1);this.after(s,.36,.5)}
    this.hips([[.075,[0,-.24,.40,.08,0,0],.4],[.17,[0,-.34,.38,.10,0,0],.1],[.42,[0,-.16,.18,.04,0,0],.5],[.85,[0,0,0,0,0,0]]]);this.spine([[.05,[-.08,0,0],.6],[.14,[.32,0,0],.4],[.24,[.36,0,0],.1],[.48,[.16,0,0],.5],[.85,[0,0,0]]]);this.headk([[.13,[.05,0,0,1,0],.3],[.5,[0,0,0,1,0]]]);this.wear(this.Q.H);this.hold=.4}
  /** the second knife comes from behind his back */
  draw(){if(!this.late||this.two)return;this.two=true;this.bare.L=false;const s='L',c=this.c;this.drop(s);c.arm.L.knife.visible=false;
    this.move(s,[[.16,P([-2.75,.55,-1.75],[-.2,-.5,-.85],[.55,-.35,-.75],{e:[-1,-.1,-.45],g:.9,c:.9}),.0,.17],[.20,P([-2.72,.62,-1.80],[-.2,-.5,-.85],[.55,-.35,-.75],{e:[-1,-.1,-.45],g:0,c:.9}),.0],[.34,P([-4.7,3.4,1.2],[-.9,.1,.42],[-.35,-.5,.79],{e:[-1,-.1,-.6],c:.5,t:.3}),1.05,.33],[.46,P([-3.35,7.0,1.6],[-.15,.97,.2],[.05,.25,.97],{e:[-1,-.4,-.1],c:.6,t:.2}),.2,.47,'out'],[.84,P([-3.28,6.9,1.65],[-.08,.98,.1],[.05,.25,.97],{e:[-1,-.4,-.1],c:.6,t:.2}),.3],[1.10,P([-3.9,2.3,2.7],[-.35,.30,.89],[-.12,-.62,.78],{t:.1}),.8,1.12],[1.36,this.rest(s),0]]);
    this.at(.19,()=>{c.arm.L.knife.visible=true},s);this.hips([[.16,[-.12,-.06,-.05,0,.16,.02],.2],[.44,[.12,.05,.05,0,-.10,-.02],.3],[1.1,[0,0,0,0,0,0]]]);this.spine([[.16,[.05,.36,.06],.1],[.42,[-.08,-.24,-.03],.3],[.85,[-.05,-.18,0],.4],[1.3,[0,0,0]]]);this.mood({smirk:.75,angry:.75,grit:0});this.at(1.05,()=>this.calm(),'f');this.hold=.9}
  /** and goes back there */
  sheathe(){if(!this.late||!this.two)return;const s='L',c=this.c;this.drop(s);this.move(s,[[.22,P([-4.3,2.6,.9],[-.7,.2,-.3],[-.30,-.6,.74],{e:[-1,-.1,-.6],c:.5,t:.2}),.8],[.42,P([-2.72,.62,-1.80],[-.2,-.5,-.85],[.55,-.35,-.75],{e:[-1,-.1,-.45],g:0,c:.9}),0],[.50,P([-2.75,.55,-1.75],[-.2,-.5,-.85],[.55,-.35,-.75],{e:[-1,-.1,-.45],g:.9,c:.9}),0],[.95,this.REST.left,0]]);this.at(.44,()=>{this.two=false;this.bare.L=true;c.arm.L.knife.visible=false},s)}
  /** Pip lets go of the rhythm: the swing goes nowhere and her face says so */
  oops(){this.mood({...CALM,shock:1,oh:.9});this.hold=1;this.at(.75,()=>this.calm(),'f')}
  /* ---------- the ending ---------- */
  startle(){this.tl=[];this.dead=.5;this.agT=0;for(const s of['L','R']){this.h[s].strk=0;this.h[s].back=0;const u=s=='L'?.12:0,q=P([-3.85,.15,.95],[-.34,-.52,-.78],[-.55,-.80,.22],{e:[-.95,-.10,-.45],c:.55,t:.35,g:.15,s:.34});
      this.move(s,[[.10,P([-3.7,-.1,1.9],[.1,.5,.8],[0,-.7,.7],{c:.6,s:-.05}),.3],[.21,{...q,p:[-4.55,1.15+u,.55],s:.42},.2,.22,'out'],[.34,{...q,p:[-4.20,.75-u,.7]},.8],[.47,{...q,p:[-4.45,.95+u,.6]},.8],[.62,{...q,p:[-4.05,.55+u,.8]},.2],[2.4,{...q,p:[-4.05,.50+u,.8]},0]])}
    this.hips([[.09,[0,-.20,.05,.03,0,0],.3],[.21,[0,.42,-.42,-.10,0,0],.1],[.40,[0,-.16,-.50,-.06,.03,0],.2],[.62,[0,.0,-.46,-.05,0,0],.2],[2.4,[0,0,-.44,-.05,0,0],0]]);this.spine([[.09,[.02,0,0],.3],[.22,[-.22,0,0],.2],[.44,[-.10,0,.02],.3],[.7,[-.13,0,0],.2],[2.4,[-.12,0,0],0]]);
    this.headk([[.08,[.06,0,0,1,0],.4],[.18,[-.20,.05,.04,1,.34],.2],[.27,[-.16,0,0,1,.40],.0],[.42,[-.04,-.03,-.02,1,-.02],.0],[.50,[-.08,0,0,1,.07],.0],[.60,[-.06,0,0,1,0],0],[2.4,[-.06,0,0,1,0],0]]);
    this.mood({...CALM,shock:.35});this.hotT=1.3;this.ringT=.6;this.spinT=9;this.at(.06,()=>{this.face.blink=1;this.mood({blink:0})});this.at(.12,()=>this.mood({shock:1,oh:1}));this.shake=1;this.hold=9}
  hit(){this.tl=[];this.dead=1;this.hotT=.1;this.ringT=0;this.spinT=0;this.fall=.001;this.shake=0;this.th=0;this.landed=0;
    for(const s of['L','R']){const u=s=='L'?1:.82;/* arms fly out and back, but stay below the chest: the side camera looks across them at his face */
      this.move(s,[[.045,P([-4.1,.55,.8],[-.38,-.52,-.76],[-.55,-.80,.22],{e:[-.95,-.15,-.40],g:.3,s:.35,c:.5}),1],[.17,P([-4.9*u,1.25*u,.45],[-.62,-.40,-.68],[-.70,-.62,.35],{e:[-.9,-.1,-.45],g:.6,s:.22,c:.5}),.45,.2],[.42,P([-4.2,-.1,1.5],[-.30,-.80,.10],[-.25,-.90,.35],{e:[-1,-.1,-.3],g:.7,s:.05,c:.3}),.8],[.70,P([-3.15,-1.20,2.25],[.05,-.42,.91],[-.05,-.98,.16],{e:[-1,0,-.35],g:.62,s:-.10,c:.12,t:.1}),.2],[1.0,P([-3.22,-1.05,2.2],[.05,-.40,.92],[-.05,-.98,.18],{e:[-1,0,-.35],g:.62,s:-.10,c:.12,t:.1}),0]])}
    this.hips([[.05,[0,.02,-.46,-.04,0,0],1],[.16,[0,.08,-.52,-.07,.04,0],.3],[.40,[0,-.10,-.46,-.03,0,0],.7],[.66,[0,-.34,-.30,.05,0,0],.2],[1.0,[0,-.28,-.34,.02,0,0],0]]);
    this.spine([[.05,[-.12,0,0],1],[.17,[-.22,.05,.03],.2],[.42,[-.08,.02,0],.8],[.68,[.16,0,0],.2],[1.05,[.10,0,0],0]]);
    this.headk([[.035,[-.16,0,0,.25,0],1],[.14,[-.66,.06,.05,0,.05],.3],[.24,[-.62,.05,.06,0,.10],.3],[.48,[-.10,-.03,0,0,0],1],[.66,[.20,-.02,-.05,0,0],.1],[.88,[.0,.0,.03,0,0],.3],[1.15,[.04,0,0,0,0],0]]);
    this.mood({angry:.2,grit:0,shock:0,oh:0,smirk:0,open:0,blink:1,wince:1,ko:0});this.face.wince=.35;this.at(.16,()=>this.mood({wince:.35,ko:.9,blink:1}));this.at(.5,()=>this.mood({wince:.10,ko:1,angry:.45}));this.hold=9}
  /** he won: one knife over the shoulder, chin up */
  victory(){this.tl=[];this.lean=0;this.zt=0;this.agT=0;for(const s of['L','R']){this.h[s].strk=0;const kn=s=='R'||this.two;this.move(s,this.st!='chop'||this.bare[s]?[[.7,this.rest(s),0]]:s=='R'?[[.30,P([-3.3,3.6,3.2],[-.1,.75,.65],[.1,-.2,.97],{e:[-1,-.7,-.2],c:.5}),.8],[.62,P([-2.55,4.15,2.35],[-.42,.62,-.66],[.35,.40,.85],{e:[-1,-.9,.1],c:.9,t:.25}),.1,.6],[1.2,P([-2.55,4.05,2.35],[-.42,.60,-.68],[.35,.40,.85],{e:[-1,-.9,.1],c:.9,t:.25}),0]]:kn?[[.35,this.REST.guard,.6],[.75,this.left,0]]:[[.6,this.left,0]])}
    this.hips([[.35,[.05,-.08,.05,0,0,0],.4],[.8,[-.16,.02,-.08,-.03,-.10,.035],0]]);this.spine([[.30,[.05,0,0],.4],[.85,[-.10,-.10,-.04],0]]);this.headk([[.4,[.04,0,0,1,0],.4],[.9,[-.12,-.06,.09,.8,0],0]]);this.mood({...CALM,angry:.4,smirk:1,blink:.12,open:this.c.id=='kiln'?.8:this.c.id=='pip'?.45:0});this.hotT=1.3;this.ringT=.2;this.hold=1}

  /* ---------- every frame ---------- */
  shuffle(dt){ // the front foot goes, the weight follows, the back foot closes
    if(!this.step){const d=this.xt-this.x;if(abs(d)>.10&&this.dead<1){const l=abs(d);this.step={x0:this.x,d,t:0,T:min(.38,.20+.062*l),k:clamp(l/2.2,.25,1.25)}}else{this.x+=(this.xt-this.x)*(1-exp(-10*dt))}}
    const s=this.step;let bob=0,roll=0,lean=0;if(s){if(abs(s.x0+s.d-this.xt)>.25&&s.t<s.T*.8){s.x0=this.x;s.d=this.xt-this.x;s.T=max(.12,s.T-s.t*.6);s.t=0}
      s.t+=dt;const u=min(1,s.t/s.T),g=Math.sign(s.d);this.x=s.x0+s.d*(.50*ss(0,.56,u)+.50*ss(.36,1,u));const a=sin(PI*clamp(u*1.75,0,1)),b=sin(PI*clamp((u-.42)*1.75,0,1));bob=(-.17*a+.09*sin(PI*u)-.15*b)*s.k;roll=-g*(.085*a-.05*b)*s.k;lean=-g*(.10*a-.13*b)*s.k;if(u>=1)this.step=null}
    const e=1-exp(-26*dt);this.sy+=(bob-this.sy)*e;this.sr+=(roll-this.sr)*e;this.sl+=(lean-this.sl)*e}
  spring(k,target,w,z,dt){const s=this.sp[k]??={x:target,v:0};const n=max(1,Math.ceil(dt/.009)),h=dt/n;for(let i=0;i<n;i++){s.v+=((target-s.x)*w*w-2*z*w*s.v)*h;s.x+=s.v*h}return s.x}
  update(dt,look){
    const c=this.c;this.t+=dt;const t=this.t,ex=r=>1-exp(-r*dt),dead=this.dead;
    if(this.tl.length){const due=this.tl.filter(e=>e.t<=t);if(due.length){this.tl=this.tl.filter(e=>e.t>t);due.sort((a,b)=>a.t-b.t).forEach(e=>e.f())}}
    if(this.lean>.05&&!dead&&!this.agT){this.agT=1;this.calm();for(const s of['L','R'])if(this.h[s].busy<.02)this.move(s,[[.6,this.rest(s)]]);this.spine([[.6,[0,0,0]]]);this.hips([[.6,[0,0,0,0,0,0]]])}
    this.ag+=(this.agT-this.ag)*ex(2.2);const ag=this.ag;this.shuffle(dt);this.z+=(this.zt-this.z)*ex(3);
    this.hip.step(dt);this.spn.step(dt);this.hd.step(dt);for(const s of['L','R']){const h=this.h[s];h.pos.step(dt);h.rot.step(dt);h.busy=max(0,h.busy-dt)}
    // breathing, weight shift, tremble
    const alive=dead>=1?.0:1,br=sin(t*(1.75+ag*1.5)),bk=(.014+ag*.012)*(dead>=1?1.4:1),wsx=alive*(.085*sin(t*.61)+.05*sin(t*1.07+1))*(1-ag*.3),q=this.hip.v,p=this.spn.v,tr=(this.shake||0)*(dead==.5?1:0),tx=tr*.018*sin(t*61),ty=tr*.014*sin(t*53+1),ko=dead>=1?ss(.55,1.5,this.th=(this.th||0)+dt):0;
    const sw=ko*.075,sa=t*1.55;this.bb+=((dead?0:1-ag*.35)-this.bb)*ex(9);const bb=this.bb,B0=this.B0,H0=this.H0;c.hips(q[0]+H0[0]*bb+wsx+tx+sw*2.2*sin(sa),q[1]+H0[1]*bb+this.sy+ty-.02*abs(wsx)*6,q[2]+H0[2]*bb+this.lean*2.2+sw*.8*cos(sa),q[3]+H0[3]*bb,q[4]+H0[4]*bb+wsx*.12,q[5]+H0[5]*bb+this.sr-wsx*.10+sw*.35*sin(sa+.6));
    c.torso(p[0]+B0[0]*bb+br*bk*.6+tx*.3,p[1]+B0[1]*bb-wsx*.10,p[2]+B0[2]*bb+this.sl+wsx*.12+sw*.5*sin(sa+.9),0,0,0);
    c.group.position.x=this.x;c.group.position.z=c.z0+this.z;
    // head: aim in his own space, undo whatever the body is doing, then put the rest in the eyes
    c.chain(c.by.spine01.b,cq,cp);const ec=c.H.eye.c,sx=c.by.spine01.x;u.set(-sx.x,ec[1]-sx.y,ec[2]-sx.z).applyQuaternion(iq.identity().slerp(cq,.6)).add(cp);const lk=this.hd.v[3],dx=look.x-this.x-u.x,dy=(look.y+.75)-(c.group.position.y+u.y),dz=max(1.2,look.z-c.group.position.z-u.z),yaw=clamp(Math.atan2(dx,dz),-1.1,1.1),pit=clamp(Math.atan2(-dy,hypot(dx,dz)),-.9,1.2);
    const ky=.78,kp=.62,ty_=yaw*ky*lk,tp=clamp(pit*kp,-.4,.56+ag*.05)*lk;const r=dead>=1?14:13;this.hx+=(tp-this.hx)*ex(r);this.hy+=(ty_-this.hy)*ex(r);
    const o=this.hd.v,nod=alive*(.010*sin(t*1.75+.8)),hP=this.hx+o[0]+B0[3]*.5*bb+nod+ag*.05*(1-ko)+sw*.6*cos(sa-.5)+this.spring('land',0,17,.22,dt),hY=this.hy+o[1]+sw*.9*sin(sa*.77)+alive*.02*sin(t*.43),hR=o[2]+B0[5]*bb-this.sl*.2+sw*1.0*sin(sa-.4)+alive*.014*sin(t*.37+2);
    hq.setFromEuler(E.set(hP,hY,hR,'YXZ'));cq.invert().multiply(hq);for(const[b,k]of c.neck)b.quaternion.identity().slerp(cq,k/(k==.40?1:1));
    // arms ride with the chest; the front of the torso, for keeping hands off it, runs from the belt to the breastbone
    c.chain(c.by.spine01.b,cq,cp);const c0=c.by.spine01.x;{const B=this.bd??=[0,0,0,0,0,0];B[0]=c.by.root.b.position.x;B[1]=this.w;B[2]=c.by.root.b.position.z+.52;u.set(0,.95,.42).applyQuaternion(cq).add(cp);B[3]=u.x;B[4]=u.y;B[5]=u.z}
    for(const s of['L','R']){const h=this.h[s],v=h.pos.v,ca=v[6];h.P.set(v[0],v[1],v[2]);u.set(v[0]-c0.x,v[1]-c0.y,v[2]-c0.z).applyQuaternion(cq).add(cp);h.P.lerp(u,ca);iq.identity().slerp(cq,ca);h.q.copy(iq).multiply(h.rot.q);
      // idle life in the hands: breath, a slow drift and now and then a roll of the knife
      const g=h.g,id=alive*(1-min(1,h.busy*4))*(dead?.0:1);h.P.y+=br*.045*(1+ag)+id*.03*sin(t*.9+g);h.P.x+=tx*1.5+id*.04*sin(t*.7+g*2);h.P.z+=id*.05*sin(t*.53+g);
      if(id>.9&&!h.rl&&this.nr<0&&(h.s=='R'||this.two)){h.rl={t:0,a:(rnd()<.5?1:.6)};this.nr=3+rnd()*4;}if(h.rl){h.rl.t+=dt;const e=h.rl.t/.95;if(e>=1||id<.4)h.rl=null;h.roll=e<1?sin(PI*ss(0,1,e))*.55*h.rl?.a:0}else h.roll*=1-ex(18);
      X.set(1,0,0).applyQuaternion(h.q);Y.set(0,1,0).applyQuaternion(h.q);if(abs(h.roll||0)>.001){dq.setFromAxisAngle(Y,(h.roll||0)*g);X.applyQuaternion(dq);dq.setFromAxisAngle(X,(h.roll||0)*.8*g);Y.applyQuaternion(dq)}h.k.copy(X);h.f.copy(Y);
      h.e.set(v[3],v[4],v[5]);if(this.bare[s]){if(s=='R'&&this.st=='cast'&&!dead)c.point(s,.9);else c.fingers(s,v[7]);if(h.busy>0||dead){const m=this.front(h.P.x,h.P.y)-h.P.z;if(m>0&&this.st=='chop')h.P.z+=m}c.hand(s,h.P,h.f,h.k,h.e,v[9])}
      else{if(c.arm[s].knife.visible)this.clear(h);c.fingers(s,v[7]);c.reach(s,h.P,h.k,h.f,h.e,v[9]+br*.010*(1+ag),v[8],this.front)}}
    TIME.value=t;this.hot+=((this.hotT??1)-this.hot)*ex(this.hotT>this.hot?14:3.5);HEAT.value=this.hot*(1+.9*(this.beat||0));if(c.halo)this.halo(dt,t);
    this.nr-=dt;
    this.faces(dt,look,yaw,pit,hP,hY,ag,ko);this.dangle(dt,ag,ko,look);
    c.group.updateMatrixWorld(true);c.shapes()}
  front=(x,y)=>{const B=this.bd,v=clamp((y-B[1])/(B[4]-B[1]),-.25,1.15),cx=lerp(B[0],B[3],v),cz=lerp(B[2],B[5],v),D=this.bod,d=(x-cx)/lerp(D[0],D[2],v);return abs(d)>=1?-99:cz+lerp(D[1],D[3],v)*sqrt(1-d*d)+D[4]}
  /** Julien's ring: it opens for a strike, the blades he has sent out are missing for a while, and it drops when he does */
  halo(dt,t){const H=this.c.halo,G=this.gone,r=1-exp(-9*dt);this.ring+=((this.ringT||0)-this.ring)*r;this.sv=(this.sv||0)+((this.spinT??.16)-(this.sv||0))*(1-exp(-5*dt));this.spin+=this.sv*dt;H.spin.rotation.z=this.spin;for(let i=0;i<G.length;i++)G[i]=max(0,G[i]-dt*.9);if(this.fall)this.fall+=dt;H.set(t,this.ring+.20*(this.beat||0),G,this.fall||0)}
  /** the place of the next blade to leave the ring, and it is gone from there: for a moment, or, when they leave one after the other to wait in the air, until back() */
  fling(o,wait){const H=this.c.halo;if(!H)return null;const i=this.nx=(this.nx+(wait?1:5))%H.n;this.gone[i]=wait?99:1.35;return H.at(i,o)}
  /** new ones grow, one after the other */
  back(){this.gone.forEach((g,i)=>{if(g>50)this.gone[i]=1.6+i*.05})}
  /** nothing sinks into the board: lift the grip until heel, belly and tip of the blade clear it */
  clear(h){const by=this.c.group.position.y,bz=this.c.group.position.z,kn=this.c.arm[h.s].knife.userData,kl=kn.tip.x/3.72,kb=kn.type=='cleaver'?2:kl;e3.crossVectors(h.k,e4.crossVectors(h.f,h.k)).normalize();let up=0;for(let i=0;i<4;i++){const a=[-.95,.55,2.4,3.72][i]*kl,b=[.16,.55,.50,.06][i]*kb,y=h.P.y+h.k.y*a+e3.y*b+by,z=h.P.z+h.k.z*a+e3.z*b+bz,x=h.P.x+h.k.x*a+this.x;if(z>-30.12&&abs(x)<2.75)up=max(up,.05-y);else if(z>-31.1)up=max(up,-.64-y)}if(up>0)h.P.y+=up}
  faces(dt,look,yaw,pit,hP,hY,ag,ko){const c=this.c,F=this.face,T=this.ft,dead=this.dead;this.hold-=dt;this.nb-=dt;if(this.nb<0&&!dead&&this.hold<0)this.nb=rnd()<.18?.30:1.8+rnd()*3.6;const bl=!dead&&this.nb<.13&&this.hold<0?1:0;
    for(const m in T){let g=T[m];if(m=='blink'){const lowd=clamp((this.gy-.12)*.6,0,.12);g=max(g,bl,dead?0:lowd*(1-T.shock))}if(m=='ko'&&ko)g+=.05*sin(this.t*1.7);F[m]+=(g-F[m])*(1-exp(-(this.fr[m]||15)*dt));c.morph(m,clamp(F[m],0,1.15))}
    // what the head did not cover, the eyes do; close things make them cross
    const sh=clamp(F.shock,0,1),gx=clamp(yaw-hY,-.40+.1*sh,.40-.1*sh),gy=clamp(pit-hP,-.20,.23-.08*sh),k=1-exp(-22*dt);if(dead<1){this.gx+=(gx-this.gx)*k;this.gy+=(gy-this.gy)*k}else{this.gx*=1-k;this.gy+=(-.1-this.gy)*k}const d=hypot(look.x-this.x,look.z-c.group.position.z-1.4);c.gaze(this.gx+(this.shake?.02*sin(this.t*47):0),this.gy,clamp(.30/max(.6,d),0,.24)*(dead<1?1:0),sh)}
  dangle(dt,ag,ko,look){const c=this.c,S=c.sway,gx=c.group.position.x,gz=c.group.position.z,E_=this.sp;if(dt<=0)return;
    // hat: follows the head late, hops in the startle, squashes a little when something lands on it
    const o=this.hd.v,q=c.neck[2][0];c.chain(q,cq,cp);const hx=cp.x+gx,hy=cp.y,hz=cp.z+gz,vx=this.vel('hx',hx,dt),vy=this.vel('hy',hy,dt),vz=this.vel('hz',hz,dt),ax=this.vel('hvx',vx,dt),ay=this.vel('hvy',vy,dt),az=this.vel('hvz',vz,dt);
    const rz=this.spring('hrz',clamp(ax*.00075,-.12,.12),19,.30,dt),rx=this.spring('hrx',clamp(-az*.00075,-.16,.16),19,.30,dt),up=this.spring('hup',clamp(-ay*.0002,-.02,.05),24,.35,dt);
    if(this.dead>=1&&!this.landed&&(this.th||0)>1.1){u.set(0,1.33,0).applyMatrix4(c.hat.matrixWorld);if(u.distanceTo(look)<.12){this.landed=1;E_.land.v+=2.6;E_.sq={x:0,v:-2.2}}}const sq=this.spring('sq',0,22,.28,dt);
    c.hat.position.set(c.hat0.x,c.hat0.y+max(0,up)+max(-.02,o[4]),c.hat0.z+rx*.25);c.hat.rotation.set(rx-max(0,o[4])*.5,0,rz+max(0,o[4])*.28);c.hat.scale.set(1-sq*.25,1+sq*.5,1-sq*.25);
    // cloth: sleeves trail the elbows, the body trails the chest; a ripple runs through after a fast move
    let fast=0;for(const s of['L','R']){const A=c.arm[s],w=S['sw'+s].value,n='s'+s;const e=[A.el.x+gx,A.el.y,A.el.z+gz];let i=0;for(const a of['x','y','z']){const k=n+a,v=this.vel(k+'p',e[i],dt),ac=this.vel(k+'v',v,dt);fast=max(fast,abs(v));w[a]=clamp(this.spring(k,clamp(-ac*.0035,-.6,.6),17,.24,dt),-.42,.42);i++}}
    c.chain(c.by.spine01.b,cq,cp);{const b=[cp.x+gx,cp.y,cp.z+gz];let i=0;for(const a of['x','y','z']){const ac=this.vel('b'+a+'v',this.vel('b'+a,b[i],dt),dt);S.swB.value[a]=clamp(this.spring('bs'+a,clamp(-ac*.0028,-.4,.4),13,.22,dt),-.24,.24);i++}}
    this.wave+=(clamp((fast-9)*.0032,0,.075)-this.wave)*(1-exp(-(fast>9?18:3.2)*dt));this.wph+=dt*(9+fast*.35);S.wv.value.set(this.wave+.006,this.wph,0,0);
    // apron and cord ends hang from the hips
    const rb=c.by.root.b,ux=rb.position.x+gx,uz=rb.position.z+gz,hax=this.vel('ahx',this.vel('ah',ux,dt),dt),haz=this.vel('ahz',this.vel('az',uz,dt),dt);c.by.apron.b.rotation.set(clamp(this.spring('apx',clamp(haz*.0022,-.3,.3)-rb.rotation.x,8,.22,dt),-.16,.22),0,clamp(this.spring('apz',clamp(-hax*.0022,-.3,.3)-rb.rotation.z,8,.22,dt),-.22,.22));
    for(const a of[1,2]){const x1=this.spring('tx'+a,clamp(haz*.004,-.7,.7),9.5+a,.16,dt),z1=this.spring('tz'+a,clamp(-hax*.004,-.8,.8),9.5+a,.16,dt);c.by['tie'+a+'1'].b.rotation.set(clamp(x1,-.05,.6)-rb.rotation.x,0,clamp(z1,-.7,.7)-rb.rotation.z);c.by['tie'+a+'2'].b.rotation.set(clamp(this.spring('ux'+a,x1,8,.18,dt)*.8,-.05,.5),0,clamp(this.spring('uz'+a,z1,8,.18,dt)*.8,-.6,.6))}
    if(c.by.braid1)for(const i of[1,2,3]){const k=[.55,.8,1][i-1],x1=this.spring('bx'+i,clamp(haz*.003+fast*.0015,-.5,.5),11-i*1.6,.16,dt),z1=this.spring('bz'+i,clamp(-hax*.0035,-.6,.6),11-i*1.6,.16,dt);c.by['braid'+i].b.rotation.set(clamp(x1*k,-.12,.4),0,clamp(z1*k,-.45,.45))}}
  vel(k,x,dt){const s=this.vs??={},o=s[k];if(o===undefined){s[k]={x,v:0};return 0}o.v+=((x-o.x)/dt-o.v)*(1-exp(-60*dt));o.x=x;return clamp(o.v,-400,400)}
}
const cq=new THREE.Quaternion(),iq=new THREE.Quaternion(),hq=new THREE.Quaternion(),dq=new THREE.Quaternion(),cp=V(0,0,0),u=V(0,0,0),X=V(0,0,0),Y=V(0,0,0),e3=V(0,0,0),e4=V(0,0,0),E=new THREE.Euler();
