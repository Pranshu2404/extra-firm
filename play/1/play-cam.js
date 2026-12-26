// Cameras. Every shot is framed by where things must land on the screen, worked out from the chef's real measurements,
// so it holds on any aspect ratio and survives changes to the model.
import * as THREE from 'three';
const {min,max,abs,sin,cos,tan,atan,atan2,PI,exp,sqrt,hypot}=Math, V=(x,y,z)=>new THREE.Vector3(x,y,z);
export const clamp=(v,a,b)=>min(b,max(a,v)), lerp=(a,b,t)=>a+(b-a)*t, ss=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)}, ex=(r,dt)=>1-exp(-r*dt);
const DEG=PI/180, CZ=-33.2, EU=new THREE.Euler();
/** how far each of the cast reaches up and to the sides, resting */
const TALL={taro:[12.0,5.0],pip:[12.35,4.3],daichi:[12.0,5.7],ume:[12.0,4.5],bruno:[12.4,6.3],kiln:[13.35,6.2],julien:[14.25,5.4]};
/** cheap smooth noise in -1..1 for handheld movement and shake */
const wob=(t,s)=>(sin(t*1.0+s*7.1)+sin(t*2.17+s*3.7)*.6+sin(t*4.03+s*1.3)*.3)/1.9;

export class Cameras{
  constructor(cam,calm){this.c=cam;this.calm=calm;this.x=0;this.roll=0;this.fovk=0;this.off=[0,0];this.t=V(0,0,0);this.up=V(0,1,0);this.f={d:9,r:.3,a:.6};this.w=1;this.h=1;this.kick=V(0,0,0);this.kv=V(0,0,0);this.snap=true;this.safe={t:.33,b:.75,l:.46};this.fz=this.fy=0;this.open=0}
  size(w,h){this.w=w;this.h=h;this.a=w/h;this.poster=null}
  /** 0 on a phone held upright, 1 on anything clearly wider than tall */
  get wide(){return ss(.75,1.4,this.a)}
  measure(chef){ // where his face really is, relative to the group that carries him
    // the crown of the head is known; the rest is measured on the body as it stands
    chef.group.updateMatrixWorld(true);{const g=chef.group.position,hat=chef.hat;this.hatTop=V(0,1.33,0);this.poster=null;const head=chef.by.head.b.getWorldPosition(V(0,0,0)),lump=chef.lump.getWorldPosition(V(0,0,0)),ht=hat.localToWorld(this.hatTop.clone());this.face={y:lump.y-g.y,z:lump.z-g.z,neck:head.y-g.y,hat:ht.y-g.y,hz:head.z-g.z};this.chef=chef;return this}}
  /** From depth z, find [x, yaw, pitch, lens, height] that puts three points at given places of the picture (0..1 from the
   *  top left; the third point's x is free). Newton's method; it takes a handful of steps. */
  solve(z,P,at,v){const N=5,E=v=>{const o=[];P.forEach((q,i)=>{const dx=q[0]-v[0],dy=q[1]-v[4],dz=q[2]-z,s=sin(v[1]),c=cos(v[1]),h=dx*s-dz*c,e=dx*c+dz*s,d=max(.05,h*cos(v[2])+dy*sin(v[2]));if(i<2)o.push((1+e/(d*v[3]*this.a))/2-at[i][0]);o.push((1-(dy*cos(v[2])-h*sin(v[2]))/(d*v[3]))/2-at[i][1])});return o};
    for(let k=0;k<60;k++){const e=E(v);if(hypot(...e)<1e-5)return v;const M=e.map(x=>[0,0,0,0,0,-x]);for(let j=0;j<N;j++){const w=[...v];w[j]+=1e-4;const f=E(w);for(let i=0;i<N;i++)M[i][j]=(f[i]-e[i])/1e-4}
      for(let i=0;i<N;i++){let p=i;for(let r=i;r<N;r++)if(abs(M[r][i])>abs(M[p][i]))p=r;[M[i],M[p]]=[M[p],M[i]];const d=M[i][i]||1e-9;for(let r=0;r<N;r++)if(r!=i){const f=M[r][i]/d;for(let c=i;c<=N;c++)M[r][c]-=f*M[i][c]}}
      const st=M.map((r,i)=>r[N]/(r[i]||1e-9)),n=max(1,abs(st[0]),abs(st[1])/.2,abs(st[2])/.2,abs(st[3])/.12,abs(st[4])/.5);v=v.map((x,i)=>x+st[i]/n);v[3]=clamp(v[3],.12,1.2)}
    return null}
  /** Looking straight down the board from (y,z): pitch and lens that put A at height a and B at height b of the picture. */
  span(y,z,A,a,B,b){const u=atan2(A.y-y,z-A.z),v=atan2(B.y-y,z-B.z),na=1-2*a,nb=1-2*b;let lo=v,hi=u;for(let i=0;i<40;i++){const m=(lo+hi)/2;tan(u-m)*nb-tan(v-m)*na<0?lo=m:hi=m}const p=(lo+hi)/2;return{pitch:p,t:tan(u-p)/na}}
  focus(d,r,a){this.f.d=d;this.f.r=r;this.f.a=a}
  aim(p,t,fov,roll=0){const c=this.c;c.position.copy(p);c.fov=fov;c.up.set(sin(roll),cos(roll),0);c.lookAt(t);c.up.set(0,1,0)}
  /** half the view height at distance 1 that the running view needs on this screen */
  lens(){const f=clamp(lerp(.34,.2,(this.a-.42)/.14),.2,.34),t=max(.477,min(.62,(2.67-2.05*f)/(9.2*max(.36,this.a))));return{f,t}}
  /** units per css pixel in the block's plane, for dragging */
  perPixel(){return 2*this.lens().t*(1+.22*this.open)*9.7/this.h}
  /** The run: horizon 41% down, block's foot 88% down, the block about a sixth of the screen high.
   *  open 0..1: there is more to see (Julien's shrine). The lens gets wider and looks up, and the foot of the block stays where it is */
  play(dt,S,z){const{f,t}=this.lens(),c=this.c;this.x+=(S.x*f-this.x)*(this.snap?1:ex(7,dt));this.roll+=(-S.vx*.0026-this.roll)*ex(6,dt);this.snap=false;const b=this.calm?.3:1,s=S.t;
    c.position.set(this.x+b*.045*wob(s*.55,1),4.12+b*.035*wob(s*.7,2),z+9.7);const o=this.open,T=t*(1+.22*o),foot=-atan(4.12/9.7),up=o?foot-atan(tan(foot+atan(.18*t))/t*T*(1-.015*o)):-atan(.18*t);c.rotation.set(up+b*.0018*wob(s*.6,3),this.x*-.010,this.roll+b*.0016*wob(s*.5,4));c.fov=2*atan(T)/DEG;this.focus(9.2,.55,.5)}
  /** The other side of the board: in front of the block, which comes at you. It is met closer and closer as it gets here.
   *  intro 0..1: nose to nose first, then back to a working distance; end: seconds since it fell apart */
  cook(dt,S,z,o={}){const c=this.c,k=clamp(S.d/300,0,1),t=max(.50,this.lens().t*1.02),b=this.calm?.3:1,s=S.t,i=ss(0,1,o.intro??1),e=o.end?ss(0,1.3,o.end):0;if(!o.hold){this.x+=(S.x*lerp(.34,.24,k)-this.x)*(this.snap?1:ex(3.2,dt));this.roll+=(S.vx*.0012-this.roll)*ex(5,dt)}this.snap=false;
    const D=lerp(3.7,lerp(9.9,7.9,k),i)-e*2.2,y=lerp(1.7,4.3,i)-e*.7,p=atan2(y-.85,D)-atan(lerp(.02,.20,i)*t);c.position.set(this.x+b*.05*wob(s*.5,1),y+b*.04*wob(s*.62,2),z-D);this.t.set(-p+b*.002*wob(s*.6,3),PI,-this.roll+b*.002*wob(s*.5,4));c.quaternion.setFromEuler(EU.set(this.t.x,this.t.y,this.t.z,'YXZ'));c.fov=2*atan(t)/DEG;this.focus(hypot(D-.5,y-.8),.40,.44)}
  /** Poster. Upright: his face looks out between the title and the top of the block. Wide: both on the right of the text.
   *  safe: where the page leaves room (t: below the title, b: above the text, l: right of the column), as parts of the screen */
  title(S,z){const g=this.chef.group.position,f=this.face,w=this.a>=1,s=S.t,b=this.calm?.3:1,m=this.safe;
    if(!this.poster){const d=w?4.9:5.4,P=[[0,g.y+f.y-.75,CZ+f.z],[S.x,1.5,z+.5],[S.x,0,z+.5]];
      const at=w?[[clamp(m.l+.175,.56,.68),.28],[clamp(m.l+.355,.70,.83),.47],[0,.885]]:[[.37,m.t+.115],[.74,m.t+.228],[0,clamp(m.b-.018,m.t+.4,.80)]];
      this.poster={d,v:this.solve(z+d,P,at,[-1,w?-.2:.13,.12,.55,.8])||[-1,w?-.18:.14,.16,.55,.7]}}
    const{d,v}=this.poster,p=V(v[0]+b*.10*sin(s*.17),v[4]+b*.05*sin(s*.23),z+d),D=d+4,c=cos(v[2]);this.aim(p,this.t.set(v[0]+sin(v[1])*c*D,v[4]+sin(v[2])*D,z+d-cos(v[1])*c*D),2*atan(v[3])/DEG,b*.004*sin(s*.2));this.focus(d-.4,.16,w?.62:.42)}
  /** A portrait of the whole chef for the select screen, belt to the top of whatever is on their head, in the part of the
   *  page that is free. free: {h: free height, side: free part of the width when the words stand beside the chef, w, H} */
  show(f,t,id){const H=this.chef.H,[top,half]=TALL[id]||[12.4,5.4],asp=f.w/f.H,fx=f.side||1,D=24,y0=-H.waist+.7,k=min(1,(this.shw=this.shid==id?(this.shw||0)+.016:0)*1.6),e=1-(1-k)**3;this.shid=id;
    const u=max((top-H.waist+.30)/(((f.h-(f.top||0))*(f.side?.80:.97))/f.H),2*half/(asp*fx))*(1.05-.05*e),cy=top+(f.side?.12:.03+(f.top||0)/f.H)*u-u/2,cx=f.side?(u*asp)*(1-f.side)/2:0;
    this.aim(V(cx,max(cy+y0-.5,2.7),CZ+D),this.t.set(cx,cy+y0,CZ),2*atan(u/2/D)/DEG);this.off[0]=this.off[1]=0;this.focus(D,.13,3.2)}
  /** The realisation: past the block up to his face, hat to foot of the block all in the picture. e 0..1 from the running view. */
  realise(dt,S,z,e,lift){const c=this.c,g=this.chef.group.position,f=this.face;this.play(dt,S,z);const p0=c.position.clone(),r0=c.rotation.x,t0=tan(c.fov*DEG/2),y=lerp(p0.y,2.75,e),Z=lerp(p0.z,z+8.7,e);
    const hat=V(0,g.y+f.hat+.25,g.z+f.hz),foot=V(0,0,z+.5),q=this.span(2.75,z+8.7,hat,.085,foot,.93);c.position.set(lerp(p0.x,S.x*.42,e),y,Z);c.rotation.set(lerp(r0,q.pitch,e)+lift*.05,lerp(c.rotation.y,-atan((S.x*.42-g.x)*.35/18),e),c.rotation.z*(1-e));c.fov=2*atan(lerp(t0,q.t,e))/DEG}
  /** Side on, from his left: chest up on the right, facing left; the block comes in from the lower left. u: flight 0..1, k: after the hit */
  sidePose(){const g=this.chef.group.position,f=this.face,w=this.wide,H=lerp(13.4,10.6,w),X=12.6,fov=2*atan(H/2/X)/DEG,ey=g.y+f.y+this.fy,ez=g.z+f.z+this.fz,W=H*this.a;
    // his brow sits right of the middle and a little above it; the board and the way in are on the left
    const bx=lerp(.60,.63,w),by=.495;return{p:V(X,ey-1.3,ez+(bx-.5)*W+.5),t:V(0,ey-(.5-by)*H,ez+(bx-.5)*W),fov}}
  /** keep his head in the picture while it is knocked back: the camera gives way, a beat late. F: his brow, now */
  follow(F,dt,k=9){const g=this.chef.group.position,f=this.face,e=ex(k,dt);this.fz+=((F.z-g.z-f.z)*.92-this.fz)*e;this.fy+=((F.y-g.y-f.y)*.55-this.fy)*e}
  side(u,k=0){const q=this.sidePose();q.p.x-=k*.5;q.p.y+=k*.25;this.aim(q.p,q.t,q.fov-k*1.2,-.02);this.focus(q.p.x,.12,.8)}
  /** Face on. r: 0 whole head centred, 1 moved clear of the results card */
  frontPose(k,r,tall=1.5){const g=this.chef.group.position,f=this.face,w=this.wide,ez=g.z+f.z,top=g.y+f.hat+max(.55,tall),chin=g.y+f.neck-.55,span=top-chin;
    // in a tall window block, hat and face fill 41% of the height; in a wide one 62%
    const H=span/lerp(.40,.60,w),D=lerp(12.2,11.2,w)-.8*ss(0,2.6,k),fov=2*atan(H/2/D)/DEG,mid=(top+chin)/2;return{p:V(.5*sin(k*.3)*(this.calm?.2:1),mid-1.3+.08*sin(k*.5),ez+D),t:V(0,mid,ez),fov,r}}
  front(k,r,tall){const q=this.frontPose(k,r,tall),w=this.wide;this.aim(q.p,q.t,q.fov);
    // slide the picture, not the camera: up out of the card's way, or left beside it
    this.off[0]=lerp(0,w>.5?.17:0,r);this.off[1]=lerp(-.02,w>.5?0:.245,r);this.focus(q.p.z-q.t.z,.10,.75)}
  /** the swing from the side to the front, following the block; e 0..1 */
  swing(e,k,tall,look){const a=this.sidePose(),b=this.frontPose(k,0,tall),c=a.t.clone().lerp(b.t,e),ra=hypot(a.p.x-a.t.x,a.p.z-a.t.z),rb=hypot(b.p.x-b.t.x,b.p.z-b.t.z),A=PI/2*(1-e),r=lerp(ra,rb,e)-1.2*sin(e*PI);
    // dip under the lantern on the way round and look up after the block
    const p=V(c.x+r*sin(A),lerp(a.p.y,b.p.y,e)-2.1*sin(e*PI),c.z+r*cos(A));if(look)c.y+=(clamp(look.y,c.y,c.y+3.4)-c.y)*.42*sin(PI*min(1,e*1.05));this.aim(p,c,lerp(a.fov,b.fov,e)+4*sin(e*PI),-.05*sin(e*PI));this.off[0]=0;this.off[1]=-.02*e;this.focus(r,.14,.7)}
  /** The loss: sink towards the pieces, then lift the eyes to him. */
  dead(t,S,z,from){const k=ss(0,2.4,t),e=ss(.5,2.6,t),g=this.chef.group.position,f=this.face,c=this.c,far=z-g.z,H=lerp(2.5,3.2,clamp(far/33,0,1));const p=V(lerp(from.p.x,S.x*.5,k),lerp(from.p.y,H,k),lerp(from.p.z,z+6.6,k));
    const look=V(lerp(from.p.x,S.x*.55,k),lerp(from.p.y-1.1,lerp(1.3,g.y+f.y-.8,e*clamp(1.15-far/60,.55,1)),k),lerp(from.p.z-12,g.z,max(k,.2)));this.aim(p,look,lerp(from.f,46,k));const d=p.distanceTo(V(0,g.y+f.y,g.z));this.off[0]=lerp(0,this.wide>.5?.13:0,ss(1.3,2.2,t));this.off[1]=lerp(0,this.wide>.5?0:.16,ss(1.3,2.2,t));this.focus(lerp(6.6,d,e),lerp(.4,.12,e),.75)}
  /** The dish. k: seconds since it was put down; r: 0 the chef presents it, 1 moved in and clear of the results card */
  dish(k,r,at){const g=this.chef.group.position,f=this.face,w=this.wide,s=this.calm?.3:1,e=ss(0,1.15,k),q=1-(1-min(1,k/1.5))**3;
    const DA=lerp(4.6,11.2,q),ya=lerp(1.5,3.1,q),A={p:V(.9*(1-q)+.25*sin(k*.35)*s,ya,at.z+DA),t:V(0,lerp(.75,lerp(3.1,2.6,w),q),at.z-.6),h:max(3.15/(11.2*this.a),4.7/11.2)*lerp(.86,1,q)};
    const el=.60,DB=8.8,B={p:V(.45*sin(k*.22)*s,.55+DB*sin(el),at.z+DB*cos(el)),t:V(0,.62,at.z),h:max(2.95/(DB*this.a*lerp(1,.56,w)),lerp(3.5,2.7,w)/DB)};
    const p=A.p.lerp(B.p,r),t=A.t.lerp(B.t,r);this.aim(p,t,2*atan(lerp(A.h,B.h,r))/DEG,.012*sin(k*.5)*s);this.off[0]=lerp(0,w>.5?.20:0,r);this.off[1]=lerp(0,w>.5?0:.235,r);this.focus(p.distanceTo(V(0,.7,at.z+.4)),lerp(.10,.16,q),.85)}
  /** Shake and punches on top of whatever shot is running. */
  jolt(x,y,z){const k=this.calm?.2:1;this.kv.x+=x*k;this.kv.y+=y*k;this.kv.z+=z*k}
  after(rdt,S){const c=this.c,h=min(.05,rdt);for(const a of['x','y','z']){this.kv[a]+=(-520*this.kick[a]-30*this.kv[a])*h;this.kick[a]+=this.kv[a]*h}c.position.add(this.kick);
    if(S.sh>0){const k=S.sh*S.sh*(this.calm?.12:1),t=S.t*30;c.position.x+=k*.17*wob(t,1);c.position.y+=k*.15*wob(t*1.1,2);c.rotation.z+=k*.018*wob(t*.9,3)}
    c.fov=clamp(c.fov*(1+this.fovk),8,110);c.clearViewOffset();const[x,y]=this.off;if(abs(x)+abs(y)>1e-4)c.setViewOffset(this.w,this.h,x*this.w,y*this.h,this.w,this.h);c.updateProjectionMatrix()}
  /** normalised screen position of a world point under the current camera */
  screen(p){const q=p.clone().project(this.c);return[(q.x+1)/2,(1-q.y)/2]}
}
