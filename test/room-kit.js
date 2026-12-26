// Modelling kit for the kitchen: bevelled, metric-uv, vertex-painted pieces with two levels of detail that share vertices,
// plus a plane slicer that closes the cut with real faces. Pure maths: the light baker runs the same code in Node.
const {PI,sin,cos,tan,abs,floor,max,min,hypot,acos,sqrt,atan2,sign}=Math, TAU=PI*2;

/* ---------- small helpers ---------- */
export const rng=s=>()=>{s=(s*16807)%2147483647;return s/2147483647};
export const hex=h=>{h=h.replace('#','');return[0,2,4].map(i=>parseInt(h.slice(i,i+2),16))};
const N=(x,y,z)=>{const l=hypot(x,y,z)||1;return[x/l,y/l,z/l]};
const X=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const sst=(a,b,x)=>{x=min(1,max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
/** column-major 4x4: position, xyz euler rotation, scale */
export function M(x=0,y=0,z=0,rx=0,ry=0,rz=0,s=1){const a=cos(rx),b=sin(rx),c=cos(ry),d=sin(ry),e=cos(rz),f=sin(rz),[sx,sy,sz]=typeof s=='number'?[s,s,s]:s;
  return[c*e*sx,(a*f+b*e*d)*sx,(b*f-a*e*d)*sx,0,-c*f*sy,(a*e-b*f*d)*sy,(b*e+a*f*d)*sy,0,d*sz,-b*c*sz,a*c*sz,0,x,y,z,1]}
export const mul=(a,b)=>{const o=new Array(16).fill(0);for(let i=0;i<4;i++)for(let j=0;j<4;j++)for(let k=0;k<4;k++)o[j*4+i]+=a[k*4+i]*b[j*4+k];return o};
// value noise, used for organic shapes and paint
const PM=new Uint8Array(512);{const r=rng(7);for(let i=0;i<256;i++)PM[i]=PM[i+256]=(r()*256)|0}
const h3=(x,y,z)=>PM[(PM[(PM[x&255]+y)&255]+z)&255]/255;
export function noise(x,y,z=0){const i=floor(x),j=floor(y),k=floor(z);let a=x-i,b=y-j,c=z-k;a*=a*(3-2*a);b*=b*(3-2*b);c*=c*(3-2*c);const L=(p,q,t)=>p+(q-p)*t;
  return L(L(L(h3(i,j,k),h3(i+1,j,k),a),L(h3(i,j+1,k),h3(i+1,j+1,k),a),b),L(L(h3(i,j,k+1),h3(i+1,j,k+1),a),L(h3(i,j+1,k+1),h3(i+1,j+1,k+1),a),b),c)}

/* ---------- a piece ---------- */
// p,n: xyz  u: metric uv  c: sRGB albedo + roughness (0-255)  m: metalness, kind, shard, aux (0-255)  h,l: fine and coarse triangles
export class Piece{
  constructor(){this.p=[];this.n=[];this.u=[];this.c=null;this.m=null;this.h=[];this.l=null}
  get nv(){return this.p.length/3}
  v(x,y,z,a,b,c,u,v){this.p.push(x,y,z);this.n.push(a,b,c);this.u.push(u,v);return this.p.length/3-1}
  clone(){const q=new Piece();for(const k of['p','n','u','c','m','h','l'])q[k]=this[k]?this[k].slice():null;return q}
}
const K={ceramic:0,metal:1,wood:2,label:3,cloth:4,iron:5,copper:6,food:7,cut:8,bamboo:9,leaf:10};export{K as KIND};
/** paint: sRGB colour, roughness, metalness, kind; fn(o,x,y,z,nx,ny,nz,u,v) may change o.r .g .b (0-255) .q (rough) .m */
export function paint(P,col,rough=.5,metal=0,kind=0,fn){const n=P.nv,[r,g,b]=Array.isArray(col)?col:hex(col);P.c=new Array(n*4);P.m=new Array(n*4);const o={},cl=x=>max(0,min(255,x+.5))|0;
  for(let i=0;i<n;i++){o.r=r;o.g=g;o.b=b;o.q=rough;o.m=metal;o.k=kind;o.a=0;if(fn)fn(o,P.p[i*3],P.p[i*3+1],P.p[i*3+2],P.n[i*3],P.n[i*3+1],P.n[i*3+2],P.u[i*2],P.u[i*2+1]);
    P.c[i*4]=cl(o.r);P.c[i*4+1]=cl(o.g);P.c[i*4+2]=cl(o.b);P.c[i*4+3]=cl(o.q*255);P.m[i*4]=cl(o.m*255);P.m[i*4+1]=o.k;P.m[i*4+2]=255;P.m[i*4+3]=cl(o.a*255)}return P}
/** background copy: the coarse triangles become the fine ones */
export const thin=P=>{P=P.clone();P.h=(P.l??P.h).slice();return P};
/** transform in place */
export function xf(P,m){const p=P.p,n=P.n,a=[m[0],m[1],m[2]],b=[m[4],m[5],m[6]],c=[m[8],m[9],m[10]],bc=X(b,c),ca=X(c,a),ab=X(a,b),det=a[0]*bc[0]+a[1]*bc[1]+a[2]*bc[2],s=sign(det)||1;
  for(let i=0;i<p.length;i+=3){const x=p[i],y=p[i+1],z=p[i+2];p[i]=m[0]*x+m[4]*y+m[8]*z+m[12];p[i+1]=m[1]*x+m[5]*y+m[9]*z+m[13];p[i+2]=m[2]*x+m[6]*y+m[10]*z+m[14];
    const u=n[i],v=n[i+1],w=n[i+2],q=N((bc[0]*u+ca[0]*v+ab[0]*w)*s,(bc[1]*u+ca[1]*v+ab[1]*w)*s,(bc[2]*u+ca[2]*v+ab[2]*w)*s);n[i]=q[0];n[i+1]=q[1];n[i+2]=q[2]}
  if(s<0)for(const k of['h','l'])if(P[k])for(let i=0;i<P[k].length;i+=3){const t=P[k][i];P[k][i]=P[k][i+1];P[k][i+1]=t}return P}
export const at=(P,...a)=>xf(P.clone(),M(...a));
/** join pieces into one (all painted, or none) */
export function join(...L){L=L.flat(3).filter(Boolean);const o=new Piece(),pt=L[0].c;if(pt){o.c=[];o.m=[]}o.l=[];let b=0;for(const q of L){for(const v of q.p)o.p.push(v);for(const v of q.n)o.n.push(v);for(const v of q.u)o.u.push(v);if(pt){for(const v of q.c)o.c.push(v);for(const v of q.m)o.m.push(v)}for(const i of q.h)o.h.push(i+b);for(const i of q.l??q.h)o.l.push(i+b);b+=q.nv}return o}

/* ---------- lathe with rounded corners ---------- */
/** round the corners of a profile [[r,y,radius?]...] and keep true normals; D = longest straight run */
export function fil(P,F=.03,S=3,D=1e9){const o=[],nm=(a,b)=>{const x=b[0]-a[0],y=b[1]-a[1],l=hypot(x,y)||1;return[y/l,-x/l]},add=(x,y,n,k)=>o.push([x,y,n[0],n[1],k]);
  for(let i=0;i<P.length;i++){const B=P[i];if(!i){add(B[0],B[1],nm(B,P[1]),1);continue}if(i==P.length-1){add(B[0],B[1],nm(P[i-1],B),1);continue}
    const A=P[i-1],C=P[i+1],a=nm(A,B),b=nm(B,C),f=B[2]??F,d=max(-1,min(1,a[0]*b[0]+a[1]*b[1])),g=acos(d);
    if(g<.03||f==-1){add(B[0],B[1],N(a[0]+b[0],a[1]+b[1],0),f==-1&&i%2);continue}if(!f){add(B[0],B[1],a,1);add(B[0],B[1],b,1);continue}
    const la=hypot(B[0]-A[0],B[1]-A[1]),lb=hypot(C[0]-B[0],C[1]-B[1]),h=tan(min(g,3)/2),t=min(f*h,.47*la,.47*lb),r=t/h,s=[B[0]-(B[0]-A[0])/la*t,B[1]-(B[1]-A[1])/la*t];
    const cr=(B[0]-A[0])*(C[1]-B[1])-(B[1]-A[1])*(C[0]-B[0]),w=cr>0?1:-1,cx=s[0]-w*a[0]*r,cy=s[1]-w*a[1]*r,n=max(1,Math.round(S*min(1.6,g/1.2)));
    for(let k=0;k<=n;k++){const e=k/n,q=sin((1-e)*g)/sin(g),u=sin(e*g)/sin(g),m=g>3.1?N(a[0]*(1-e)+b[0]*e,a[1]*(1-e)+b[1]*e,0):[a[0]*q+b[0]*u,a[1]*q+b[1]*u];add(cx+w*m[0]*r,cy+w*m[1]*r,m,k==0||k==n||(n>3&&k==n>>1)?1:0)}}
  const q=[];for(let i=0;i<o.length;i++){if(i){const a=o[i-1],b=o[i],l=hypot(b[0]-a[0],b[1]-a[1]),m=floor(l/D);for(let k=1;k<=m;k++){const t=k/(m+1);const n=N(a[2]+(b[2]-a[2])*t,a[3]+(b[3]-a[3])*t,0);q.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,n[0],n[1],0])}}q.push(o[i])}return q}
/** smooth profile through points (Catmull-Rom), n samples per span */
export function curve(P,n=6){const o=[],g=i=>P[max(0,min(P.length-1,i))];for(let i=0;i<P.length-1;i++)for(let k=0;k<n;k++){const t=k/n,a=g(i-1),b=g(i),c=g(i+1),d=g(i+2),f=j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t);o.push(a.length>2?[f(0),f(1),f(2)]:[max(0,f(0)),f(1),-1])}o.push(P[P.length-1].slice());return o}
/** revolve rounded rows; arc < TAU leaves it open */
export function lathe(R,seg=32,{arc=TAU,a0=0,step}={}){const P=new Piece(),W=seg+1;let s=0;const mr=max(...R.map(r=>r[0]));for(let j=0;j<R.length;j++){const[r,y,a,b]=R[j];if(j)s+=hypot(r-R[j-1][0],y-R[j-1][1]);for(let k=0;k<=seg;k++){const t=a0+arc*k/seg,c=cos(t),d=sin(t);P.v(r*c,y,r*d,a*c,b,a*d,arc*k/seg*mr,s)}}
  const st=step??(seg>=36?3:seg>=16?2:1),keep=R.map((r,j)=>j).filter(j=>R[j][4]||j==0||j==R.length-1);
  const strip=(o,a,b,q)=>{const z0=R[a][0]<1e-5,z1=R[b][0]<1e-5;if(hypot(R[a][0]-R[b][0],R[a][1]-R[b][1])<1e-6)return;for(let k=0;k<seg;k+=q){const e=min(seg,k+q),A=a*W+k,B=a*W+e,C=b*W+e,D=b*W+k;if(!z0)o.push(A,D,B);if(!z1)o.push(B,D,C)}};
  for(let j=0;j<R.length-1;j++)strip(P.h,j,j+1,1);P.l=[];for(let j=0;j<keep.length-1;j++)strip(P.l,keep[j],keep[j+1],st);return P}
/** shorthand: solid of revolution from corners */
export const rev=(pts,seg=32,f=.03,D=.6,S=3)=>lathe(fil(pts,f,S,D),seg);
export const cyl=(r,h,seg=20,f=.02,r2=r)=>rev([[0,0],[r,0],[r2,h],[0,h]],seg,f,1e9,2);

/* ---------- rounded box ---------- */
/** centred box, bevel r with s steps, faces split nx,ny,nz times; skip: string of faces left out, e.g. '-y+z' */
export function box(w,h,d,r=.04,{s=2,nx=1,ny=1,nz=1,skip=''}={}){const P=new Piece(),H=[w/2,h/2,d/2];r=min(r,H[0]*.98,H[1]*.98,H[2]*.98);P.l=[];const I=H.map(q=>q-r),cnt=[nx,ny,nz];
  const line=a=>{const L=[];for(let i=s;i>0;i--)L.push([-I[a]-r*tan(PI/4*i/s),i==s?1:0]);for(let i=0;i<=cnt[a];i++)L.push([-I[a]+2*I[a]*i/cnt[a],i==0||i==cnt[a]||(cnt[a]>3?i%2==0:1)?1:0]);for(let i=1;i<=s;i++)L.push([I[a]+r*tan(PI/4*i/s),i==s?1:0]);return r<1e-6?L.slice(s,L.length-s):L};
  const F=[[0,1,2,1,'+z'],[0,1,2,-1,'-z'],[2,1,0,1,'+x'],[2,1,0,-1,'-x'],[0,2,1,1,'+y'],[0,2,1,-1,'-y']];
  for(const[U,V,W,sg,nm]of F){if(skip.includes(nm))continue;const A=line(U),B=line(V),b0=P.nv,right=U==0&&V==1?sg:U==2&&V==1?-sg:-sg;
    for(const[v]of B)for(const[u]of A){const q=[0,0,0];q[U]=u;q[V]=v;q[W]=H[W]*sg;const c=q.map((x,i)=>max(-I[i],min(I[i],x))),n=r<1e-6?[0,0,0].map((_,i)=>i==W?sg:0):N(q[0]-c[0],q[1]-c[1],q[2]-c[2]);P.v(c[0]+n[0]*r,c[1]+n[1]*r,c[2]+n[2]*r,...n,u,v)}
    const quad=(o,i,k,I2,K2)=>{const a=b0+k*A.length+i,b=b0+k*A.length+I2,c=b0+K2*A.length+I2,e=b0+K2*A.length+i;right>0?o.push(a,b,c,a,c,e):o.push(a,c,b,a,e,c)};
    for(let k=0;k<B.length-1;k++)for(let i=0;i<A.length-1;i++)quad(P.h,i,k,i+1,k+1);const ka=A.map((q,i)=>q[1]?i:-1).filter(i=>i>=0),kb=B.map((q,i)=>q[1]?i:-1).filter(i=>i>=0);for(let k=0;k<kb.length-1;k++)for(let i=0;i<ka.length-1;i++)quad(P.l,ka[i],kb[k],ka[i+1],kb[k+1])}return P}

/* ---------- sweeps, sheets, extrusions ---------- */
/** tube along points; r number or fn(t); e = flattening of the second axis; round ends */
export function tube(Q,r=.05,seg=8,{closed=false,e=1,cap=2,up}={}){const P=new Piece(),n=Q.length,R=typeof r=='function'?r:()=>r,T=[];for(let i=0;i<n;i++){const a=Q[closed?(i+n-1)%n:max(0,i-1)],b=Q[closed?(i+1)%n:min(n-1,i+1)];T.push(N(b[0]-a[0],b[1]-a[1],b[2]-a[2]))}
  let u=up??(abs(T[0][1])>.9?[1,0,0]:[0,1,0]);const rings=[];let s=0;const ring=(c,t,u,rr,nz,s)=>{const w=X(t,u),b=P.nv;for(let k=0;k<=seg;k++){const a=TAU*k/seg,ca=cos(a),sa=sin(a),q=sqrt(max(0,1-nz*nz)),m=N(u[0]*ca*e+w[0]*sa,u[1]*ca*e+w[1]*sa,u[2]*ca*e+w[2]*sa);P.v(c[0]+(u[0]*ca+w[0]*sa*e)*rr,c[1]+(u[1]*ca+w[1]*sa*e)*rr,c[2]+(u[2]*ca+w[2]*sa*e)*rr,m[0]*q+t[0]*nz,m[1]*q+t[1]*nz,m[2]*q+t[2]*nz,a*rr,s)}rings.push(b)};
  for(let i=0;i<n+(closed?1:0);i++){const j=i%n,t=T[j],d=u[0]*t[0]+u[1]*t[1]+u[2]*t[2];u=N(u[0]-t[0]*d,u[1]-t[1]*d,u[2]-t[2]*d);if(i)s+=hypot(...Q[j].map((v,k)=>v-Q[(i-1)%n][k]));const rr=R(i/(n-1));
    if(!closed&&cap&&i==0)for(let k=0;k<=cap;k++){const a=PI/2*(1-k/cap);if(k<cap)ring(Q[0].map((v,q)=>v-t[q]*rr*sin(a)*.8),t,u,max(1e-4,rr*cos(a)),-sin(a),0)}
    ring(Q[j],t,u,rr,0,s);if(!closed&&cap&&i==n-1)for(let k=1;k<=cap;k++){const a=PI/2*k/cap;ring(Q[n-1].map((v,q)=>v+t[q]*rr*sin(a)*.8),t,u,max(1e-4,rr*cos(a)),sin(a),s)}}
  P.l=[];const st=seg>=8?2:1,W=(o,a,b,q)=>{for(let k=0;k<seg;k+=q){const f=min(seg,k+q);o.push(a+k,b+k,a+f,a+f,b+k,b+f)}};for(let i=0;i<rings.length-1;i++)W(P.h,rings[i],rings[i+1],1);for(let i=0;i<rings.length-1;i+=1)W(P.l,rings[i],rings[i+1],st);
  // make sure faces look outward
  {const a=P.h[0],b=P.h[1],c=P.h[2],g=i=>P.p.slice(i*3,i*3+3);let bad=0,tot=0;for(let i=0;i<min(P.h.length,300);i+=3){const A=g(P.h[i]),B=g(P.h[i+1]),C=g(P.h[i+2]),f=X(B.map((v,k)=>v-A[k]),C.map((v,k)=>v-A[k])),m=P.n.slice(P.h[i]*3,P.h[i]*3+3);const d=f[0]*m[0]+f[1]*m[1]+f[2]*m[2];if(abs(d)>1e-12){tot++;if(d<0)bad++}}if(bad>tot/2)for(const o of[P.h,P.l])for(let i=0;i<o.length;i+=3){const t=o[i];o[i]=o[i+1];o[i+1]=t}}return P}
export const ring=(R,r,seg=32,s2=8,arc=TAU,a0=0)=>{const Q=[];const n=arc<TAU-.01?seg+1:seg;for(let i=0;i<n;i++){const a=a0+arc*i/seg;Q.push([R*cos(a),0,R*sin(a)])}return tube(Q,r,s2,{closed:arc>=TAU-.01,up:[0,1,0]})};
/** parametric sheet f(u,v)->[x,y,z]; normals by differences; th = thickness (closed slab) */
export function sheet(nu,nv,f,th=0,su=1,sv=1,cu=false){const P=new Piece(),e=1e-3,W=nu+1;const side=(o,sg)=>{const b=P.nv;for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const u=i/nu,v=j/nv,q=f(u,v),g=(a,b)=>f(cu?a:max(0,min(1,a)),max(0,min(1,b))),a=g(u+e,v),c=g(u-e,v),d=g(u,v+e),h=g(u,v-e),n=N(...X(a.map((x,k)=>x-c[k]),d.map((x,k)=>x-h[k])));P.v(q[0]+n[0]*o,q[1]+n[1]*o,q[2]+n[2]*o,n[0]*sg,n[1]*sg,n[2]*sg,u*su,v*sv)}return b};
  P.l=[];const fill=(o,b,q,fl)=>{for(let j=0;j<nv;j+=q)for(let i=0;i<nu;i+=q){const i2=min(nu,i+q),j2=min(nv,j+q),A=b+j*W+i,B=b+j*W+i2,C=b+j2*W+i2,D=b+j2*W+i;fl?o.push(A,C,B,A,D,C):o.push(A,B,C,A,C,D)}},q=nu>5&&nv>5?2:1;const a=side(th/2,1);fill(P.h,a,1,0);fill(P.l,a,q,0);
  if(th){const b=side(-th/2,-1);fill(P.h,b,1,1);fill(P.l,b,q,1);const rim=[];for(let i=0;i<nu;i++)rim.push([i,0,i+1,0]);for(let j=0;j<nv;j++)rim.push([nu,j,nu,j+1]);for(let i=nu;i>0;i--)rim.push([i,nv,i-1,nv]);for(let j=nv;j>0;j--)rim.push([0,j,0,j-1]);
    for(const[i,j,k,l]of rim){const A=a+j*W+i,B=a+l*W+k,C=b+l*W+k,D=b+j*W+i,g=x=>P.p.slice(x*3,x*3+3),pa=g(A),pb=g(B),pd=g(D),n=N(...X(pd.map((v,z)=>v-pa[z]),pb.map((v,z)=>v-pa[z]))),r=P.nv;for(const x of[A,B,C,D])P.v(...g(x),...n,P.u[x*2],P.u[x*2+1]);P.h.push(r,r+3,r+2,r,r+2,r+1);P.l.push(r,r+3,r+2,r,r+2,r+1)}}return P}
/** extrude a convex or star-shaped outline (counter-clockwise, around c) by depth d along z with a bevel */
export function extr(O,d,b=.02,c){const n=O.length,P=new Piece();c??=[O.reduce((a,q)=>a+q[0],0)/n,O.reduce((a,q)=>a+q[1],0)/n];const nm=O.map((q,i)=>{const a=O[(i+n-1)%n],e=O[(i+1)%n],x=e[0]-a[0],y=e[1]-a[1],l=hypot(x,y)||1;return[y/l,-x/l]}),R=(z,ins,nz)=>{const r=P.nv,k=sqrt(1-nz*nz);for(let i=0;i<=n;i++){const j=i%n;P.v(O[j][0]-nm[j][0]*ins,O[j][1]-nm[j][1]*ins,z,nm[j][0]*k,nm[j][1]*k,nz,O[j][0],O[j][1])}return r};
  const r=[R(-d/2,b,-.72),R(-d/2+b,0,-.3),R(d/2-b,0,.3),R(d/2,b,.72)];for(let k=0;k<3;k++)for(let i=0;i<n;i++){const A=r[k]+i,B=r[k]+i+1,C=r[k+1]+i+1,D=r[k+1]+i;P.h.push(A,B,C,A,C,D)}
  for(const[z,s]of[[-d/2,-1],[d/2,1]]){const m=P.v(c[0],c[1],z,0,0,s,c[0],c[1]),q=P.nv;for(let i=0;i<=n;i++){const j=i%n;P.v(O[j][0]-nm[j][0]*b,O[j][1]-nm[j][1]*b,z,0,0,s,O[j][0],O[j][1])}for(let i=0;i<n;i++)s>0?P.h.push(m,q+i,q+i+1):P.h.push(m,q+i+1,q+i)}return P}
/** push vertices along their normals by f(x,y,z,nx,ny,nz) and rebuild normals (seams stay closed) */
export function displace(P,f){const p=P.p,n=P.n,key=new Map(),id=[];for(let i=0;i<P.nv;i++){const k=[0,1,2].map(j=>Math.round(p[i*3+j]*4096)).join();let g=key.get(k);if(!g)key.set(k,g=[]);g.push(i);id.push(g)}
  const q=p.slice();for(const g of key.values()){let a=0,b=0,c=0;for(const i of g){a+=n[i*3];b+=n[i*3+1];c+=n[i*3+2]}[a,b,c]=N(a,b,c);const i=g[0],d=f(p[i*3],p[i*3+1],p[i*3+2],a,b,c);const D=Array.isArray(d)?d:[a*d,b*d,c*d];for(const i of g)for(let j=0;j<3;j++)q[i*3+j]=p[i*3+j]+D[j]}P.p=q;return renormal(P,id)}
export function renormal(P,id){const p=P.p;if(!id){const key=new Map();id=[];for(let i=0;i<P.nv;i++){const k=[0,1,2].map(j=>Math.round(p[i*3+j]*4096)).join();let g=key.get(k);if(!g)key.set(k,g=[]);g.push(i);id.push(g)}}for(const g of id)g.a=[0,0,0];
  for(let i=0;i<P.h.length;i+=3){const[a,b,c]=[P.h[i],P.h[i+1],P.h[i+2]],g=j=>[p[j*3],p[j*3+1],p[j*3+2]],A=g(a),B=g(b),C=g(c),f=X(B.map((v,k)=>v-A[k]),C.map((v,k)=>v-A[k]));for(const j of[a,b,c])for(let k=0;k<3;k++)id[j].a[k]+=f[k]}for(let i=0;i<P.nv;i++){const m=N(...id[i].a);for(let k=0;k<3;k++)P.n[i*3+k]=m[k]}return P}

/* ---------- slicing by planes a x + b y = d, with closed cuts ---------- */
function split1(P,[a,b,d],kCut){const n=P.nv,s=new Float64Array(n);let lo=0,hi=0;for(let i=0;i<n;i++){s[i]=P.p[i*3]*a+P.p[i*3+1]*b-d;if(s[i]>1e-5)hi=1;else if(s[i]<-1e-5)lo=1;else s[i]=0}if(!lo)return[P,null];if(!hi)return[null,P];
  const S=[new Piece(),new Piece()],mp=[new Int32Array(n).fill(-1),new Int32Array(n).fill(-1)],cut=[new Map(),new Map()],segs=[];for(const o of S){o.c=[];o.m=[]}
  const cp=(k,i)=>{let j=mp[k][i];if(j<0){const o=S[k];j=mp[k][i]=o.v(P.p[i*3],P.p[i*3+1],P.p[i*3+2],P.n[i*3],P.n[i*3+1],P.n[i*3+2],P.u[i*2],P.u[i*2+1]);for(let q=0;q<4;q++){o.c.push(P.c[i*4+q]);o.m.push(P.m[i*4+q])}}return j};
  const mid=(k,i,j)=>{const key=i<j?i*1e6+j:j*1e6+i;let v=cut[k].get(key);if(v===undefined){if(i>j)[i,j]=[j,i];const t=s[i]/(s[i]-s[j]),o=S[k],g=(A,w)=>{const r=[];for(let q=0;q<w;q++)r.push(A[i*w+q]+(A[j*w+q]-A[i*w+q])*t);return r},nn=N(...g(P.n,3));v=o.v(...g(P.p,3),...nn,...g(P.u,2));const c=g(P.c,4);for(let q=0;q<4;q++){o.c.push(Math.round(c[q]));o.m.push(P.m[i*4+q])}cut[k].set(key,v)}return v};
  const run=(I,key)=>{for(const o of S)o[key]=[];for(let t=0;t<I.length;t+=3){const v=[I[t],I[t+1],I[t+2]],q=v.map(i=>s[i]);if(q.every(x=>x>=0)&&q.some(x=>x>0)){S[0][key].push(...v.map(i=>cp(0,i)));continue}if(q.every(x=>x<=0)&&q.some(x=>x<0)){S[1][key].push(...v.map(i=>cp(1,i)));continue}if(q.every(x=>x==0))continue;
      const A=[],B=[],E=[];for(let k=0;k<3;k++){const i=v[k],j=v[(k+1)%3],x=s[i],y=s[j];if(x>=0)A.push(cp(0,i));if(x<=0)B.push(cp(1,i));if(x==0)E.push([P.p[i*3],P.p[i*3+1],P.p[i*3+2],1]);if(x*y<0){const m=mid(0,i,j);A.push(m);B.push(mid(1,i,j));E.push([S[0].p[m*3],S[0].p[m*3+1],S[0].p[m*3+2],x>0?0:2])}}
      for(const[Q,o]of[[A,S[0]],[B,S[1]]])for(let k=1;k<Q.length-1;k++)o[key].push(Q[0],Q[k],Q[k+1]);
      if(key=='h'&&E.length==2){let[e,f]=E;/* walk so that the solid stays on the left of the cut */const out=e[3]==0||f[3]==2;segs.push(out?[e,f]:[f,e])}}};
  run(P.h,'h');run(P.l??P.h,'l');if(kCut)close(S,segs,[a,b,d],kCut);return S}
function close(S,segs,[a,b],kind){ // chain the cut edges into loops, nest holes, fill with triangles
  const T=[-b,a,0],pt=q=>[q[0]*T[0]+q[1]*T[1],q[2]],k=q=>Math.round(q[0]*2e3)+','+Math.round(q[1]*2e3)+','+Math.round(q[2]*2e3),next=new Map();for(const[e,f]of segs){const i=k(e);if(i==k(f))continue;let l=next.get(i);if(!l)next.set(i,l=[]);l.push(f)}
  const loops=[];for(const[e]of segs){let i=k(e),l=next.get(i);if(!l?.length)continue;const o=[e];let c=l.pop(),g=0;while(k(c)!=i&&g++<4e3){o.push(c);const m=next.get(k(c));if(!m?.length){c=null;break}c=m.pop()}if(c&&o.length>2)loops.push(o)}
  const ar=L=>{let s=0;for(let i=0;i<L.length;i++){const[x,y]=pt(L[i]),[u,v]=pt(L[(i+1)%L.length]);s+=x*v-u*y}return s/2},ins=(p,L)=>{let c=0;for(let i=0,j=L.length-1;i<L.length;j=i++){const[x,y]=pt(L[i]),[u,v]=pt(L[j]);if(y>p[1]!=v>p[1]&&p[0]<(u-x)*(p[1]-y)/(v-y)+x)c^=1}return c};
  const L=loops.map(q=>({q,a:ar(q)})).filter(o=>abs(o.a)>1e-5).sort((x,y)=>abs(y.a)-abs(x.a));L.forEach((o,i)=>{o.dep=0;o.par=null;for(let j=0;j<i;j++)if(ins(pt(o.q[0]),L[j].q)){o.dep++;o.par=L[j]}});
  for(const o of L){if(o.dep%2)continue;let ring=o.a>0?o.q:o.q.slice().reverse();for(const h of L)if(h.par===o&&h.dep%2)ring=bridge(ring,h.a<0?h.q:h.q.slice().reverse(),pt);const tri=ear(ring.map(pt));
    for(const sd of[0,1]){const P=S[sd],nx=sd?a:-a,ny=sd?b:-b,b0=P.nv;for(const q of ring){P.v(q[0],q[1],q[2],nx,ny,0,...pt(q));P.c.push(120,116,110,110);P.m.push(200,kind,255,0)}
      // the kept side sees the cut from outside: T x z = (a,b,0) direction
      for(let i=0;i<tri.length;i+=3){const t=[tri[i]+b0,tri[i+1]+b0,tri[i+2]+b0];const f=sd?t:[t[0],t[2],t[1]];P.h.push(...f);P.l.push(...f)}}}}
function bridge(O,H,pt){let bi=0,bj=0,bd=1e9;for(let i=0;i<O.length;i++)for(let j=0;j<H.length;j++){const[x,y]=pt(O[i]),[u,v]=pt(H[j]),d=hypot(x-u,y-v);if(d<bd){bd=d;bi=i;bj=j}}return[...O.slice(0,bi+1),...H.slice(bj),...H.slice(0,bj+1),...O.slice(bi)]}
function ear(P){const n=P.length,V=[...Array(n).keys()],o=[],A=(a,b,c)=>(P[b][0]-P[a][0])*(P[c][1]-P[a][1])-(P[b][1]-P[a][1])*(P[c][0]-P[a][0]);let g=0,i=0;while(V.length>3&&g++<n*n+99){const m=V.length;let hit=0;for(let k=0;k<m;k++){const a=V[(i+k+m-1)%m],b=V[(i+k)%m],c=V[(i+k+1)%m];if(A(a,b,c)<=1e-12)continue;let ok=1;for(const v of V){if(v==a||v==b||v==c)continue;if(hypot(P[v][0]-P[a][0],P[v][1]-P[a][1])<1e-7||hypot(P[v][0]-P[b][0],P[v][1]-P[b][1])<1e-7||hypot(P[v][0]-P[c][0],P[v][1]-P[c][1])<1e-7)continue;if(A(a,b,v)>=0&&A(b,c,v)>=0&&A(c,a,v)>=0){ok=0;break}}if(ok){o.push(a,b,c);V.splice((i+k)%m,1);i=(i+k)%max(1,V.length);hit=1;break}}if(!hit)break}if(V.length==3)o.push(...V);return o}
/** cut a painted piece along all planes; returns [[shardId, piece]...] */
export function shatter(P,planes,ids,kCut){let L=[[0,P]];planes.forEach((pl,k)=>{const o=[];for(const[id,q]of L){const[a,b]=split1(q,pl,kCut);if(a&&a.nv)o.push([id|1<<k,a]);if(b&&b.nv)o.push([id,b])}L=o});return L.map(([i,q])=>{const id=ids(i);for(let j=2;j<q.m.length;j+=4)q.m[j]=id;return[id,q]})}

/* ---------- collector: merges pieces per material and hands out light-bake slots ---------- */
export class Bag{
  /** off: does a piece in this box ([x0,x1,y0,y1]) that never breaks belong to the walls and the ceiling? Those get number 13 and can leave together */
  constructor(planes,ids,off){this.b={};this.planes=planes;this.ids=ids;this.off=off;this.slots=0;this.inst=[]}
  box(P){let a=1e9,b=-1e9,c=1e9,d=-1e9;for(let i=0;i<P.p.length;i+=3){a=min(a,P.p[i]);b=max(b,P.p[i]);c=min(c,P.p[i+1]);d=max(d,P.p[i+1])}return[a,b,c,d]}
  /** add piece to bucket k; o.cut: slice it for the shatter, o.whole: ride along with the shard under its centre */
  add(k,P,m,o={}){P=m?xf(P.clone(),m):P.clone();if(!P.c)throw Error('unpainted piece in '+k);if(o.cut)for(const[,q]of shatter(P,this.planes,this.ids,o.kind??K.cut))(this.b[k]??=[]).push(q);
    else{if(o.whole){const id=this.shardAt(...this.mid(P));for(let j=2;j<P.m.length;j+=4)P.m[j]=id}else if(this.off?.(this.box(P)))for(let j=2;j<P.m.length;j+=4)P.m[j]=13;(this.b[k]??=[]).push(P)}return this}
  mid(P){let a=1e9,b=-1e9,c=1e9,d=-1e9;for(let i=0;i<P.p.length;i+=3){a=min(a,P.p[i]);b=max(b,P.p[i]);c=min(c,P.p[i+1]);d=max(d,P.p[i+1])}return[(a+b)/2,(c+d)/2]}
  shardAt(x,y){let i=0;this.planes.forEach(([a,b,d],k)=>{if(a*x+b*y>d)i|=1<<k});return this.ids(i)}
  /** instanced set: list of [matrix, tint hex or null]; whole: each copy rides its shard */
  many(k,P,list,o={}){this.inst.push({k,P:P.clone(),list,o,sh:list.map(([m])=>o.whole?this.shardAt(m[12],m[13]):this.off?.([m[12],m[12],m[13],m[13]])?13:255)});return this}
  /** flatten to typed arrays */
  done(){const out={};for(const k in this.b){const L=this.b[k];let nv=0,nh=0,nl=0;for(const q of L){nv+=q.nv;nh+=q.h.length;nl+=(q.l??q.h).length}const g={p:new Float32Array(nv*3),n:new Float32Array(nv*3),u:new Float32Array(nv*2),c:new Uint8Array(nv*4),m:new Uint8Array(nv*4),b:new Float32Array(nv),i:new Uint32Array(nh+nl),nh,nl,nv,base:this.slots};let v=0,h=0,l=nh;
      for(const q of L){g.p.set(q.p,v*3);g.n.set(q.n,v*3);g.u.set(q.u,v*2);g.c.set(q.c,v*4);g.m.set(q.m,v*4);for(const i of q.h)g.i[h++]=i+v;for(const i of q.l??q.h)g.i[l++]=i+v;v+=q.nv}for(let i=0;i<nv;i++)g.b[i]=this.slots+i;this.slots+=nv;out[k]=g}
    const inst=this.inst.map(({k,P,list,sh,o})=>{const nv=P.nv,lo=P.l??P.h,g={k,o,list,sh,p:new Float32Array(P.p),n:new Float32Array(P.n),u:new Float32Array(P.u),c:new Uint8Array(P.c),m:new Uint8Array(P.m),b:new Float32Array(nv),i:new Uint32Array([...P.h,...lo]),nh:P.h.length,nl:lo.length,nv,base:list.map((_,i)=>this.slots+i*nv)};for(let i=0;i<nv;i++)g.b[i]=i;this.slots+=nv*list.length;return g});return{merged:out,inst,slots:this.slots}}
}
