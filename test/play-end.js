// The two endings, as beat sheets. Everything is a function of time plus one-shot beats, so an ending can be skipped by
// running it forward in one go and always arrives at exactly the same final picture.
import * as THREE from 'three';
import {TD,centroid,bounds,area,split} from './play-poly.js';
import {outline,jiggle} from './play-block.js';
import {clamp,lerp,ss} from './play-cam.js';
import {buildDish} from './dish.js';
const {min,max,abs,sin,cos,PI,exp,random,hypot}=Math, V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), Q=()=>new THREE.Quaternion();
const X=V(1,0,0), Z=V(0,0,1);

/* the win, seconds from the last white flash fading */
export const WIN={see:.28, crouch:.62, leap:1.12, cut:1.30, hit:1.92, swing:2.16, front:2.95, land:3.27, card:4.15};
export const LOSE={up:.45, serve:1.60, card:3.75};
const PLATE=V(0,0,-27.3);

export class Ending{
  constructor(g){this.g=g;this.kind=null;this.t=0;this.real=0;this.fast=false;this.hatK=0;this.hatV=0}
  clear(){if(this.hat){this.hat.scale.y=1}this.plate?.drop();this.plate=null;this.g.lights?.lend(null);this.g.kit?.open(false);this.g.cook?.face.show(false);this.kind=null;this.t=this.real=0;this.fast=false;this.hatK=this.hatV=0;this.done=false}
  snd(k,...a){if(this.g.S.song&&(k=='gong'||k=='bonk'))return;if(!this.fast)this.g.snd[k]?.(...a)}
  start(kind){this.clear();this.kind=kind;this.first=true;const{S,cam,cams,chef}=this.g;this.hat=chef.hat;
    if(kind=='win'){const c=centroid(S.poly);let far=0;this.corner=null;for(const q of S.poly){const d=hypot(q[0]-c[0],q[1]-c[1])*(q[1]>.05?1:.75);if(d>far){far=d;this.corner=q}} // the sharpest way in: the corner farthest from the middle
      this.mid=V(c[0],c[1],0);const lo=S.poly.filter(q=>q[1]<.02).map(q=>q[0]),base=lo.length?(min(...lo)+max(...lo))/2:0;this.seat=(base+c[0])/2;this.half=lo.length>1?max(.06,(max(...lo)-min(...lo))/2):.08;this.tall=bounds(S.poly)[3];
      const v=V(this.corner[0],this.corner[1],-TD/2).sub(this.mid),want=V(0,.18,-1).normalize();this.reach=v.length();this.qHit=Q().setFromUnitVectors(v.normalize(),want)}
    else this.from={p:cam.position.clone(),f:cam.fov};return this}
  /** may the player cut it short yet? */
  get skippable(){return this.kind&&!this.done&&this.real>1}
  skip(){if(!this.skippable)return false;this.fast=true;const{S,act,tempo}=this.g;tempo.clear();for(let i=0;i<900&&!this.done;i++){act.update(1/60,V(S.x,0,this.z));this.step(1/60,1/60)}S.flash=0;S.sh=0;this.fast=false;return true}
  step(dt,rdt){if(!this.kind)return;const a=this.first?-1:this.t;this.first=false;this.t+=dt;this.real+=rdt;this.on=k=>a<k&&this.t>=k;this[this.kind](dt,rdt)}

  win(dt){const{S,act,chef,cams,fx,tempo,ui,mesh}=this.g,t=this.t,on=this.on,z=this.z=this.g.zAt(300),B=WIN.hit,C=WIN.land;
    if(on(.02))act.xt=0;
    if(on(WIN.see)){act.startle();this.snd('gong')}
    if(t<WIN.cut){ // still behind the block: he sees it is not over
      const c=ss(WIN.crouch,WIN.leap-.06,t),u=max(0,t-WIN.leap)/(WIN.cut-WIN.leap);S.q=t<WIN.leap?-.27*c+.012*sin(t*46)*c:lerp(-.27,.2,min(1,u*2.2));S.qv=0;S.k*=.9;
      if(on(WIN.crouch))S.j[3]=.5;if(on(WIN.leap)){this.snd('swing',0,1);fx.burst(V(S.x,.05,z+.2),V(0,1.2,1),16,3,'dr');S.sh=max(S.sh,.25)}
      const y=5.2*u*(.35+.65*u),d=-1.9*u;this.pose(V(S.x,y,z+d),Q().setFromAxisAngle(X,-.42*u));
      cams.realise(dt,S,z,ss(.02,.92,t),u);cams.focus(lerp(9.2,15.2,ss(.15,.7,t)*(1-c)),.4,.6);return}
    this.g.kit?.open(this.g.cam.position.x>8.2||t<WIN.swing);
    if(on(WIN.cut)){this.p0=V(S.x*.35,1.9,z-1.6);S.q=.12;S.qv=0}
    const F=chef.lump.getWorldPosition(V());if(on(WIN.cut)){cams.fz=cams.fy=0;cams.follow(F,9)}else if(t<WIN.front)cams.follow(F,dt,t<B?5:t<WIN.swing?16:9);else cams.fz=cams.fy=0;
    if(t<B){ // side on: in from the lower left, one lazy turn, corner first
      const u=(t-WIN.cut)/(B-WIN.cut),q=Q().setFromAxisAngle(X,(1-u)*(1-u*.35)*3.9).multiply(this.qHit),to=F.clone().add(V(0,-.05*this.reach,this.reach*.98)),c=this.p0.clone().lerp(to,u);c.y+=1.5*u*(1-u)*1.25;
      S.q=.10*sin(u*PI);S.k=0;this.centre(c,q);cams.side(u,0);if(u>.62)tempo.floor(.42);return}
    if(on(B)){tempo.hit(.13,0);tempo.hit(.32,.18,.42);this.snd('bonk');S.sh=1.15;S.flash=.55;act.hit();chef.arm.L.knife.visible=false;cams.jolt(-2.2,.8,1.5); // he lets go of the near knife: it would swing through the lens
      
      const p=F.clone().add(V(0,0,.25));fx.burst(p,V(0,2.2,4.5),80,8);fx.burst(p,V(0,2.8,4.5),60,8,'dr');S.j[3]=1.3;S.qv=-6;S.q=-.12;this.qa=this.qHit.clone();this.ca=F.clone().add(V(0,.05,this.reach*.9));if(!this.fast)try{navigator.vibrate?.([70,30,130])}catch{}}
    jiggle(S,dt);const k=t-B;{const g=ss(.16,.46,k);chef.lump.visible=k>.14;chef.lump.scale.setScalar(max(.001,g*(1+.42*sin(max(0,k-.2)*17)*exp(-max(0,k-.2)*5.2))))}
    if(on(B+.72))act.dead=2;
    // and there it sits, very pleased with itself
    const face=this.g.cook?.face;if(face){if(on(WIN.swing))face.show(true,1);if(t>=WIN.swing)face.update(dt,t,S.poly,t<C?{angry:.55,smile:.2}:{smile:1,angry:.32*(1-ss(C+.5,C+1.1,t)),look:[.35*sin(t*.9),-.35]})}
    const hat=this.hat,top=hat.localToWorld(cams.hatTop.clone()),hq=hat.getWorldQuaternion(Q()),up=Q().slerp(hq,.75);
    // the crown gives under the block
    this.hatV+=(-420*this.hatK-13*this.hatV)*min(dt,.03);this.hatK+=this.hatV*min(dt,.03);hat.scale.y=1-clamp(this.hatK,-.05,.10);
    if(t<C){const T=C-B,u=k/T,g=17.5,seat=this.seatAt(top,up,0),a=this.ca,c1=seat.clone().add(this.mid.clone().add(V(-this.seat,0,0)).applyQuaternion(up)),v=(c1.y-a.y+g*T*T/2)/T; // thrown straight up, back down onto the crown
      const c=V(lerp(a.x,c1.x,ss(0,1,u)),a.y+v*k-g*k*k/2,lerp(a.z,c1.z,ss(0,.85,u))),r=Q().copy(this.qa).slerp(up,ss(.1,1,u)),q=Q().setFromAxisAngle(X,-(u)*PI*4).multiply(r);this.centre(c,q);
      const e=ss(0,1,(t-WIN.swing)/(WIN.front-WIN.swing));e<=0?cams.side(1,k):cams.swing(e,k,this.tall,c)}
    else{if(on(C)){S.qv=-5.2;S.q=-.04;S.j[3]=.9;this.hatV=2.3;this.snd('thud',.6);fx.burst(top,V(0,1,.4),10,2.5);fx.burst(top,V(0,1.2,.6),10,2.5,'dr');S.sh=max(S.sh,.3);cams.jolt(0,-1.2,0);if(!this.fast)try{navigator.vibrate?.(20)}catch{}}
      const w=t-C,rock=.17*exp(-2.9*w)*sin(w*11.5),q=Q().setFromAxisAngle(Z,rock);this.pose(this.seatAt(top,up,rock),up.clone().multiply(q));cams.front(t-WIN.front,ss(WIN.card-.05,WIN.card+.75,t),this.tall)}
    if(on(WIN.card)){this.done=true;ui.result({win:true,p:S.pct,d:300,cuts:S.cuts,near:S.near,poly:S.shown||S.poly,time:S.took,thrown:S.thrown})}
  }
  /** where the block's origin goes so that its foot sits in the middle of the crown, rocking on its own edges */
  seatAt(top,q,rock){const a=abs(rock),px=(rock>0?-1:1)*this.half,o=V(-this.seat,0,0);const r=V(px-px*cos(rock),abs(px*sin(rock)),0);return top.clone().add(o.add(r).applyQuaternion(q)).add(V(0,-.02,0))}
  /** place the block by its middle rather than by its foot */
  centre(c,q){this.pose(c.clone().sub(this.mid.clone().applyQuaternion(q)),q)}
  pose(p,q){const{S,mesh}=this.g,s=1-.42*S.q;mesh.position.copy(p);mesh.quaternion.copy(q);mesh.matrix.compose(p,q,V(s,1+S.q,s));mesh.matrixWorldNeedsUpdate=true}

  /** what the chef made of you, put down in front of the lens. k: seconds since; r: how far the results card is in */
  serve(k,r){const{S,act,chef,cams,fx,scene,frags}=this.g;if(!this.plate){if(this.g.cook?.on){const q=S.side;this.g.cook.end();S.side=q;act.victory();for(let i=0;i<50;i++)act.update(1/60,V(0,1,PLATE.z+9))}this.plate=buildDish(chef.id,this.bits||[],frags.m);this.plate.group.position.copy(PLATE);scene.add(this.plate.group);if(this.plate.lamp)this.g.lights.lend(this.plate.lamp,PLATE);frags.clear();fx.scars.clear();S.flash=max(S.flash,.5);this.snd('bell');if(S.side=='chef')this.snd('cheer',.55);act.xt=0;act.present?.();this.z=PLATE.z+9;fx.burst(V(0,.1,PLATE.z+1.6),V(0,.6,.6),5,1.6,'dr')}
    this.plate.update(k,this.fast?null:(x,y,z,a)=>{const m=fx.bits.mist.add(V(PLATE.x+x,y,PLATE.z+z),V((random()-.5)*.35,a>0?1.5+random()*.9:-.25,(random()-.5)*.3),a>0?.30+random()*.35:.22,1.5+random()*.9,a>0?-.5:.15,1.1);m.a=abs(a)*(.10+random()*.07)});cams.dish(k,r,PLATE)}

  lose(dt,rdt){const{S,act,cams,frags,ui,mesh,tempo,fx}=this.g,t=this.t,on=this.on;
    if(on(0)){this.z=mesh.position.z;const o=outline(S);let P=[o];for(let i=0;i<4;i++)P=P.flatMap(q=>{if(area(q)<.02)return[q];const c=centroid(q),a=random()*PI;return split(q,cos(a),sin(a),cos(a)*c[0]+sin(a)*c[1]).filter(Boolean)});
      for(const q of P){const c=centroid(q);frags.add(q,0,0,this.z,[(c[0]-S.x)*3+(random()-.5)*1.6,1.6+random()*1.8,(random()-.4)*1.4],[(random()-.5)*5,(random()-.5)*4,(random()-.5)*6])}
      S.pieces+=P.length-1;this.bits=[...(S.off||[]),...P.map(q=>q.map(a=>[...a]))];const m=V(S.x,.3,this.z);fx.burst(m,V(0,2.4,.6),40,5.5);fx.burst(m,V(0,2.2,.8),26,5,'dr');mesh.visible=false;tempo.hit(.10,.02,0);tempo.hit(.62,.20,.6);this.snd('cut',.7)}
    if(on(LOSE.up)){act.victory();act.xt=0}
    if(this.real<LOSE.serve){if(S.side!='chef')cams.dead(this.real,S,this.z,this.from)}else this.serve(this.real-LOSE.serve,ss(LOSE.card-.10,LOSE.card+.75,this.real));
    if(this.real>=LOSE.card&&!this.done){this.done=true;ui.result({win:false,p:0,d:min(299,Math.floor(S.d)),cuts:S.cuts,near:S.near,poly:S.shown||S.poly,pieces:S.pieces,time:S.took,thrown:S.thrown,back:this.g.back?.()})}}
}
