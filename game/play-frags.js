// Offcuts: small rigid bodies that slide off along the cut, tumble, land flat, get pushed by the block, slip off the rim
// into the water, and are sliced again when another slash comes through them.
import * as THREE from 'three';
import {TD,area,bounds,clearance} from './play-poly.js';
import {prism,slice,weigh,solidGeometry} from './play-solid.js';
const {min,max,abs,hypot,cos,sin,ceil,random}=Math, clamp=(v,a,b)=>v<a?a:v>b?b:v;
const G=30, STEP=1/240, ITER=7, RIM=2.6, MOST=32, SURF=-.8;

// contact points are pooled so a busy board does not feed the garbage collector
const pool=[];let used=0;const contact=()=>pool[used]||(pool[used]={r:new Float64Array(3),n:new Float64Array(3),t:new Float64Array(3),b:new Float64Array(3)});

const A=new Float64Array(9),ad=(R,r,c)=>A[r*3]*R[c*3]+A[r*3+1]*R[c*3+1]+A[r*3+2]*R[c*3+2];

class Piece{
  constructor(s,m,P,q,v,w){this.s=s;this.m=1/m.vol;this.vol=m.vol;this.i0=m.inv;this.r=m.r;this.ri=m.ri;this.P=P;this.q=q;this.v=v;this.w=w;this.R=new Float64Array(9);this.I=new Float64Array(6);this.pts=new Float64Array(s.p.length*3);
    this.still=0;this.wet=0;this.hits=0;this.age=0;this.fade=0;this.gone=false;this.place()}
  /** orientation matrix, world inertia and world corner offsets */
  place(){const{x,y,z,w}=this.q,R=this.R;R[0]=1-2*(y*y+z*z);R[1]=2*(x*y-w*z);R[2]=2*(x*z+w*y);R[3]=2*(x*y+w*z);R[4]=1-2*(x*x+z*z);R[5]=2*(y*z-w*x);R[6]=2*(x*z-w*y);R[7]=2*(y*z+w*x);R[8]=1-2*(x*x+y*y);
    const i=this.i0,I=this.I;for(let r=0;r<3;r++){const a=R[r*3],b=R[r*3+1],c=R[r*3+2];A[r*3]=a*i[0]+b*i[3]+c*i[4];A[r*3+1]=a*i[3]+b*i[1]+c*i[5];A[r*3+2]=a*i[4]+b*i[5]+c*i[2]}
    I[0]=ad(R,0,0);I[1]=ad(R,1,1);I[2]=ad(R,2,2);I[3]=ad(R,0,1);I[4]=ad(R,0,2);I[5]=ad(R,1,2);
    const p=this.s.p,o=this.pts;for(let k=0;k<p.length;k++){const[a,b,c]=p[k];o[k*3]=R[0]*a+R[1]*b+R[2]*c;o[k*3+1]=R[3]*a+R[4]*b+R[5]*c;o[k*3+2]=R[6]*a+R[7]*b+R[8]*c}}
  spin(h){const q=this.q,w=this.w,s=.5*h;q.set(q.x+s*(w.x*q.w+w.y*q.z-w.z*q.y),q.y+s*(w.y*q.w+w.z*q.x-w.x*q.z),q.z+s*(w.z*q.w+w.x*q.y-w.y*q.x),q.w-s*(w.x*q.x+w.y*q.y+w.z*q.z)).normalize()}
  /** impulse j along n at offset r */
  push(r,n,j){const v=this.v,w=this.w,I=this.I,m=this.m*j,a=(r[1]*n[2]-r[2]*n[1])*j,b=(r[2]*n[0]-r[0]*n[2])*j,c=(r[0]*n[1]-r[1]*n[0])*j;v.x+=n[0]*m;v.y+=n[1]*m;v.z+=n[2]*m;w.x+=I[0]*a+I[3]*b+I[4]*c;w.y+=I[3]*a+I[1]*b+I[5]*c;w.z+=I[4]*a+I[5]*b+I[2]*c}
  weight(r,n){const I=this.I,a=r[1]*n[2]-r[2]*n[1],b=r[2]*n[0]-r[0]*n[2],c=r[0]*n[1]-r[1]*n[0];return 1/(this.m+a*(I[0]*a+I[3]*b+I[4]*c)+b*(I[3]*a+I[1]*b+I[5]*c)+c*(I[4]*a+I[5]*b+I[2]*c))}
  speed(r,n){const v=this.v,w=this.w;return(v.x+w.y*r[2]-w.z*r[1])*n[0]+(v.y+w.z*r[0]-w.x*r[2])*n[1]+(v.z+w.x*r[1]-w.y*r[0])*n[2]}
}

export class Frags{
  /** onHit(kind, position, speed, piece): kind is 'board', 'water' or 'slice' */
  constructor(scene,mat,onHit){this.s=scene;this.m=mat;this.l=[];this.onHit=onHit;this.C=[]}
  clear(){for(const f of this.l)this.drop(f);this.l=[]}
  drop(f){this.s.remove(f.mesh);f.mesh.geometry.dispose();f.gone=true}
  /** a prism from polygon poly (its own coordinates), standing at (x,y,z), moving at v, turning at w */
  add(poly,x,y,z,v=[0,0,0],w=[0,0,0]){if(area(poly)<.0035)return null;const s=prism(poly,TD);return s&&this.solid(s,new THREE.Vector3(x,y,z),new THREE.Quaternion(),new THREE.Vector3(...v),new THREE.Vector3(...w))}
  solid(s,P,q,v,w){const m=weigh(s);if(!m||m.vol<.0025)return null;const c=new THREE.Vector3(...m.c).applyQuaternion(q);P.add(c);v.x+=w.y*c.z-w.z*c.y;v.y+=w.z*c.x-w.x*c.z;v.z+=w.x*c.y-w.y*c.x;
    const f=new Piece(s,m,P,q,v,w),mesh=f.mesh=new THREE.Mesh(solidGeometry(s),this.m);mesh.castShadow=mesh.receiveShadow=true;mesh.position.copy(P);mesh.quaternion.copy(q);this.s.add(mesh);this.l.push(f);
    if(this.l.length>MOST){let b=null,k=-1;for(const o of this.l){if(o.fade)continue;const u=(o.still>.3?2:0)+o.P.z*.1-o.vol*4;if(o!==f&&(b===null||u>k)){k=u;b=o}}if(b)b.fade=.001}
    return f}
  /** height of whatever lies under x: the board, the steel rim beside it, the counter; the channel is open water */
  ground(x){const a=abs(x);return a<RIM?0:x<-2.95&&x>-5.8?-3:x<0&&x>-3.05?-.5:-.7}

  /** Slashes [{x,th}] sweep from zA to zB: cut every piece they meet. */
  slash(lines,zA,zB){const lo=min(zA,zB),hi=max(zA,zB);for(const f of[...this.l]){if(f.gone||f.fade||f.P.z<lo||f.P.z>=hi||f.P.y<-.35||f.vol<.022)continue;
      let L=[f];for(const l of lines){const n=[cos(l.th),-sin(l.th),0],d=l.x*n[0];if(abs(f.P.x*n[0]+f.P.y*n[1]-d)>f.r)continue;L=L.flatMap(g=>this.split(g,n,d)||[g])}}}
  split(f,n,d){let a=1e9,b=-1e9;const o=f.pts,P=f.P,e=P.x*n[0]+P.y*n[1]-d;for(let k=0;k<o.length;k+=3){const s=o[k]*n[0]+o[k+1]*n[1]+e;if(s<a)a=s;if(s>b)b=s}if(a>-.035||b<.035)return null;
    const R=f.R,nl=[R[0]*n[0]+R[3]*n[1],R[1]*n[0]+R[4]*n[1],R[2]*n[0]+R[5]*n[1]],parts=slice(f.s,nl,-e);if(!parts[0]||!parts[1])return null;
    this.drop(f);this.l.splice(this.l.indexOf(f),1);const out=[],up=f.P.y<.6?1:.4;
    parts.forEach((s,k)=>{const g=k?-1:1,j=.5+random()*.7,p=this.solid(s,P.clone(),f.q.clone(),f.v.clone().add(new THREE.Vector3(n[0]*g*j,.5*up+random()*.9*up,(random()-.5)*.5)),f.w.clone().add(new THREE.Vector3((random()-.5)*1.4,(random()-.5)*1.6,-g*n[0]*(.6+random()*1.2))));if(p){p.wet=f.wet;out.push(p)}});
    this.onHit?.('slice',P,1,f);return out}

  /** block: {outline (world polygon), z, vx}. The standing block shoves pieces out of its way. */
  update(dt,camZ,block){for(let i=this.l.length-1;i>=0;i--){const f=this.l[i];f.age+=dt;if(f.fade){f.fade+=dt*4;const k=max(.001,1-f.fade);f.mesh.scale.setScalar(k)}
      if(f.fade>=1||f.P.z>camZ+2.6||f.P.y<-9||abs(f.P.x)>16){this.drop(f);this.l.splice(i,1)}}
    if(!(dt>0)||!this.l.length)return;const n=max(1,ceil(dt/STEP-1e-6)),h=dt/n;let B=null;if(block){const b=bounds(block.outline);B={...block,b,z0:block.z-TD/2,z1:block.z+TD/2}}
    for(let k=0;k<n;k++)this.step(h,B);
    for(const f of this.l){f.mesh.position.copy(f.P);f.mesh.quaternion.copy(f.q)}}

  step(h,B){used=0;const C=this.C;C.length=0;const L=this.l;
    for(const f of L){const near=B&&abs(f.P.z-B.z)<f.r+TD/2&&f.P.x+f.r>B.b[0]&&f.P.x-f.r<B.b[2]&&f.P.y-f.r<B.b[3];if(near&&(abs(B.vx)>.3||f.P.z<B.z))f.still=0;if(f.still>.45)continue;
      f.v.y-=G*h;const sink=1-.35*h;f.v.multiplyScalar(sink);f.w.multiplyScalar(1-.9*h);let s=f.w.length();if(s>20)f.w.multiplyScalar(20/s);s=f.v.length();if(s>11)f.v.multiplyScalar(11/s);
      if(f.P.x<-2.9&&f.P.x>-5.9&&f.P.y-f.r<SURF)this.float(f,h);else this.touch(f,near?B:null,h)}
    for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++)this.apart(L[i],L[j]);
    for(let it=0;it<ITER;it++)for(const c of C){const f=c.f;let v=f.speed(c.r,c.n)-c.vn,j=-(v-c.go)*c.kn,o=c.jn;c.jn=max(0,o+j);f.push(c.r,c.n,c.jn-o);
        const m=c.mu*c.jn;v=f.speed(c.r,c.t)-c.vt;o=c.jt;c.jt=clamp(o-v*c.kt,-m,m);f.push(c.r,c.t,c.jt-o);v=f.speed(c.r,c.b);o=c.jb;c.jb=clamp(o-v*c.kb,-m,m);f.push(c.r,c.b,c.jb-o)}
    for(const f of L){if(f.still>.45)continue;f.P.addScaledVector(f.v,h);f.spin(h);f.place();if(!f.wet&&f.v.lengthSq()<.02&&f.w.lengthSq()<.03&&f.age>.15){f.still+=h;if(f.still>.45){f.v.set(0,0,0);f.w.set(0,0,0)}}else f.still=0}}

  /** note a contact at offset (x,y,z) with normal (a,b,c), `deep` inside; the other side moves at vx along x */
  meet(f,x,y,z,a,b,c,deep,mu,vx,h){const q=contact();used++;q.f=f;q.r[0]=x;q.r[1]=y;q.r[2]=z;q.n[0]=a;q.n[1]=b;q.n[2]=c;
    // tangents: one across x-y, one the rest of the way round
    if(abs(c)<.8){const l=hypot(a,b);q.t[0]=b/l;q.t[1]=-a/l;q.t[2]=0}else{q.t[0]=1;q.t[1]=0;q.t[2]=0}
    q.b[0]=q.n[1]*q.t[2]-q.n[2]*q.t[1];q.b[1]=q.n[2]*q.t[0]-q.n[0]*q.t[2];q.b[2]=q.n[0]*q.t[1]-q.n[1]*q.t[0];
    q.vn=vx*a;q.vt=vx*q.t[0];q.kn=f.weight(q.r,q.n);q.kt=f.weight(q.r,q.t);q.kb=f.weight(q.r,q.b);q.mu=mu;q.jn=q.jt=q.jb=0;
    const v=f.speed(q.r,q.n)-q.vn;q.go=max(deep>.006?min(2.2,(deep-.006)*.22/h):0,v<-1.6?-v*.14:0);this.C.push(q);return v}
  touch(f,B,h){const o=f.pts,P=f.P,on=abs(P.x)<RIM;let down=0;
    for(let k=0;k<o.length;k+=3){const x=o[k],y=o[k+1],z=o[k+2],X=P.x+x,Y=P.y+y,g=this.ground(X),d=g-Y;
      if(d>-.004&&d<.5&&(g<0||abs(X)<RIM)){const v=this.meet(f,x,y,z,0,1,0,max(0,d),.38,0,h);if(v<down)down=v}}
    // the board's own edges, for pieces hanging over: clip the edge line by the solid and lift both ends of what is inside
    if(abs(abs(P.x)-RIM)<f.r&&P.y>-f.r&&P.y<f.r){const e=P.x>0?RIM:-RIM,R=f.R;let lo=-1e9,hi=1e9,best=-1e9,N=null;const ex=e-P.x,ey=-P.y;
      for(const l of f.s.f){const n=l.n,a=R[0]*n[0]+R[1]*n[1]+R[2]*n[2],b=R[3]*n[0]+R[4]*n[1]+R[5]*n[2],c=R[6]*n[0]+R[7]*n[1]+R[8]*n[2],p=f.s.p[l.v[0]],D=n[0]*p[0]+n[1]*p[1]+n[2]*p[2],s=D-a*ex-b*ey;
        if(abs(c)<1e-6){if(s<0){lo=1;hi=0;break}}else if(c>0)hi=min(hi,s/c);else lo=max(lo,s/c);l.w0=a;l.w1=b;l.w2=c;l.w3=s}
      if(hi>lo){const m=(lo+hi)/2;for(const l of f.s.f){const depth=l.w3-l.w2*m;if(-depth>best){best=-depth;N=l}}
        if(N&&-best<.35){const a=-N.w0,b=-N.w1,l=hypot(a,b);if(l>.3&&b>-.2)for(const z of[lo+(hi-lo)*.05,hi-(hi-lo)*.05])this.meet(f,ex,ey,z,a/l,b/l,0,-best,.22,0,h)}}}
    // the block
    if(B){const O=B.outline,n=O.length,p=f.s.p.length;for(let k=0;k<p*3;k+=3){const X=P.x+o[k],Y=P.y+o[k+1],Z=P.z+o[k+2];if(Z<B.z0||Z>B.z1||X<B.b[0]||X>B.b[2]||Y>B.b[3])continue;
        let d=1e9,a=0,b=0;for(let i=0;i<n;i++){const u=O[i],v=O[(i+1)%n],dx=v[0]-u[0],dy=v[1]-u[1],l=hypot(dx,dy);if(l<1e-6)continue;const nx=dy/l,ny=-dx/l,s=(u[0]-X)*nx+(u[1]-Y)*ny;if(s<-.004){d=-1;break}if(ny<-.9)continue;if(s<d){d=s;a=nx;b=ny}}
        if(d>=-.004&&d<.6)this.meet(f,o[k],o[k+1],o[k+2],a,b,0,max(0,d),.16,B.vx,h)}
      // a long piece can lie across the block's path without a corner inside it: use its middle
      const w=B.b[2]-B.b[0],dx=P.x-(B.b[0]+B.b[2])/2,q=w/2+f.ri*.7-abs(dx);if(q>0&&P.y<B.b[3]&&abs(P.z-B.z)<TD/2+f.ri*.5)this.meet(f,-Math.sign(dx||1)*f.ri*.7,0,0,Math.sign(dx||1),0,0,min(q,.4),.1,B.vx,h)}
    if(down<-2.4&&f.hits<4){f.hits++;this.onHit?.('board',P,-down,f)}}
  /** water carries a piece at its surface, slows it, and lets it drift */
  float(f,h){if(!f.wet){f.wet=1;this.onHit?.('water',f.P,abs(f.v.y),f)}const o=f.pts,N=o.length/3;for(let k=0;k<o.length;k+=3){const d=SURF-(f.P.y+o[k+1]);if(d>0){const c=contact();c.r[0]=o[k];c.r[1]=o[k+1];c.r[2]=o[k+2];c.n[0]=0;c.n[1]=1;c.n[2]=0;f.push(c.r,c.n,f.vol*G*1.45*h*min(1,d/.34)/N)}}
    const a=1-3.2*h,b=1-3.6*h;f.v.multiplyScalar(a);f.w.multiplyScalar(b);f.v.z+=.12*h;const r=f.ri*.9;if(f.P.x>-3.04-r)f.v.x-=(f.P.x+3.04+r)*40*h;if(f.P.x<-5.7+r)f.v.x+=(-5.7+r-f.P.x)*40*h}
  /** pieces keep a little out of each other */
  apart(a,b){if(a.still>.45&&b.still>.45)return;const dx=a.P.x-b.P.x,dy=a.P.y-b.P.y,dz=a.P.z-b.P.z,R=(a.ri+b.ri)*.92,d2=dx*dx+dy*dy+dz*dz;if(d2>=R*R||d2<1e-8)return;
    const d=Math.sqrt(d2),x=dx/d,y=dy/d*.35,z=dz/d,v=(a.v.x-b.v.x)*x+(a.v.y-b.v.y)*y+(a.v.z-b.v.z)*z,j=max(0,min(1.5,(R-d)*9)-v);if(j<=0)return;const M=a.m+b.m,p=j*a.m/M,q=j*b.m/M;
    a.v.x+=x*p;a.v.y+=y*p;a.v.z+=z*p;b.v.x-=x*q;b.v.y-=y*q;b.v.z-=z*q;if(j>.25){if(a.still)a.still=0;if(b.still)b.still=0}}
}
