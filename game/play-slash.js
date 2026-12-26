// Slashes on screen and in the ear. The director decides when and where; this drives the effects in fx.js and the flight
// sounds in audio.js. fx.js reads the character of a slash from its first look(): wake from .5 up = an ordinary one,
// hardly any wake = invisible, red = a warning line that waits in the block's plane and flashes when it cuts.
import * as THREE from 'three';
import {ss,lerp} from './play-cam.js';
const {min,max,sin,cos,tan,abs,exp,random}=Math;
/** the fan of waiting knives: the spot they point at, how far from it they hang, and how far it opens to each side */
const FAN={y:1.2,r:6.1,a:1.10};

export class Blades{
  /** g: {S, fx, act, snd, z(): the block's z, chefZ} */
  constructor(g){this.g=g;this.cages=0;this.V=new THREE.Vector3()}
  get l(){return this.g.S.fly}
  clear(){for(const o of this.l)o.end?.();this.g.S.fly=[]}
  put(o){this.l.push(o);return o}
  step(dt){const L=this.l;for(let i=L.length-1;i>=0;i--)if(!L[i].up(dt)){L[i].end();L.splice(i,1)}}
  from(){return this.g.from?this.g.from():this.g.chefZ+2.4+(this.g.act?.z||0)}
  /** one sound for one blade: silent for good once `end` has been called, whatever ended it */
  hear(x,quiet){const f=this.g.snd?.fly?.(x/2.6,quiet?1:0)||(()=>{});return f}

  /** a knife that leaves the ring and rides ahead of its slash; null for anybody who keeps hold of theirs */
  dart(h){const{fx,act}=this.g;if(!act?.fling||!act.c.halo||!fx.darts.g)return null;const p=this.g.fling?this.g.fling():act.fling(this.V);if(!p)return null;const d=fx.darts.take(),a=p.clone(),sg=h.x<a.x?-1:1;d.th=h.th;
    return{up:(u,z)=>{const e=ss(0,.42,u),y=1.75,x=h.x+tan(h.th)*y;d.p.set(lerp(a.x,x,e)+sg*1.1*sin(min(1,u/.42)*Math.PI),lerp(a.y,y,e)+1.0*sin(min(1,u/.42)*Math.PI),max(a.z,z+.55));d.th=h.th*e;d.roll=(1-e)*7;d.k=u>1?max(0,1-(z-this.g.z()-1.5)*.35):1},end:()=>fx.darts.give(d)}}
  /** a knife leaves the ring and waits in the air, one of n. Together they open like a fan, from the middle outwards: always the same distance from one to
   *  the next, and every point aimed at the same spot */
  gather(n){const{S,fx,act}=this.g,p=fx.darts.g&&act?.fling?.(this.V,true);if(!p)return;const i=this.l.filter(o=>o.wait&&!o.h).length,d=fx.darts.take(),a=p.clone(),k=(n%2?Math.ceil(i/2):(i>>1)+.5)*(i%2?1:-1),A=k*FAN.a*2/(n-1),o={x:sin(A)*FAN.r,y:FAN.y+cos(A)*FAN.r,lean:A*.5,t0:S.time,h:null,go:0,wait:1,dir:-Math.PI/2-A};
    Object.assign(o,{up:()=>{const tz=this.g.z(),z0=tz-7.4,e=ss(0,.5,S.time-o.t0),b=.07*sin(S.t*2.1+k*.3);d.dir=o.dir;d.k=1.25;if(!o.h){d.face=e;d.p.set(lerp(a.x,o.x,e)+b*sin(A)*e,lerp(a.y,o.y,e)+.8*sin(e*Math.PI)+b*cos(A)*e,lerp(a.z,z0,e));d.th=o.lean*e;d.roll=(1-e)*6;return true}
        // told where to cut: it turns to its line, draws back, and goes
        const h=o.h,T=h.t-o.go,u=(S.time-o.go)/T,m=ss(.05,.55,u),s=(S.time-h.t)/.21+1,z1=z0-1.3*ss(.5,.82,u);d.face=1-ss(.0,.42,u);d.th=lerp(o.lean,h.th,m);d.roll=0;d.p.set(lerp(o.x,h.x+tan(h.th)*1.7,m)+b*sin(A)*(1-m),lerp(o.y,1.7,m)+b*cos(A)*(1-m),s<=0?z1:z1+(tz+.3-z1)*s);d.k=s>1?max(0,1.25-(s-1)*1.1):1.25;return s<2},end:()=>fx.darts.give(d)});this.put(o)}
  /** and now they know where to go: L are the lines */
  release(L){this.g.act?.back?.();const w=this.l.filter(o=>o.wait&&!o.h).sort((a,b)=>a.x-b.x),q=[...L].sort((a,b)=>a.x-b.x);w.forEach((o,i)=>{o.h=q[Math.min(q.length-1,Math.round((i+.5)/w.length*q.length-.5))];o.go=this.g.S.time})}
  /** where the edges of this one are: one, or the two sides of a slab */
  edges(h){return h.w?[h.x-h.w/2,h.x+h.w/2]:[h.x]}

  /** a slash in flight; it reaches the block exactly at h.t and flies on past the camera */
  fly(h){const{S,fx}=this.g,E=this.edges(h),L=[],gl=h.glow||1,gw=.55+.45*gl;for(const x of E){const s=fx.take();if(s)L.push({s,x,mark:h.quiet?null:fx.scar(x,-30)})}if(!L.length)return;const z0=this.from(),t0=h.t-h.T,hear=this.hear(h.x,h.blind||h.show),D=this.dart(h),P=h.w?fx.panes.take():null;for(const{s,x}of L)s.on(x,z0,h.th);if(P)Object.assign(P,{x:h.x,w:h.w,th:h.th});
    this.put({h,up:()=>{if(h.dead)return false;const age=S.time-t0,u=age/max(.05,h.t-t0),tz=this.g.z(),z=lerp(z0,tz,u),dz=z-tz,near=ss(-7,1,dz),gone=1-ss(3.5,6.4,dz);hear(u<1?u:9);
        let a=min(1,age*12)*gone,w=(.5+.5*near)*gone;if(h.blind){a*=max(ss(.13,.02,age),ss(-1.8,-.3,dz),.035);w*=a*a}
        // it thins out and is gone before it gets here; the score it left on the board stops where it was last seen
        let seen=1;if(h.fade){seen=max(1-ss(h.fade*.72,h.fade,u),ss(-1.5,-.3,dz));a*=max(seen,.02);w*=seen*seen}
        for(const{s,mark}of L){s.g.position.z=z;if(mark&&(seen>.3||u>=1)){mark.b=min(13,max(-30,z));mark.h=1;mark.up=1}s.look(a*gl,(.55+near)*(h.w?1.25:1)*gw,w,a,0)}
        if(P){P.z=z;P.a=a*(.10+.30*near)*(u<1?1:exp(-(u-1)*14))}D?.up(u,z);return dz<6.5},end:()=>{hear(9);for(const{s}of L)fx.give(s);if(P)fx.panes.give(P);D?.end()}})}

  /** a red line waits in the block's plane, then burns white as it cuts; the blade itself is a faint streak flying in */
  hang(h,ghost=true){const{S,fx}=this.g,E=this.edges(h),L=[],gl=h.glow||1;for(const x of E){const s=fx.take(),q=ghost?fx.take():null;if(s)L.push({s,x,g:q,mark:null})}if(!L.length)return;const z0=this.from(),t0=h.t-h.T,w=h.final?random()*.22:0,r=random()*6,hear=ghost?this.hear(h.x,1):()=>{},D=this.dart(h),P=h.w?fx.panes.take():null;for(const o of L){o.s.on(o.x,0,h.th);o.g?.on(o.x,z0,h.th)}if(P)Object.assign(P,{x:h.x,w:h.w,th:h.th,red:1});
    this.put({h,up:()=>{const u=(S.time-t0)/h.T,tz=this.g.z(),z=lerp(z0,tz,u),n=ss(-14,0,z-tz);hear(u<1?u:9);D?.up(u,z);let on=true;
        for(const o of L){const s=o.s;s.g.position.z=tz+.56;
          if(o.g){const g=o.g;if(u>.98){fx.give(g);o.g=null}else{g.g.position.z=z;g.look(max(.01,min(1,u*8)*(.10+.30*n)),.55+.2*n,g.n?.10+.5*n:.5,.25*n,0)}}
          if(u<1){let a=ss(w,w+(h.final?.25:.14),u);if(h.fade)a*=max(.0,1-ss(h.fade*.8,h.fade,u));s.look(a*(.34+.5*u*u+.08*sin(S.t*40+r))*gl,(.6+.3*u)*(h.w?1.2:1)*(.7+.3*gl),.25*a,a*.6,1);if(P){P.z=tz+.56;P.a=a*(.10+.16*u*u)}continue}
          if(!o.mark){o.mark=fx.scar(o.x,-30);o.mark.b=13}const f=(S.time-h.t)/.34,k=max(0,1-f);s.look(k**1.5*1.5,1.9*(1-f*.5),k,k,max(0,min(1,f*1.4-.2)));if(P){P.a=k*k*.9;P.red=min(1,f*2)}on=f<1}
        return on},
      end:()=>{hear(9);for(const o of L){fx.give(o.s);if(o.g)fx.give(o.g)}if(P)fx.panes.give(P);D?.end()}})}
  /** the cut is on fire for a while: flames along the board and a bright line in the block's plane, which is what to stay clear of */
  burn(b){const{S,fx}=this.g,s=fx.take(),f=fx.fires.add(b.x,b.th,b.t1-S.time);if(!s)return b;s.on(b.x,0,b.th);b.fire=f;let k=1;
    this.put({h:b,up:()=>{const tz=this.g.z(),left=b.t1-S.time;if(b.out||left<=0){fx.fires.end(f);k-=.2}const a=min(1,(S.time-b.t0+.1)*6)*max(0,k)*(left<.22?.4+.6*max(0,left/.22):1);s.g.position.z=tz+.56;s.look(max(.001,a*(.50+.10*sin(S.t*31+b.x*9)+.08*sin(S.t*53))),.95,.0,a*.8,.0);return k>0},end:()=>{fx.fires.end(f);fx.give(s)}});return b}

  /** the dicing cage */
  cage(h){const{S,fx}=this.g,g=fx.grid(this.cages++),z0=this.from(),t0=h.t-h.T,n=h.grid.n,hear=this.hear(h.grid.x),M=Array.from({length:n},(_,i)=>fx.scar(h.grid.x+(i/(n-1)-.5)*h.grid.g,-30));g.position.set(h.grid.x,0,z0);g.visible=true;
    this.put({h,up:()=>{const age=S.time-t0,u=age/h.T,tz=this.g.z(),z=lerp(z0,tz,u);g.position.set(h.grid.x,0,z);hear(u<1?u:9);fx.gridLook(min(1,age*9)*(1-ss(3,6,z-tz))*.8,1,g);for(const m of M){m.b=min(13,max(-30,z));m.h=.8;m.up=1}return z<tz+6.2},end:()=>{hear(9);g.visible=false}})}
}
