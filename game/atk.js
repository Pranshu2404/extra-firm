// Playing the chef. Swipes become cuts, the duel (atk-duel.js) decides what they do, and this file shows it: hands, camera, the tofu's face, the room.
import * as THREE from 'three';
import {Duel,Echo,LEAN,ARMS} from './atk-duel.js';
import {Hands} from './atk-hands.js';
import {Face} from './tofu-face.js';
import {buildHall} from './room-hall.js';
import {INFO} from './cast-info.js';
import {clamp,lerp,ss} from './play-cam.js';
/** two players on one touch screen: above this part of the height is the chef's, below it the tofu's */
export const LINE=.52;
const {min,max,abs,tan,atan2,hypot,sin,PI,exp,random,sign}=Math,V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);

export class Cook{
  /** g: {S, scene, cam, cams, fx, snd, ui, tofu, blades, kit, z(), active(), compile(group), cues, over(why)} */
  constructor(g){this.g=g;this.on=false;this.fp=false;this.hands=new Hands();this.face=new Face(g.tofu);this.ax=0;this.ath=.18;this.k={};this.stroke=null;this.tr=null;this.keys=false;this.ray=new THREE.Raycaster();const S=g.S,C=g.cues;
    const on={arrive:L=>{this.net?.landed(L);C.arrive(L)},burn:b=>{this.net?.bitten(b);C.burn(b)},cold:b=>C.cold(b),through:()=>this.fp?this.leap():g.won(),
      slash:h=>{this.net?.thrown(h.twin?'other':'slash',[h]);if(!this.fp)this.swing(h);g.blades.fly(h);g.snd.swing(-h.x/2.6,h.w>.9?1:0)},cage:h=>{this.net?.thrown('cage',[h]);if(!this.fp)this.act.gridStrike();g.blades.cage(h);g.snd.swing(0,1);g.snd.cage()},row:L=>{this.net?.thrown('row',L);if(!this.fp)this.act.strike('R',.2,0);L.forEach((h,i)=>{h.quiet=i%2;g.blades.fly(h)});g.snd.swing(0,1)},swing:i=>this.fp&&this.hands.swing(i%2?[.7,.7]:[-.5,.7],i%2?[-.5,-.6]:[.6,-.6]),twin:on=>{if(this.fp)this.hands.second(!!on);else on?this.act.draw():this.act.sheathe()},other:h=>{if(!this.fp||!h)return;const k=Math.tan(h.th),a=this.over(h.x+k*1.9,1.9),b=this.over(h.x-k*.5,-.5),n=p=>[p[0]/innerWidth*2-1,1-p[1]/innerHeight*2];this.hands.swing(n(a),n(b))},dark:t=>{S.darkT=1;this.lit=S.time+t;g.snd.blow?.()}};
    // own: decided here. echo: online, on the chef's screen: decided on the other one
    this.net=null;this.own=this.duel=new Duel(S,random,on);this.echo=new Echo(S,random,on);
    const ui=e=>e.target?.closest?.('button,select,input,a');
    addEventListener('pointerdown',e=>{if(!this.on||!g.active()||ui(e)||e.button==1||!this.mine(e))return;if(e.button==2){this.special();return}this.keys=false;g.ui.aim(null);this.stroke={id:e.pointerId,x:e.clientX,y:e.clientY,p:[[e.clientX,e.clientY]],ok:true};this.tr={p:this.stroke.p,a:1,live:true}});
    addEventListener('pointermove',e=>{const s=this.stroke;if(!this.on||!s||e.pointerId!==s.id)return;for(const q of e.getCoalescedEvents?.()??[e]){const x=q.clientX,y=q.clientY,l=s.p[s.p.length-1],dx=x-l[0],dy=y-l[1];if(hypot(dx,dy)<3)continue;
        // after a cut the finger may stay down: the next one starts where it turns back
        if(!s.ok){if(s.dx*dx+s.dy*dy<0){s.ok=true;s.p=[[l[0],l[1]],[x,y]];this.tr={p:s.p,a:1,live:true}}continue}s.p.push([x,y]);const a=s.p[0],L=hypot(x-a[0],y-a[1]);if(L>max(74,min(innerWidth,innerHeight)*.17)){s.dx=x-a[0];s.dy=y-a[1];s.ok=false;this.swipe(a,[x,y])}}},{passive:true});
    const up=e=>{const s=this.stroke;if(!s||e.pointerId!==s.id)return;this.stroke=null;if(!this.on||!g.active()||!s.ok)return;const a=s.p[0],b=s.p[s.p.length-1];if(hypot(b[0]-a[0],b[1]-a[1])>18)this.swipe(a,b);else this.swipe([a[0]+6,a[1]-70],[a[0]-6,a[1]+70])};addEventListener('pointerup',up);addEventListener('pointercancel',()=>{this.stroke=null});
    addEventListener('keydown',e=>{if(!this.on)return;if(!this.fp){if(this.net)return;if(!e.repeat&&(e.key==' '||e.key=='Shift')){e.preventDefault();this.special()}return}const k=e.key.toLowerCase(),m={arrowleft:'l',a:'l',arrowright:'r',d:'r',arrowup:'u',w:'u',arrowdown:'d',s:'d'}[k];if(m){this.k[m]=1;this.keys=true;e.preventDefault()}else if(k==' '||k=='enter'){if(ui(e))return;e.preventDefault();if(!e.repeat&&g.active()){if(this.keys)this.stab();else{this.keys=true;this.stab()}}}else if(k=='e'||k=='shift'||k=='x'){if(!e.repeat)this.special()}});
    addEventListener('keyup',e=>{const m={arrowleft:'l',a:'l',arrowright:'r',d:'r',arrowup:'u',w:'u',arrowdown:'d',s:'d'}[e.key.toLowerCase()];if(m)this.k[m]=0});addEventListener('blur',()=>{this.k={};this.stroke=null})}
  /** two people, one screen: a mouse always cuts; fingers cut in the upper part and steer in the lower one */
  mine(e){return this.net?this.fp:this.fp||e.pointerType=='mouse'||e.clientY<innerHeight*LINE}
  /** the chef at the far end does what the second player asks for */
  swing(h){const a=this.act;a.xt=clamp(h.x*.5,-1.4,1.4);if(h.w&&a.duo)a.slam(h.x,h.w);else a.strike(!a.two?'R':a.hand(h.th),h.th,h.x)}
  /** build what only this side needs, before the first run */
  ready(){return this.making??=(async()=>{const h=buildHall();h.group.visible=false;this.g.scene.add(h.group);await this.g.compile(h.group);await this.g.compile(this.g.tofu);this.hall=h})()}
  /** net: the other one is on another screen (net.js); then duo says that this is the tofu's */
  begin(chef,act,id,foe,duo=false,net=null){const{S,blades,cam,ui}=this.g;this.on=true;this.fp=!duo;this.net=net;this.duel=net&&!duo?this.echo:this.own;this.id=id;this.chef=chef;this.act=act;S.side=duo?'duo':'chef';net&&!duo?this.duel.begin(id,foe,net):this.duel.begin(id,foe,duo);S.ev=[];this.g.snd.voice('cook');this.g.snd.hall(true);if(this.fp){this.hands.wear(chef,act,cam);this.hall.group.visible=true;this.face.show(true,-1)}this.k={};this.stroke=null;this.tr=null;this.ax=0;this.lit=-1;this.lt=0;this.out=0;this.said=0;
    if(this.fp){blades.g.from=()=>cam.position.z+1.2;blades.g.fling=()=>V(cam.position.x+(random()-.5)*4.6,cam.position.y+.2+random()*1.6,cam.position.z-1.2)}ui.fury(0,INFO[id].x);ui.cuts(this.duel.n,this.duel.max);ui.trail(null);ui.aim(null)}
  /** back to the ordinary view of things */
  end(){if(!this.on)return;this.on=false;this.fp=false;this.g.S.led=null;this.hands.off();if(this.hall)this.hall.group.visible=false;this.face.show(false);const b=this.g.blades;b.g.from=b.g.fling=null;this.g.ui.aim(null);this.g.ui.trail(null);this.act.reset();this.g.snd.voice(this.id);this.g.snd.hall(false);this.g.S.darkT=0;this.stroke=null}
  /* ---------- aiming ---------- */
  /** the point of the block's plane under a point of the screen */
  under(px,py){const c=this.g.cam,z=this.g.z();this.ray.setFromCamera({x:px/innerWidth*2-1,y:1-py/innerHeight*2},c);const r=this.ray.ray,k=(z-r.origin.z)/(abs(r.direction.z)>1e-4?r.direction.z:1e-4);return[r.origin.x+r.direction.x*k,r.origin.y+r.direction.y*k]}
  over(x,y){const p=V(x,y,this.g.z()).project(this.g.cam);return[(p.x+1)/2*innerWidth,(1-p.y)/2*innerHeight]}
  swipe(a,b){const A=this.under(...a),B=this.under(...b),dx=B[0]-A[0],dy=B[1]-A[1],flip=dy<0?-1:1;let th=atan2(dx*flip,abs(dy));th=clamp(th,-LEAN,LEAN);const mx=(A[0]+B[0])/2,my=clamp((A[1]+B[1])/2,-.4,2.2);this.cut(mx-my*tan(th),th,a,b)}
  stab(){const y=1.9,a=this.over(this.ax+tan(this.ath)*y,y),b=this.over(this.ax-tan(this.ath)*.5,-.5);this.cut(this.ax,this.ath,a,b);this.tr={p:Array.from({length:9},(_,i)=>[lerp(a[0],b[0],i/8),lerp(a[1],b[1],i/8)]),a:1}}
  cut(x,th,a,b){const{ui,snd,cams}=this.g,h=this.duel.cut(x,th);if(this.tr){this.tr.live=false;if(!h)this.tr.a=.35}if(!h){ui.cuts(this.duel.n,this.duel.max);snd.empty?.();return}
    const n=p=>[p[0]/innerWidth*2-1,1-p[1]/innerHeight*2];if(this.fp)this.hands.swing(n(a),n(b));const l=hypot(b[0]-a[0],b[1]-a[1])||1;if(this.fp)cams.jolt(-(b[0]-a[0])/l*1.1,(a[1]-b[1])/l*.8,.7);try{navigator.vibrate?.(9)}catch{}}
  special(){const{S,ui,snd,cams}=this.g;if(!this.on||!this.g.active()||this.duel.fury<1||S.intro>0)return;const x=this.keys?this.ax:S.x;if(!this.duel.special(x))return;ui.fury(0);ui.msg(`${INFO[this.id].x}!`,1300);if(!this.fp){if(!['flurry','grid','row','twin'].includes(this.duel.A.sp))this.act.gridStrike()}else if(!['flurry','twin'].includes(this.duel.A.sp))this.hands.both();S.sh=max(S.sh,.4);cams.jolt(0,-1.4,2);snd.draw?.();try{navigator.vibrate?.([14,20,30])}catch{}}
  /* ---------- what happens to the tofu ---------- */
  hit(lost){this.duel.hit(lost);const n=this.g.snd;n.eep();if(lost>.34)n.cheer(.42);else if(lost>.16)n.ooh(.34);this.face.hurt(this.g.S.t);if(this.duel.fury>=1&&!this.full){this.full=1;this.g.ui.msg(`${INFO[this.id].x} is ready`,1500)}else if(this.duel.fury<1)this.full=0}
  /** it has crossed the board: into the lens with it */
  leap(){const S=this.g.S;S.mode='leap';this.out=1e-4;S.hits=[];S.burns=[];this.g.snd.hup();this.g.snd.ooh(.6);this.g.ui.quiet(true)}
  step(dt,rdt){const{S,cam,cams,ui,tofu}=this.g,D=this.duel,z=this.g.z();
    if(S.mode=='play'){
      if(this.keys&&this.fp&&!(S.intro>0)){const m=(this.k.l||0)-(this.k.r||0),q=(this.k.u||0)-(this.k.d||0);this.kv=lerp(this.kv||0,m,1-exp(-18*rdt));this.ax=clamp(this.ax+this.kv*7.2*rdt,-2.9,2.9);this.ath=clamp(this.ath-q*1.9*rdt,-LEAN,LEAN);const y=2.7;ui.aim([...this.over(this.ax-tan(this.ath)*.25,-.25),...this.over(this.ax+tan(this.ath)*y,y)])}else ui.aim(null);
      ui.cuts(D.n,D.max);ui.fury(D.fury);if(S.time>this.lit)S.darkT=0;const d=this.fp?S.d:0;if(d>140&&this.said<1){this.said=1;ui.msg('Halfway to your face',1800)}if(d>235&&this.said<2){this.said=2;ui.msg('It’s right there!',1800)}}
    if(this.tr){if(!this.tr.live)this.tr.a-=rdt*5.5;ui.trail(this.tr.p,this.tr.a);if(this.tr.a<=0){this.tr=null;ui.trail(null)}}
    if(!this.fp)return;const B=D.bot,near=ss(170,300,S.d),lk=S.mode=='leap'?0:clamp((cam.position.x-S.x)*.12+B.look*.9,-1,1);
    this.face.update(rdt,S.t,S.poly,{look:[lk,B.fear*.6],angry:max(.35+.6*near-B.fear*.9,S.mode=='leap'?1:0),scared:S.mode=='leap'?0:B.fear*(1-.35*near),tired:max(0,1-B.wind)*.95,smile:S.mode=='leap'?1:near*.5*(1-B.fear)});
    this.hall.update(S.t,S.dark)}
  /** the camera, and the hands that hang from it. returns true while the leap is still in the air */
  view(rdt,dt){const{S,cams,cam,tofu}=this.g;if(S.mode=='leap'){this.out+=rdt/.50;const u=min(1,this.out),z=this.g.z(),p=tofu.position,e=u*u;cams.cook(rdt,S,z,{hold:true});p.set(lerp(S.x,cam.position.x,ss(0,1,u)),lerp(0,cam.position.y-.95,e)+1.1*sin(PI*u)*(1-u*.4),lerp(z,cam.position.z+1.35,e));const q=new THREE.Quaternion().setFromAxisAngle(V(1,0,0),-.5*sin(PI*u)),s=1+.10*u;tofu.matrix.compose(p,q,V(s,s*(1+.12*sin(PI*u)),s));tofu.matrixWorldNeedsUpdate=true}
    else cams.cook(rdt,S,this.g.z(),{intro:S.intro>0?1-S.intro/S.len:1,end:S.mode=='dead'?S.lt:0});
    this.hands.update(dt,cam,S.mode=='leap'?this.out:0);return S.mode=='leap'&&this.out<1}
}
