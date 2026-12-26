// First person: the chef you picked, seen through their own eyes. Only arms, sleeves and knives are drawn, and they hang from the camera.
import * as THREE from 'three';
import {Track,Turn,basis} from './chef-act.js';
import {TIME,HEAT} from './cast-mat.js';
const {min,max,abs,sin,cos,PI,exp,hypot,sign}=Math,clamp=(v,a,b)=>min(b,max(a,v)),V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const SHOW=/^(arms|jacket)$/,T_=V();
export class Hands{
  constructor(){this.on=false;this.t=0}
  /** step behind this chef's eyes */
  wear(chef,act,cam){this.off();this.on=true;this.c=chef;this.act=act;this.cam=cam;this.hid=[];const keep=new Set();for(const s of['L','R'])chef.arm[s].knife.traverse(o=>keep.add(o));chef.group.traverse(o=>{if(o.isMesh&&!SHOW.test(o.name)&&!keep.has(o)&&o.visible){this.hid.push(o);o.visible=false}});
    for(const n of['arms','jacket']){const m=chef.meshes[n];if(m){m.userData.cs=m.castShadow;m.castShadow=false}}this.near=cam.near;cam.near=.55;this.pos=chef.group.position.clone();chef.torso(0,0,0,0,0,0);chef.hips(0,0,0);chef.group.rotation.set(0,0,0);
    this.L=chef.arm.R.a+chef.arm.R.b;this.k=this.L/5.79;this.cast=act.st=='cast';this.duo=act.duo;const bare=act.bare;this.h={};for(const s of['L','R']){const g=s=='R'?1:-1,out=s=='L'&&!this.duo;const r=out?this.away(g):this.rest(g);this.h[s]={s,g,out,pos:new Track(r.p),rot:new Turn(basis(r.k,r.f)),busy:0,bare:bare[s]||out,X:V(),Y:V()};chef.arm[s].knife.visible=!out&&!bare[s];for(const o of this.hid)if(o.parent===chef.arm[s].knife)o.visible=chef.arm[s].knife.visible}this.sw=V();this.last=null;this.in=0;this.next='R'}
  off(){if(!this.on)return;this.on=false;for(const o of this.hid)o.visible=true;for(const n of['arms','jacket']){const m=this.c.meshes[n];if(m)m.castShadow=m.userData.cs}this.cam.near=this.near;this.c.group.position.copy(this.pos);this.c.group.position.x=0;this.act.arms()}
  /** the first chef's other knife: up it comes, and after a while it goes again */
  second(on){if(!this.on||this.cast)return;const h=this.h.L,r=on?this.rest(-1):this.away(-1);this.duo=on;h.out=!on;h.gone=on?0:.34;if(on){h.bare=false;this.c.arm.L.knife.visible=true}h.pos.play([{t:on?.20:.32,v:on?[-.95,.15,3.5]:r.p,f:on?.4:0},...(on?[{t:.48,v:r.p,f:0}]:[])]);h.rot.play([{t:on?.42:.30,q:basis(r.k,r.f)}])}
  /** half the width of the picture at distance 1 */
  get half(){const c=this.cam;return Math.tan(c.fov*PI/360)*c.aspect}
  // places are given as the eye sees them: right, up, forward
  rest(g){const w=clamp(this.half*3.9*.90,1.02,2.0);return this.cast?{p:[g*w,-1.66,3.7],k:[-g*.86,.10,.50],f:[-g*.10,.90,.42]}:(o=>({p:[g*(w*o[0]+o[1]),-1.72-o[2],3.7+o[3]],k:[g*o[4],.74,.64],f:[-g*.10,-.06,.99]}))({petty:[.86,0,-.10,0,.02],yanagi:[.90,0,-.05,.2,.10],cleaver:[1,.42,.62,.5,.20],ember:[1,.26,.42,.3,.22]}[this.c.arm.R.knife.userData.type]||[1,0,0,0,.20])}
  away(g){return{p:[g*2.1,-3.1,1.4],k:[g*.3,.3,.9],f:[0,-.6,.8]}}
  /** cut along a line on the screen, from a to b, both in -1..1 (right, up) */
  swing(a,b,o={}){if(!this.on)return;const t=Math.tan(this.cam.fov*PI/360),A=this.cam.aspect;let s=this.duo?(a[0]>0?'R':'L'):'R';if(this.duo&&this.h[s].busy>.10)s=s=='R'?'L':'R';const h=this.h[s],g=h.g,dx=(b[0]-a[0])*A,dy=b[1]-a[1],l=hypot(dx,dy)||1,ux=dx/l,uy=dy/l;h.busy=.30;const r=this.rest(g),d=4.25*clamp(this.k,.84,1.06);
    if(this.cast){const c=[clamp((a[0]+b[0])*.5*t*A*d,-1.3,1.3)*.45+g*.62,-1.12+(a[1]+b[1])*.10];h.pos.play([{t:.05,v:[g*.95,-.55,2.5],f:.4},{t:.12,v:[c[0],c[1],4.4],f:.1},{t:.26,v:[c[0]+ux*.12,c[1]+uy*.12,4.3],f:0},{t:.55,v:r.p,f:0}]);const q=basis([-g*.90,.10,-.12],[-.05*g,.18,.98]);h.rot.play([{t:.05,q:h.rot.q.clone()},{t:.11,q,e:'in'},{t:.27,q},{t:.52,q:basis(r.k,r.f)}]);return}
    // the fist travels the line a little short of its ends; the edge leads, the point looks ahead and trails a touch
    const cx=(a[0]+b[0])/2*t*A*d,cy=(a[1]+b[1])/2*t*d-.85,q=min(1.35,this.L*.24),P=u=>[clamp(cx+ux*q*u,-2.4,2.4),cy+uy*q*u,d+.25*(1-u*u)],k=u=>[-ux*.35+ux*.55*u,.22-uy*.25+uy*.45*u,.94],f=[ux,uy,-.10],lo=[clamp(cx+ux*q*1.1,-2.4,2.4)*.7+g*.9,-2.9,3.2];
    h.pos.play([{t:.035,v:P(-1),f:.5},{t:.10,v:P(.75),f:.8},{t:.145,v:P(1.05),f:.6},{t:.235,v:lo,f:.2},{t:.44,v:r.p,f:0}]);h.rot.play([{t:.035,q:basis(k(-1),f),e:'out'},{t:.10,q:basis(k(.8),f),e:'lin'},{t:.15,q:basis(k(1.1),f)},{t:.24,q:basis([g*.1,-.1,.99],[-g*.2,-.95,-.1])},{t:.44,q:basis(r.k,r.f)}]);HEAT.value=this.c.id=='kiln'?1.2:1.7}
  /** the knife exactly along k with its edge towards f: from behind you look at the spine. Only the lean of the handle in the fist gives way */
  hold(s,P,k,f,pole){const c=this.c,A=c.arm[s];let t=this.h[s].t??.3;for(let i=0;i<3;i++){c.grip(s,t);c.wristFor(s,P,k,f,T_);c.hand(s,T_,f,k,pole,.05);t=clamp(Math.asin(clamp(k.dot(A.fd),-1,1)),-.35,.82)}this.h[s].t=t}
  /** both at once, for the big move */
  both(){const go=(a,b)=>{const h=this.h;this.swing(a,b)};if(!this.duo){this.swing([.7,.9],[-.6,-.7]);return}for(const h of Object.values(this.h))h.busy=0;go([.8,.9],[-.4,-.7]);go([-.8,.9],[.4,-.7])}
  update(dt,cam,back=0){if(!this.on)return;const c=this.c;this.t+=dt;this.in=min(1,this.in+dt*1.7);const t=this.t,e=c.H.eye.c,p=c.group.position,K=clamp(this.k,.78,1.08);TIME.value=t;{const q=this.c.id=='kiln'?.62:1;HEAT.value+=(q-HEAT.value)*(1-exp(-3*dt))}
    // the camera looks down the board by this much
    const F=V(0,0,-1).applyQuaternion(cam.quaternion),a=Math.asin(clamp(-F.y,-1,1)),ca=cos(a),sa=sin(a);p.set(cam.position.x,cam.position.y-e[1],cam.position.z-e[2]*.35-.25);
    // arms lag behind a moving head
    if(!this.last)this.last=cam.position.clone();const v=cam.position.clone().sub(this.last).multiplyScalar(dt>0?1/dt:0);this.last.copy(cam.position);this.sw.lerp(v,1-exp(-6*dt));
    const at=(o,x,y,z)=>o.set(e[0]*0-x,e[1]+y*ca-z*sa,e[2]*.35+.25+y*sa+z*ca),dir=(o,x,y,z)=>o.set(-x,y*ca-z*sa,y*sa+z*ca),P=V(),k=V(),f=V(),pole=V(),u=1-(1-this.in)**3;
    for(const s of['R','L']){const h=this.h[s],g=h.g;h.pos.step(dt);h.rot.step(dt);h.busy=max(0,h.busy-dt);if(h.gone>0&&(h.gone-=dt)<=0){h.bare=true;c.arm[s].knife.visible=false}const q=h.pos.v,idle=h.busy>0?0:1,bx=idle*.035*sin(t*1.3+g),by=idle*(.045*sin(t*1.9+g*.8)+.02*sin(t*3.1));
      at(P,q[0]+bx+clamp(this.sw.x*.03,-.2,.2),q[1]+by-(1-u)*2.6-back*1.5,(q[2])*1);h.X.set(1,0,0).applyQuaternion(h.rot.q);h.Y.set(0,1,0).applyQuaternion(h.rot.q);dir(k,h.X.x,h.X.y,h.X.z);dir(f,h.Y.x,h.Y.y,h.Y.z);pole.set(-g*1.1,-.75,-.35);
      if(h.bare){if(this.cast&&s=='R')c.point(s,h.busy>.02?1:.75);else c.fingers(s,1);c.hand(s,P,f,k,pole,.05)}else{c.fingers(s,0);this.hold(s,P,k,f,pole.set(-g*.55,-1,-.30))}}
    c.group.updateMatrixWorld(true);c.shapes()}
}
