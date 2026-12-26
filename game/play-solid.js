// Convex solids: what offcuts are made of. They can be sliced by any plane, weighed, and turned into a bevelled mesh.
// A solid is {p:[[x,y,z],...], f:[{v:[indices], n:[x,y,z], cut}]}; faces run counter-clockwise seen from outside.
// `cut` marks a face a knife made: its edges stay crisp, while the block's own skin has soft, moulded edges.
import * as THREE from 'three';
const {min,max,abs,hypot,sqrt,atan2}=Math;
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const mad=(a,b,k)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k], unit=a=>{const l=hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]}, mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const newell=(p,v)=>{let x=0,y=0,z=0;for(let i=0;i<v.length;i++){const a=p[v[i]],b=p[v[(i+1)%v.length]];x+=(a[1]-b[1])*(a[2]+b[2]);y+=(a[2]-b[2])*(a[0]+b[0]);z+=(a[0]-b[0])*(a[1]+b[1])}return[x,y,z]};

/** a polygon [x,y,cut] pushed through z from -depth/2 to depth/2 */
export function prism(poly,depth){const n=poly.length,h=depth/2,p=[...poly.map(q=>[q[0],q[1],h]),...poly.map(q=>[q[0],q[1],-h])],f=[];
  f.push({v:poly.map((_,i)=>i),cut:0},{v:poly.map((_,i)=>2*n-1-i),cut:0});
  for(let i=0;i<n;i++){const j=(i+1)%n;f.push({v:[i,n+i,n+j,j],cut:poly[i][2]?1:0})}
  return tidy({p,f})}

/** merge points that have come too close, drop what collapsed, refresh normals */
function tidy(s,eps=.007){const P=s.p,to=P.map((_,i)=>i),find=i=>{while(to[i]!=i)i=to[i];return i};
  for(const f of s.f)for(let k=0;k<f.v.length;k++){const a=find(f.v[k]),b=find(f.v[(k+1)%f.v.length]);if(a!=b){const d=sub(P[a],P[b]);if(dot(d,d)<eps*eps)to[b]=a}}
  const F=[];for(const f of s.f){const v=[];for(const i of f.v){const a=find(i);if(v[v.length-1]!==a&&!(v.length>1&&v[0]===a))v.push(a)}if(v.length>2)F.push({v,cut:f.cut})}
  const used=new Map(),p=[];for(const f of F){f.v=f.v.map(i=>{if(!used.has(i)){used.set(i,p.length);p.push(P[i])}return used.get(i)})}
  for(const f of F)f.n=unit(newell(p,f.v));
  return F.length>3&&p.length>3?{p,f:F}:null}

/** cut by the plane n.p = d; returns [the part with n.p >= d, the part with n.p <= d], either may be null */
export function slice(s,n,d){
  const D=s.p.map(q=>{const e=dot(q,n)-d;return abs(e)<1e-3?0:e});if(!D.some(e=>e>0))return[null,s];if(!D.some(e=>e<0))return[s,null];
  const half=g=>{const p=[],id=new Map(),on=new Set(),old=i=>{let k=id.get(i);if(k===undefined){k=p.length;p.push(s.p[i]);id.set(i,k);if(D[i]===0)on.add(k)}return k},
      mid=(a,b)=>{const lo=min(a,b),hi=max(a,b),key='e'+lo+'_'+hi;let k=id.get(key);if(k===undefined){k=p.length;p.push(mix(s.p[lo],s.p[hi],D[lo]/(D[lo]-D[hi])));id.set(key,k);on.add(k)}return k},F=[];
    for(const f of s.f){const v=[];let inside=false;for(let k=0;k<f.v.length;k++){const a=f.v[k],b=f.v[(k+1)%f.v.length],x=g*D[a],y=g*D[b];if(x>0)inside=true;if(x>=0)v.push(old(a));if(x*y<0)v.push(mid(a,b))}if(inside&&v.length>2)F.push({v,cut:f.cut})}
    const cap=[...on];if(cap.length>2){const m=[0,0,0];for(const i of cap)for(let k=0;k<3;k++)m[k]+=p[i][k]/cap.length;const N=[-g*n[0],-g*n[1],-g*n[2]],u=unit(cross(N,abs(N[0])<.8?[1,0,0]:[0,1,0])),w=cross(N,u);
      cap.sort((a,b)=>atan2(dot(sub(p[a],m),w),dot(sub(p[a],m),u))-atan2(dot(sub(p[b],m),w),dot(sub(p[b],m),u)));F.push({v:cap,cut:1})}
    return tidy({p,f:F})};
  return[half(1),half(-1)]}

/** volume, centre, and the inverse inertia tensor (unit density, about the centre); recentres the solid on its centre of mass */
export function weigh(s){let V=0;const c=[0,0,0],C=[0,0,0,0,0,0];
  for(const f of s.f)for(let k=1;k<f.v.length-1;k++){const a=s.p[f.v[0]],b=s.p[f.v[k]],e=s.p[f.v[k+1]],v=dot(a,cross(b,e))/6,m=[a[0]+b[0]+e[0],a[1]+b[1]+e[1],a[2]+b[2]+e[2]];V+=v;
    for(let i=0;i<3;i++)c[i]+=v*m[i]/4;[[0,0],[1,1],[2,2],[0,1],[0,2],[1,2]].forEach(([i,j],q)=>C[q]+=v/20*(m[i]*m[j]+a[i]*a[j]+b[i]*b[j]+e[i]*e[j]))}
  if(!(V>1e-6))return null;for(let i=0;i<3;i++)c[i]/=V;[[0,0],[1,1],[2,2],[0,1],[0,2],[1,2]].forEach(([i,j],q)=>C[q]-=V*c[i]*c[j]);
  const t=C[0]+C[1]+C[2],a=t-C[0],b=t-C[1],e=t-C[2],f=-C[3],g=-C[4],h=-C[5],k=a*(b*e-h*h)-f*(f*e-h*g)+g*(f*h-b*g)||1e-12;
  const inv=[(b*e-h*h)/k,(a*e-g*g)/k,(a*b-f*f)/k,(g*h-f*e)/k,(f*h-g*b)/k,(f*g-a*h)/k];
  s.p=s.p.map(q=>sub(q,c));let r=0,ri=1e9;for(const q of s.p)r=max(r,hypot(q[0],q[1],q[2]));for(const l of s.f)ri=min(ri,dot(l.n,s.p[l.v[0]]));
  return{vol:V,c,inv,r,ri:max(.01,ri)}}

/** shave off everything beyond n.p = d (in place on {p,f}); the new face remembers which edge it rounds */
function shave(t,n,d,edge){
  const P=t.p,D=t.d||(t.d=[]);let any=false,left=false;for(let i=0;i<P.length;i++){const e=P[i]?dot(P[i],n)-d:0;D[i]=abs(e)<1e-5?0:e;if(P[i]){if(D[i]>0)any=true;else if(D[i]<0)left=true}}if(!any||!left)return;
  const mid=new Map(),links=new Map(),F=[];
  for(const f of t.f){const V=f.v,n0=V.length;let hit=false;for(const i of V)if(D[i]>0){hit=true;break}
    if(!hit){let on=-1;for(let k=0;k<n0;k++)if(D[V[k]]===0&&D[V[(k+1)%n0]]===0)on=k;if(on>=0)links.set(V[(on+1)%n0],V[on]);F.push(f);continue}
    const v=[];let out=-1,inn=-1;for(let k=0;k<n0;k++){const a=V[k],b=V[(k+1)%n0],x=D[a],y=D[b];if(x<=0)v.push(a);if(x<=0&&y>0){if(x<0){const q=a*65536+b;let m=mid.get(q);if(m===undefined){m=P.length;P.push(mix(P[a],P[b],x/(x-y)));D[m]=0;mid.set(q,m)}v.push(m);out=m}else out=a}
      else if(x>0&&y<=0){if(y<0){const q=b*65536+a;let m=mid.get(q);if(m===undefined){m=P.length;P.push(mix(P[b],P[a],y/(y-x)));D[m]=0;mid.set(q,m)}v.push(m);inn=m}else inn=b}}
    if(v.length>2){f.v=v;F.push(f)}if(out>=0&&inn>=0&&out!=inn)links.set(inn,out)}
  // walk the open rim the other way round to close it
  const cap=[];if(links.size>2){let a=links.keys().next().value;const s0=a;do{cap.push(a);a=links.get(a)}while(a!==undefined&&a!==s0&&cap.length<200)}
  if(cap.length>2)F.push({v:cap,n,edge});t.f=F}

/** Bevelled, smooth-shaded mesh. The edges are shaved off with planes, so it is convex and closed whatever the shape;
 *  the shaved strips borrow their normals from the faces beside them, which makes them read as rounded. */
export function solidGeometry(s){
  const P=s.p,F=s.f,E=new Map(),key=(a,b)=>a*4096+b;F.forEach((f,i)=>f.v.forEach((a,k)=>E.set(key(a,f.v[(k+1)%f.v.length]),i)));
  const wide=(f,a,b)=>{const m=cross(f.n,unit(sub(P[b],P[a])));let w=0;for(const i of f.v)w=max(w,dot(sub(P[i],P[a]),m));return w};
  const t={p:P.map(q=>[...q]),f:F.map((f,i)=>({v:[...f.v],n:f.n,id:i}))};
  for(const[k,i]of E){const a=k/4096|0,b=k%4096;if(a>b)continue;const j=E.get(key(b,a));if(j===undefined)continue;const A=F[i],B=F[j],c=dot(A.n,B.n);if(c>.985)continue; // nearly flat: leave it
    const soft=!(A.cut||B.cut),r=min(soft?.055:.016,.28*wide(A,a,b),.28*wide(B,b,a));if(r<.0015)continue;
    const turn=Math.acos(max(-1,min(1,c))),rho=r/Math.tan(turn/2),q=mad(P[a],cross(A.n,unit(sub(P[b],P[a]))),r),o=mad(q,A.n,-rho),n=soft&&r>.02?2:1;
    for(let h=0;h<n;h++){const u=(h+.5)/n,sn=Math.sin(turn)||1,m=unit(mad([A.n[0]*Math.sin((1-u)*turn)/sn,A.n[1]*Math.sin((1-u)*turn)/sn,A.n[2]*Math.sin((1-u)*turn)/sn],B.n,Math.sin(u*turn)/sn));shave(t,m,dot(m,o)+rho,[i,j])}}
  // a strip's points take the normal of the face they lie on; where a strip runs into some third face the crease stays hard
  const on=[];for(const f of t.f)for(const i of f.v)(on[i]||(on[i]=[])).push(f);
  const vn=(g,i)=>{const[a,b]=g.edge,L=on[i],own=L.filter(f=>!f.edge);if(own.length==1&&(own[0].id===a||own[0].id===b))return own[0].n;
    const m=[0,0,0];for(const f of L)if(f.edge&&(!own.length||f.edge[0]===a&&f.edge[1]===b)){m[0]+=f.n[0];m[1]+=f.n[1];m[2]+=f.n[2]}return unit(m)};
  const pos=[],nor=[],uv=[],ix=[],axis=n=>abs(n[0])>abs(n[1])?abs(n[0])>abs(n[2])?0:2:abs(n[1])>abs(n[2])?1:2;
  for(const f of t.f){const ax=axis(f.n),b=pos.length/3;for(const i of f.v){const p=t.p[i],n=f.edge?vn(f,i):f.n;pos.push(p[0],p[1],p[2]);nor.push(n[0],n[1],n[2]);ax==0?uv.push(p[2]*.6+.4,p[1]*.6):ax==1?uv.push(p[0]*.6,p[2]*.6+.4):uv.push(p[0]*.6,p[1]*.6)}
    for(let k=1;k<f.v.length-1;k++)ix.push(b,b+k,b+k+1)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);return g}
