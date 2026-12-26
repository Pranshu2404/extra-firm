// How each of the cast stands and strikes. Points are fractions of that body's arm length from the shoulder: [out, up, forward].
import * as THREE from 'three';
import {HEAT} from './cast-mat.js';
const V=a=>new THREE.Vector3(...a),{sin,cos,max,min,PI}=Math,sm=(a,b,x)=>{x=min(1,max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
// a pose: torso and head turns, hips, face, gaze, fingers (0 closed, 1 loose, 2 splayed), and per hand p point, k blade or thumb-side direction, f knuckles, e elbow hint, t lean of the handle
export const POSES={
 taro:{A:{angry:.95,grit:.10,smirk:.42},I:{to:[0,0,0,0,0,0],hi:[0,0,0,0,0,0],m:{angry:.62,smirk:.10},g:[0,0],fR:0,fL:.85,R:{p:[0.3244,-0.8476,0.3103],k:[.40,.82,.42],f:[-.12,-.84,.54],e:[.62,-.10,-.80],t:-.42,c:.45},L:{h:1,p:[0.2639,-0.8701,0.2412],k:[-.45,.42,.79],f:[.05,-.97,.24],e:[.62,-.05,-.80],t:0}},
  W:{to:[0,0,0,0,0,0],hi:[0,0,0,0,0,0],m:{angry:.9,grit:.28},g:[0,0],fR:0,fL:.85},H:{to:[0,0,0,0,0,0],hi:[0,0,0,0,0,0],m:{angry:1,grit:1},g:[0,0],fR:0,fL:.85}},
 pip:{I:{to:[.03,-.10,.03,.02,.16,-.07],hi:[0,0,0,0,-.05,.03],m:{smirk:.55,shock:.42,open:.10},g:[-.05,.02],fR:0,fL:1.35,R:{p:[.12,-.30,.62],k:[.10,.94,.30],f:[.35,-.05,.94],e:[.8,-.9,-.35]},L:{h:1,p:[.34,-.02,.50],k:[-.94,0,.25],f:[-.10,.96,.24],e:[.75,-.9,-.3]}},
  W:{to:[-.08,.22,.03,-.02,-.10,-.05],hi:[0,.05,-.1,0,.06,.02],m:{shock:.9,oh:.7},g:[0,.02],fR:0,fL:1.8,R:{p:[.22,.38,.28],k:[-.25,.86,-.44],f:[.05,.45,.89],e:[.95,-.2,-.3]},L:{h:1,p:[.30,-.22,.55],k:[-.94,0,.25],f:[-.10,.90,.42],e:[.75,-.9,-.3]}},
  H:{to:[.20,-.20,0,.10,.16,.04],hi:[0,-.08,.12,0,-.05,.0],m:{wince:.85,blink:.95,grit:.4},g:[0,.02],fR:0,fL:1.6,R:{p:[-.06,-.42,.74],k:[.45,-.10,.88],f:[.10,-.85,.50],e:[.8,-.7,-.3]},L:{h:1,p:[.44,-.10,.42],k:[-.94,0,.25],f:[-.05,.95,.30],e:[.75,-.9,-.3]}}},
 daichi:{I:{to:[.02,0,0,.10,0,0],hi:[0,0,0,0,0,0],m:{angry:.55,smirk:.18},g:[0,.02],fR:0,fL:0,R:{p:[-.62,-.26,.56],k:[.62,.76,.18],f:[.72,-.52,.46],e:[.85,-.55,.1]},L:{p:[-.62,-.36,.66],k:[-.62,.76,.18],f:[-.72,-.52,.46],e:[.85,-.55,.1]}},
  W:{to:[-.04,0,0,.06,0,0],hi:[0,.04,-.08,0,0,0],m:{angry:.95,grit:.35},g:[0,.02],fR:0,fL:0,R:{p:[-.66,.10,.52],k:[.80,.58,-.05],f:[.55,-.35,.75],e:[.95,-.2,.1]},L:{p:[-.66,.0,.62],k:[-.80,.58,-.05],f:[-.55,-.35,.75],e:[.95,-.2,.1]}},
  H:{to:[.12,0,0,.06,0,0],hi:[0,-.06,.15,0,0,0],m:{angry:1,grit:.95},g:[0,.02],fR:0,fL:0,R:{p:[.52,-.12,.62],k:[-.86,.22,.46],f:[-.10,-.25,.96],e:[.95,-.4,-.3]},L:{p:[.52,-.12,.62],k:[.86,.22,.46],f:[.10,-.25,.96],e:[.95,-.4,-.3]}}},
 ume:{I:{to:[.16,.10,0,-.10,-.10,.05],hi:[0,0,0,0,0,0],m:{blink:.96,smirk:.85},g:[0,0],fR:0,fL:1,R:{p:[.02,-.34,.62],k:[.97,.20,.12],f:[.20,-.35,.92],e:[.9,-.8,-.2]},L:{h:1,p:[.10,-.36,.56],k:[-.2,.75,-.6],f:[-.55,.55,.62],e:[.9,-.8,-.2]}},
  W:{to:[.14,.24,0,-.10,-.24,.02],hi:[0,-.02,0,0,.05,0],m:{blink:.0,smirk:.5,angry:.35},g:[0,.02],fR:0,fL:1,R:{p:[-.16,-.32,.56],k:[.96,.16,.22],f:[.30,-.35,.88],e:[.9,-.8,-.2]},L:{h:1,p:[.06,-.36,.52],k:[-.2,.75,-.6],f:[-.55,.55,.62],e:[.9,-.8,-.2]}},
  H:{to:[.10,-.28,0,-.08,.26,-.02],hi:[0,-.02,.06,0,-.06,0],m:{blink:.0,smirk:.7,angry:.45},g:[0,.02],fR:0,fL:1.3,R:{p:[.66,.06,.52],k:[-.60,.38,.70],f:[-.45,-.10,.88],e:[.95,-.5,-.3]},L:{h:1,p:[.20,-.42,.44],k:[-.2,.75,-.6],f:[-.35,.55,.75],e:[.9,-.8,-.2]}}},
 bruno:{I:{to:[-.02,0,0,.10,0,.05],hi:[0,0,0,0,0,0],m:{angry:.8,open:.42,grit:.5},g:[0,.03],fR:0,fL:0,R:{p:[.13,-.04,.44],k:[-.42,.88,.20],f:[.30,-.10,.95],e:[.75,-.9,-.25]},L:{p:[.13,-.12,.46],k:[.46,.86,.22],f:[-.30,-.10,.95],e:[.75,-.9,-.25]}},
  W:{to:[-.16,0,0,-.04,0,0],hi:[0,.08,-.15,0,0,0],m:{angry:1,open:1,grit:.4},g:[0,.05],fR:0,fL:0,R:{p:[.10,.58,.34],k:[-.20,.88,-.42],f:[.10,.42,.90],e:[.95,.1,-.1]},L:{p:[.10,.58,.34],k:[.20,.88,-.42],f:[-.10,.42,.90],e:[.95,.1,-.1]}},
  H:{to:[.30,0,0,-.10,0,0],hi:[0,-.12,.2,0,0,0],m:{angry:1,grit:1},g:[0,.0],fR:0,fL:0,R:{p:[-.02,-.42,.76],k:[-.06,.10,.99],f:[.05,-.96,.20],e:[.9,-.5,-.3]},L:{p:[-.02,-.42,.76],k:[.06,.10,.99],f:[-.05,-.96,.20],e:[.9,-.5,-.3]}}},
 kiln:{I:{to:[.10,0,0,.05,0,-.05],hi:[0,0,0,0,0,0],m:{angry:.95,open:.85,grit:.5},g:[0,.03],fR:0,fL:0,R:{p:[.13,-.42,.52],k:[-.30,.92,.24],f:[.25,-.15,.95],e:[.95,-.45,-.35]},L:{p:[.13,-.47,.52],k:[.30,.92,.24],f:[-.25,-.15,.95],e:[.95,-.45,-.35]}},
  W:{to:[-.14,0,0,-.06,0,0],hi:[0,.08,-.15,0,0,0],m:{angry:1,open:1,grit:.7},g:[0,.05],fR:0,fL:0,heat:1.55,R:{p:[.52,.30,.34],k:[-.50,.86,.05],f:[.05,.25,.97],e:[.95,-.2,-.3]},L:{p:[.52,.30,.34],k:[.50,.86,.05],f:[-.05,.25,.97],e:[.95,-.2,-.3]}},
  H:{to:[.26,0,0,-.04,0,0],hi:[0,-.10,.25,0,0,0],m:{angry:1,open:.7,grit:1},g:[0,.0],fR:0,fL:0,heat:1.9,R:{p:[-.30,-.22,.68],k:[.82,.05,.56],f:[.35,-.55,.76],e:[.9,-.3,-.2]},L:{p:[-.26,-.02,.76],k:[-.82,.05,.56],f:[-.35,-.55,.76],e:[.9,-.3,-.2]}}},
 // his left hand lies flat on the small of his back, palm out; the elbow points to the side, so that from the front the whole arm can be followed until it goes behind him
 julien:{I:{to:[-.03,-.10,.02,.06,.12,.07],hi:[0,0,0,0,.04,0],m:{smirk:1,blink:.14,angry:.12,open:.10},g:[-.03,.04],fR:'pt',fL:.55,ring:0,spin:.16,R:{h:1,p:[.26,.02,.50],k:[.92,-.05,.38],f:[.18,.95,.22],e:[.75,-.9,-.2]},L:{h:1,p:[-.097,-.62,-.344],k:[-.562,.821,.102],f:[-.938,-.303,.171],e:[1,-.30,.25]}},
  W:{to:[-.07,-.16,.03,.03,.17,.10],hi:[0,.02,-.05,0,.06,0],m:{smirk:1,blink:.0,angry:.25,open:.18},g:[-.02,.03],fR:'pt',fL:.55,ring:.35,spin:2.6,R:{h:1,p:[.30,.26,.44],k:[.92,-.05,.38],f:[.10,.97,.10],e:[.75,-.9,-.2]},L:{h:1,p:[-.097,-.62,-.344],k:[-.562,.821,.102],f:[-.938,-.303,.171],e:[1,-.30,.25]}},
  H:{to:[.05,.10,0,.05,-.08,.0],hi:[0,0,.08,0,-.03,0],m:{smirk:1,blink:.0,angry:.35,open:.34,grit:.35},g:[0,.02],fR:'pt',fL:.55,ring:1.0,spin:5.5,R:{h:1,p:[.04,.0,.82],k:[.96,.10,-.10],f:[-.08,.16,.98],e:[.85,-.7,-.2]},L:{h:1,p:[-.097,-.62,-.344],k:[-.562,.821,.102],f:[-.938,-.303,.171],e:[1,-.30,.25]}}}};
export const TIMES={pip:[.55,.16,.30,.7],daichi:[.30,.10,.30,.6],ume:[.45,.07,.55,.9],bruno:[.50,.13,.40,.8],kiln:[.60,.14,.45,.9],julien:[.45,.12,.60,1.0]}; // wind up, strike, hold, back
const mix=(a,b,t)=>Array.isArray(a)?a.map((v,i)=>v+(b[i]-v)*t):a+(b-a)*t;
function blend(A,B,t){if(t<=0)return A;if(t>=1)return B;const o={to:mix(A.to,B.to,t),hi:mix(A.hi,B.hi,t),g:mix(A.g,B.g,t),fR:typeof A.fR=='string'?A.fR:mix(A.fR,B.fR,t),fL:mix(A.fL,B.fL,t),heat:mix(A.heat||1,B.heat||1,t),ring:mix(A.ring||0,B.ring||0,t),spin:mix(A.spin||0,B.spin||0,t),m:{}};
  for(const k of new Set([...Object.keys(A.m),...Object.keys(B.m)]))o.m[k]=mix(A.m[k]||0,B.m[k]||0,t);for(const s of['R','L'])o[s]={h:A[s].h,p:mix(A[s].p,B[s].p,t),k:mix(A[s].k,B[s].k,t),f:mix(A[s].f,B[s].f,t),e:mix(A[s].e,B[s].e,t)};return o}
/** animate one of the cast: update(dt), strike(), and set(t) for a still of the resting pose */
export function poser(c){
  const S=POSES[c.id],D=TIMES[c.id],A=c.arm,out={t:0,st:-1,spin:0,look:[0,0]},arms=s=>{const a=A[s];return a.a+a.b},n=v=>V(v).normalize();
  const place=(s,q)=>{const a=A[s],L=arms(s),sg=a.sg,p=a.S.clone().add(V([sg*q.p[0]*L,q.p[1]*L,q.p[2]*L])),k=n(q.k),f=n(q.f),e=V([sg*q.e[0],q.e[1],q.e[2]]);if(q.h)c.hand(s,p,f,k,e);else c.reach(s,p,k,f,e,0,.3)};
  const nm=c.H.bones.map(b=>b.n).filter(x=>/^(tie|braid)/.test(x)),bare=!!(S.I.R.h),off={R:bare,L:!!S.I.L.h};for(const s of['R','L'])A[s].knife.visible=!off[s];
  function apply(q,t,b){const k=[...q.to],h=[...q.hi];k[0]+=.010*b;h[1]+=.02*b;k[3]+=out.look[1]*.10;k[4]+=out.look[0]*.22;c.torso(...k);c.hips(...h);for(const x of c.H.morphs)c.morph(x,q.m[x]||0);
    const cy=t%4.3,bl=cy<.16?sin(cy/.16*PI):0;if(bl)c.morph('blink',max(q.m.blink||0,bl));c.gaze(q.g[0]+out.look[0]*.32,q.g[1]+out.look[1]*.18,.02);
    for(const s of['R','L']){const f=q['f'+s];f=='pt'?c.point(s,.9):c.fingers(s,f);const z={...q[s],p:[q[s].p[0],q[s].p[1]+.006*b,q[s].p[2]]};place(s,z)}
    nm.forEach((x,i)=>{const o=c.by[x].b;o.rotation.set(.05*sin(t*1.7+i*.9)-q.to[0]*.6,0,.04*sin(t*1.3+i*1.4))});HEAT.value=q.heat||1;if(c.halo){c.halo.spin.rotation.z=out.spin;c.halo.set(t,q.ring||0)}}
  out.set=t=>{out.spin=t*.16;apply(S.I,t,sin(t*1.6))};
  out.strike=()=>{if(out.st<0)out.st=0};
  out.update=dt=>{dt=min(max(dt,0),.05);out.t+=dt;let q=S.I;if(out.st>=0){out.st+=dt;const[a,b,h,r]=D,x=out.st;if(x<a)q=blend(S.I,S.W,sm(0,a,x));else if(x<a+b)q=blend(S.W,S.H,sm(0,b,x-a));else if(x<a+b+h)q=S.H;else if(x<a+b+h+r)q=blend(S.H,S.I,sm(0,r,x-a-b-h));else out.st=-1}
    out.spin+=dt*(q.spin||0);apply(q,out.t,sin(out.t*1.6));return out.st>=0&&out.st>D[0]&&out.st<D[0]+D[1]+.08};
  return out}
