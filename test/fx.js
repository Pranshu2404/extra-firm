// Effects: the one object game.js talks to. The pieces live in
//   fx-slash.js (slashes, flashes, light on the board)  fx-cage.js (dicing cage)  fx-scars.js (marks on the board)
//   fx-trail.js (knife arcs)  fx-bits.js (curds, water, sparks, mist)  fx-air.js (steam, dust, tube glow, embers)
//   fx-heat.js (refraction layer and shared uniforms)
import * as THREE from 'three';
import {view,heat,heatGL,heatMat,lightMat} from './fx-heat.js';
import {Slashes,BLIND} from './fx-slash.js';
import {Cages} from './fx-cage.js';
import {Scars} from './fx-scars.js';
import {Trails} from './fx-trail.js';
import {Bits} from './fx-bits.js';
import {Air} from './fx-air.js';
import {Fires,Panes,Darts} from './fx-cast.js';
import {tick} from './tofu-look.js';
const V=(x,y,z)=>new THREE.Vector3(x,y,z),R=Math.random,TAU=Math.PI*2;

/* ---------- the blow to the forehead: a star of light and a ring of bent air, both in real time while the world stands still ---------- */
class Shock{
  constructor(root){const U=this.u={uP:{value:V(0,-99,0)},uA:{value:9},uK:{value:1}},vs=(e='')=>`uniform vec3 uP;uniform float uA,uK;varying vec2 q;${e?'varying float vZ;':''}void main(){q=position.xy;vec4 c=viewMatrix*vec4(uP,1.);c.xy+=position.xy*3.4;${e}gl_Position=projectionMatrix*c;}`,g=new THREE.PlaneGeometry(2,2);
    const add=(m,to,o)=>{const x=new THREE.Mesh(g,m);x.frustumCulled=false;x.renderOrder=o;x.visible=false;to.add(x);return x};
    this.light=add(lightMat({depthTest:false,uniforms:U,vertexShader:vs(),fragmentShader:`uniform float uA,uK;varying vec2 q;float h(float p){return fract(sin(p*91.3)*4373.5);}float sq(float x){return x*x;}void main(){float r=length(q),a=atan(q.y,q.x);if(r>1.)discard;
      // ragged rays of different length, a hot heart, a thin ring running outwards
      float f=clamp(1.-uA/.20,0.,1.),k=a*2.2282,i=floor(k*1.0),n=0.;for(int j=0;j<3;j++){float m=float(j)*5.+7.,x=a/6.28318*m+float(j)*.37,c=fract(x)-.5,id=mod(floor(x),m)+float(j)*31.;float len=.16+.62*h(id)*h(id+3.);n+=exp(-sq(c*(9.+14.*r))*(1.+r*3.))*smoothstep(len,len*.15,r)*(.5+h(id+7.));}
      float heart=exp(-r*r*70.)*2.6+exp(-r*r*14.)*.5,R=1.-exp(-uA*6.5),ring=exp(-sq((r-R*.92)*(34.-20.*R)))*exp(-uA*7.)*.55;
      vec3 c=(n*vec3(1.6,1.35,1.05)+heart*vec3(2.8,2.6,2.3))*f*f+ring*vec3(1.,.92,.82);gl_FragColor=vec4(c*uK,clamp(heart*f,0.,.6));}`}),root,8);
    this.bend=add(heatMat({uniforms:U,vertexShader:vs('vZ=-c.z-2.;'),fragmentShader:heatGL+`uniform float uA,uK;varying vec2 q;void main(){float r=length(q);if(r>1.||r<.001)discard;float R=1.-exp(-uA*6.5),w=.05+.10*R,x=(r-R*.92)/w;float g=exp(-uA*4.2)*uK;gl_FragColor=vec4(q/r*x*exp(-x*x)*.034*g,exp(-x*x*1.6)*.22*g,0.);}`}),heat.scene,2);this.on=0}
  fire(p,t,k=1){this.u.uP.value.copy(p);this.t0=t;this.on=1;this.u.uK.value=k}
  update(t){const a=this.on?t-this.t0:9;this.u.uA.value=a;if(a>.9||a<0)this.on=0;this.light.visible=!!this.on&&a<.6;this.bend.visible=!!this.on}
}

export class FX{
  constructor(scene,env){this.s=scene;this.root=new THREE.Group();this.root.name='fx';scene.add(this.root);this.t=0;this.calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
    this.air=new Air(this.root);this.scars=new Scars(this.root);this.slashes=new Slashes(this.root);this.cages=new Cages(this.root);this.arcs=new Trails(this.root);this.bits=new Bits(this.root);this.shock=new Shock(this.root);this.fires=new Fires(this.root);this.panes=new Panes(this.root);this.darts=new Darts(this.root);
    this.pool=this.slashes.pool;this.used=this.slashes.used;this.grids=this.cages.list.map(c=>c.o);this.dustM=this.air.dustM;this.steamM=this.air.steamM;
    /** optional: (x,z,strength) called when something falls into the water channel */
    this.onWater=null;this.bits.onWater=(x,z,a)=>this.onWater?.(x,z,a);
    this.lv=-1;this.tp=V(0,0,0);this.a=V(0,0,0);this.b=V(0,0,0);this.ev={land:(s,dt)=>this.contact(s,dt),release:s=>this.released(s)};this.impactT=-9}
  /* slashes */
  take(){return this.slashes.take()}
  give(s){this.slashes.give(s)}
  grid(i){return this.grids[i%this.grids.length]}
  /** a = brightness, streak = marks on the board; pass the cage as third argument when two are in flight */
  gridLook(a,streak=1,g){this.cages.look(a,streak,g)}
  /** a mark on the board: game.js moves its head (b), keeps it hot (h) and says so (up) */
  scar(x,a,red=0){return this.scars.add(x,a,red)}
  /** an edge running over the board throws a few glowing splinters */
  contact(s,dt){if(Math.abs(s.x)>2.55||R()>dt*26)return;const a=this.a.set(s.x+(R()-.5)*.05,.03,s.g.position.z),b=this.b.set((R()-.5)*2.6+Math.sin(s.th)*1.2,.8+R()*2.6,-2-R()*5);this.bits.sparks.add(a,b,.006+R()*.006,.22+R()*.35,13,1.2).a=.8}
  /** an invisible slash is let go: a glitter at the board, then nothing */
  released(s){for(let i=0;i<9;i++){const y=R()**2*2.6;this.bits.sparks.add(this.a.set(s.x+Math.sin(s.th)*y,Math.cos(s.th)*y+.04,s.z0+.25),this.b.set((R()-.5)*5,R()*3.2,R()*3),.008+R()*.008,.15+R()*.25,9,3).a=.9}}
  /* loose matter. kind: 'cr' curds, 'dr' water, 'sp' sparks. A shower thrown while a slash is landing comes out of the cut itself. */
  burst(p,dir,n,sp=5,kind='cr'){
    if(kind=='cr'&&n>=60)return this.impact(p,dir);if(kind=='dr'&&n>=50&&this.t-this.impactT<.2)return;
    const B=this.bits,a=this.a,b=this.b,c=n>5?this.slashes.through(p):null,cs=c?Math.cos(c.th):1,sn=c?Math.sin(c.th):0,shot=n>5;
    const place=()=>{const q=R()<.5?-1:1;if(c){const y=R()*1.5/cs,o=p.z+(R()-.35)*.9;a.set(c.x+sn*y+q*cs*.03,Math.max(.03,cs*y-q*sn*.03),o);const v=.35+R()**1.7*2.1;b.set(q*cs*sp*.85*v+(R()-.5)*3,(-q*sn*.55+.35+R()*.55)*sp*v,(R()-.25)*sp*1.15*v)}
      else{a.set(p.x+(R()-.5)*.35,Math.max(.03,p.y+(R()-.5)*.6),p.z+(R()-.5)*.7);b.set((R()-.5)*sp,R()*sp*.85,(R()-.5)*sp)}b.addScaledVector(dir,shot?.7:1)};
    const k=c?6.5:.8; // out of a cut: fast and quickly braked, so the spray opens up even in slow motion
    if(c&&kind=='cr'&&shot)for(let i=0;i<5;i++){place();b.multiplyScalar(.5);B.mist.add(a,b,.10+R()*.22,.35+R()*.4,-.2,7).a=.20+R()*.18}
    if(kind=='cr'){for(let i=0;i<n;i++){place();const r=.012+.052*R()**2.6;B.curd(a,b,r,R()<.35?1:0,k+R()*k*.5)}if(shot)for(let i=0;i<n*1.6;i++){place();b.multiplyScalar(1.25);B.curd(a,b,.0055+R()*.009,0,k*1.3+R()*2)}}
    else if(kind=='dr')for(let i=0;i<n*1.7;i++){place();b.multiplyScalar(1.3);B.drops.add(a,b,.0070+.018*R()**2.4,.8+R()*1.1,21,k+R()*k*.5)}
    else for(let i=0;i<n;i++){place();B.sparks.add(a,b,.006+R()*.008,.25+R()*.5,14,1)}}
  /** the corner meets the forehead: curds, a crown of water, mist, light, a ring of bent air. dir points away from the head. */
  impact(p,dir){this.impactT=this.t;const B=this.bits,a=this.a,b=this.b,c=this.c??=V(0,0,0),n=(this.n??=V(0,0,0)).copy(dir).setY(dir.y*.35).normalize(),u=(this.u??=V(0,0,0)).set(1,0,0).addScaledVector(n,-n.x).normalize(),w=(this.w??=V(0,0,0)).crossVectors(n,u);
    // th = angle from the axis; everything leaves fast and is braked by the air, so it blooms during the slow motion
    const fling=(t0,t1,v0,v1)=>{const f=R()*TAU,t=t0+(t1-t0)*R(),v=v0+(v1-v0)*R()**1.6;c.copy(u).multiplyScalar(Math.cos(f)).addScaledVector(w,Math.sin(f));a.copy(p).addScaledVector(c,.05+R()*.22).addScaledVector(n,R()*.12);b.copy(n).multiplyScalar(Math.cos(t)).addScaledVector(c,Math.sin(t)).multiplyScalar(v);b.y+=v*.10};
    for(let i=0;i<34;i++){fling(.25,1.45,7,30);const f=R()<.42;B.curd(a,b,.034+.085*R()**2.2,f?1:0,7+R()*3)}
    for(let i=0;i<120;i++){fling(.15,1.55,9,40);B.curd(a,b,.009+.024*R()**2,R()<.25?1:0,8+R()*5)}
    for(let i=0;i<120;i++){fling(.95,1.50,14,48);B.drops.add(a,b,.009+.024*R()**2.4,1.1+R()*.9,19,9+R()*5)} // the crown
    for(let i=0;i<60;i++){fling(.1,1.2,5,44);B.drops.add(a,b,.006+.012*R(),.9+R()*.8,17,10+R()*4)}
    for(let i=0;i<20;i++){fling(.2,1.5,4,26);const m=B.mist.add(a,b,.30+R()*.55,.55+R()*.75,-.3,11);m.a=.42+R()*.3}
    this.shock.fire(p,this.t,this.calm?.35:1)}
  /* knife trails */
  trail(knife){this.arcs.add(knife)}
  /** somebody else holds the knives now */
  hands(chef){['R','L'].forEach((s,i)=>{const k=chef.arm[s].knife,T=this.arcs.l[i];if(!T)this.arcs.add(k);else{T.knife=k;T.tip.copy(k.userData.tip);T.n=0;T.v=0;for(const q of T.h)q.k=0}})}
  tint(r,g,b){view.tint.value.set(r,g,b)}
  /** `on` = false: he is not cutting (startled, hit, triumphant), so whatever the knives do leaves no arc */
  stepTrails(dt,red,on=true){dt=Math.max(0,dt);view.red.value=red;this.arcs.step(dt,red,on)}
  clear(){this.slashes.clear();this.cages.clear();this.scars.clear();this.bits.clear();this.arcs.clear();this.fires.clear();this.panes.clear();this.darts.clear();this.shock.on=0}
  update(dt,t){dt=Math.max(0,dt);this.t=t;view.t.value=t%1000;const vis=tick(this.s,t),T=view.tofu.value;
    if(view.level!==this.lv){this.lv=view.level;this.air.quality(this.lv)}
    // water shaken off the block while it flies at the chef
    const sp=dt>0?this.tp.distanceTo(T)/dt:0;if(vis&&T.y>.4&&sp>4&&sp<60&&T.z<-20&&R()<dt*46){this.b.copy(T).sub(this.tp).multiplyScalar(.45/dt);this.b.x+=(R()-.5)*2;this.b.y+=(R()-.5)*2;this.a.copy(T).add(this.n0??=V(0,0,0));this.a.x+=(R()-.5)*.8;this.a.y+=R()*1.1;this.bits.drops.add(this.a,this.b,.010+R()*.016,.9,15,1.4)}this.tp.copy(T);
    const S=this.slashes;S.extra.length=0;this.cages.update(dt,T.z,S.extra);this.ev.x=T.x;S.update(dt,t,T.z,this.ev);this.scars.update(dt,this.hide??=x=>{for(const s of this.used)if(s.k==BLIND&&s.g.visible&&Math.abs(s.x-x)<1e-4)return true;return false});this.bits.update(dt);this.air.update();this.fires.update(dt,T.z);this.panes.update();this.darts.update();this.shock.update(t);
    heat.on=S.bent+(this.shock.bend.visible?1:0)+(this.air.hot.visible?1:0)}
}
