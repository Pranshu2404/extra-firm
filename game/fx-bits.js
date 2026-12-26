// Loose matter: curds and flakes (lit geometry), water, sparks and mist (sprites). Simulated on the CPU, one draw call per kind.
import * as THREE from 'three';
import {lightMat,noiseGL,view} from './fx-heat.js';
import {curdMaterial} from './tofu-look.js';
import {smokeTex} from './kitchen.js';
const R=Math.random,V3=THREE.Vector3,TAU=Math.PI*2;
export const floorAt=(x,z)=>Math.abs(x)<2.6&&z<14?0:x<-2.95&&x>-5.8?-.78:-.69;

/* ---------- sprites: camera-facing quads with position, velocity, age ---------- */
const SV=`attribute vec4 iP,iV,iE;uniform float px;varying vec2 q;varying vec4 vE;varying float vS,vPx;`;
class Sprites{
  constructor(root,n,mat,ord,step){this.n=n;this.i=0;this.step=step;this.k=0;this.l=Array.from({length:n},()=>({p:new V3(),v:new V3(),s:0,t:9,T:1,e:0,g:0,k:0,m:0}));const g=this.g=new THREE.InstancedBufferGeometry(),pl=new THREE.PlaneGeometry(2,2);g.index=pl.index;g.setAttribute('position',pl.attributes.position);
    for(const k of['iP','iV','iE']){const a=this[k]=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,a)}g.instanceCount=0;this.mesh=new THREE.Mesh(g,mat);this.mesh.frustumCulled=false;this.mesh.renderOrder=ord;root.add(this.mesh)}
  /** s size, T life, g gravity, k drag */
  add(p,v,s,T,g,k){const o=this.l[this.i++%this.n];o.p.copy(p);o.v.copy(v);o.s=s;o.T=T;o.t=0;o.g=g;o.k=k;o.e=R()*40;o.m=0;return o}
  clear(){for(const o of this.l)o.t=9e9}
  update(dt){let k=0;const P=this.iP.array,V=this.iV.array,E=this.iE.array;for(const o of this.l){if(o.t>=o.T)continue;o.t+=dt;if(o.t>=o.T)continue;if(!o.m){const d=Math.exp(-o.k*dt);o.v.multiplyScalar(d);o.v.y-=o.g*dt;o.p.addScaledVector(o.v,dt)}if(this.step?.(o,dt)===false)continue;
      const j=k*4;P[j]=o.p.x;P[j+1]=o.p.y;P[j+2]=o.p.z;P[j+3]=o.s;V[j]=o.v.x;V[j+1]=o.v.y;V[j+2]=o.v.z;V[j+3]=o.m;E[j]=o.t/o.T;E[j+1]=o.e;E[j+2]=o.t;E[j+3]=o.a??1;k++}
    this.k=k;this.g.instanceCount=k;this.mesh.visible=this.g.instanceCount>0;if(k)this.iP.needsUpdate=this.iV.needsUpdate=this.iE.needsUpdate=true}
}
// water: a clear drop, stretched along its flight; dark in the middle, bright where it focuses the light, one hard highlight
const DROPV=SV+`varying vec2 vN;void main(){q=position.xy;vE=iE;vec4 c=viewMatrix*vec4(iP.xyz,1.);vPx=projectionMatrix[1][1]*px*.5/max(-c.z,.05);
  if(iV.w>.5){float g=iP.w*(1.5+iV.w*.25);vec3 P=vec3(iP.x+position.x*g*1.1,iP.y+.004,iP.z-position.y*g*.95);vN=vec2(0.,1.);vS=iP.w*vPx;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);return;}
  vec3 v=mat3(viewMatrix)*iV.xyz;float sp=length(v.xy);vec2 d=sp>.01?v.xy/sp:vec2(0.,1.);float st=1.+min(sp*.075,2.6),s=max(iP.w,.55/vPx);vN=d;
  c.xy+=d*position.y*s*st+vec2(-d.y,d.x)*position.x*s/sqrt(st)*(position.y>0.?1.:.72);vS=s*vPx;gl_Position=projectionMatrix*c;}`;
const DROPF=`varying vec2 q;varying vec4 vE;varying float vS,vPx;varying vec2 vN;void main(){float r=length(q);if(r>1.)discard;float aa=smoothstep(1.,1.-min(.9,1.6/max(vS,1.)),r),z=sqrt(max(1.-r*r,0.));
  vec2 n=vec2(q.y*vN.x-q.x*vN.y,q.y*vN.y+q.x*vN.x); // back to the upright frame
  float hi=smoothstep(.34,.10,length(n-vec2(-.30,.42))),hi2=smoothstep(.20,.05,length(n-vec2(.34,.18)))*.5,foc=smoothstep(.15,.95,-n.y*.9+.1)*smoothstep(1.02,.55,r),rim=pow(1.-z,2.6),fade=smoothstep(1.,.72,vE.x);
  vec3 c=vec3(1.,.97,.92)*(hi+hi2)*2.6+vec3(.95,.92,.86)*foc*.50+vec3(.55,.62,.70)*rim*.42+vec3(.06,.07,.08);
  gl_FragColor=vec4(c*aa*fade,(.16+.34*rim)*aa*fade);}`;
// sparks: thin hot lines along their flight
const SPKV=SV+`void main(){q=position.xy;vE=iE;vec4 c=viewMatrix*vec4(iP.xyz,1.),b=viewMatrix*vec4(iP.xyz-iV.xyz*.035,1.);vPx=projectionMatrix[1][1]*px*.5/max(-c.z,.05);vec2 d=c.xy-b.xy;float l=length(d);d=l>1e-4?d/l:vec2(0.,1.);float w=max(iP.w,.75/vPx)*2.4;
  vS=1.;vec4 m=mix(b,c,position.y*.5+.5);m.xy+=d*position.y*w*.5+vec2(-d.y,d.x)*position.x*w;gl_Position=projectionMatrix*m;}`;
const SPKF=`varying vec2 q;varying vec4 vE;varying float vS,vPx;void main(){float h=1.-vE.x,x=exp(-q.x*q.x*7.)*smoothstep(-1.,.7,q.y)*smoothstep(1.,.8,q.y);vec3 c=mix(vec3(1.6,.16,.05),vec3(3.4,1.9,1.35),smoothstep(.35,1.,h));gl_FragColor=vec4(c*x*h*vE.w,x*h*.3*vE.w);}`;
// mist: soft, lit, short-lived
const PUFV=SV+`varying float vR;void main(){q=position.xy;vE=iE;vec4 c=viewMatrix*vec4(iP.xyz,1.);vPx=1.;vS=1.;float g=iP.w*(.45+1.5*sqrt(iE.x)),a=iE.y+iE.z*.35;c.xy+=mat2(cos(a),-sin(a),sin(a),cos(a))*position.xy*g;vR=smoothstep(.3,2.,-c.z);gl_Position=projectionMatrix*c;}`;
const PUFF=`uniform sampler2D m;uniform vec3 tint;varying vec2 q;varying vec4 vE;varying float vS,vPx,vR;void main(){float d=texture2D(m,q*.46+.5).a*smoothstep(1.,.35,length(q)),f=smoothstep(0.,.08,vE.x)*pow(max(1.-vE.x,0.),1.6)*vE.w*vR*d;gl_FragColor=vec4(tint*f*.62,f*.55);}`;

export class Bits{
  constructor(root){this.root=root;this.onWater=null;
    // curds: a few big ones with enough triangles for a close-up, many small ones
    const mk=(det,n)=>{const b=new THREE.IcosahedronGeometry(1,det),m=new THREE.InstancedMesh(new THREE.BufferGeometry().copy(b),this.mat??=curdMaterial(),n);m.geometry.setAttribute('iS',new THREE.InstancedBufferAttribute(new Float32Array(n),1));m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.frustumCulled=false;m.castShadow=true;m.receiveShadow=false;m.count=0;root.add(m);
      return{m,n,i:0,l:Array.from({length:n},()=>({p:new V3(),v:new V3(),q:new THREE.Quaternion(),w:new V3(),s:new V3(),t:9,T:1,r:0,e:0,rest:0,k:0}))}};
    this.big=mk(3,70);this.small=mk(1,300);
    const land=(o,dt)=>{if(o.m){o.s-=dt*o.s*.55;return}const y=floorAt(o.p.x,o.p.z);if(o.p.y<y+.01&&o.p.y>y-.6&&o.v.y<0){if(y<-.75){this.onWater?.(o.p.x,o.p.z,.12);o.t=o.T;return false}if(o.s<.012||R()<.5){o.t=o.T;return false}o.p.y=y;o.m=1+R();o.t=0;o.T=1.2+R()*1.6}};
    this.drops=new Sprites(root,280,lightMat({vertexShader:DROPV,fragmentShader:DROPF}),4,land);
    this.sparks=new Sprites(root,140,lightMat({vertexShader:SPKV,fragmentShader:SPKF}),6,o=>{const y=floorAt(o.p.x,o.p.z);if(o.p.y<y+.02&&o.v.y<0){o.p.y=y+.02;o.v.y*=-.35;o.v.x*=.6;o.v.z*=.6}});
    this.tint={value:new THREE.Color(1,.92,.80)};this.mist=new Sprites(root,44,lightMat({vertexShader:PUFV,fragmentShader:PUFF,uniforms:{m:{value:smokeTex()},tint:this.tint}}),5);
    this.M=new THREE.Matrix4();this.Q=new THREE.Quaternion();this.W=new THREE.Vector3();this.S=new V3();this.a=new V3();this.b=new V3()}
  curd(p,v,r,flat=0,k=.6){const P=r>.034?this.big:this.small,o=P.l[P.i++%P.n];o.p.copy(p);o.v.copy(v);o.r=r;o.e=R()*60;o.t=0;o.T=2.2+R()*2.4;o.rest=0;o.k=k;o.w.set(R()-.5,R()-.5,R()-.5).multiplyScalar(22);o.q.set(R()-.5,R()-.5,R()-.5,R()-.5).normalize();
    const e=.75+R()*.6;flat?o.s.set(r*1.35*e,r*(.26+R()*.2),r*1.15/e):o.s.set(r*e,r*(.72+R()*.35),r/e);o.flat=flat;return o}
  stepCurds(P,dt){let k=0;const S=P.m.geometry.attributes.iS.array;for(const o of P.l){if(o.t>=o.T)continue;o.t+=dt;if(o.t>=o.T)continue;
      if(!o.rest){const d=Math.exp(-o.k*dt);o.v.x*=d;o.v.z*=d;o.v.y=o.v.y*d-24*dt;o.p.addScaledVector(o.v,dt);const w=o.w,h=dt*.5,q=o.q;q.set(q.x+h*(w.x*q.w+w.y*q.z-w.z*q.y),q.y+h*(w.y*q.w+w.z*q.x-w.x*q.z),q.z+h*(w.z*q.w+w.x*q.y-w.y*q.x),q.w-h*(w.x*q.x+w.y*q.y+w.z*q.z)).normalize();
        const y=floorAt(o.p.x,o.p.z),r=o.s.y*.8;if(o.p.y<y+r&&o.p.y>y-.6&&o.v.y<0){if(y<-.75){this.onWater?.(o.p.x,o.p.z,.10+o.r*2);o.p.y=y-.01;o.rest=2;o.t=Math.max(o.t,o.T-1.2)}
          else{o.p.y=y+r;const hit=-o.v.y;o.v.y=hit>4?hit*.16:0;o.v.x*=.42;o.v.z*=.42;o.w.multiplyScalar(.35);if(hit<2.2){o.rest=1;o.yaw=R()*TAU}}}}
      else{o.v.x*=Math.exp(-9*dt);o.v.z*=Math.exp(-9*dt);o.p.x+=o.v.x*dt;o.p.z+=o.v.z*dt;this.Q.setFromAxisAngle(this.b.set(0,1,0),o.yaw||0);o.q.slerp(this.Q,1-Math.exp(-16*dt))}
      const f=Math.min(1,(o.T-o.t)*2.2),sq=o.rest==1?1-.22*Math.min(1,o.t):1;this.S.set(o.s.x*f*(2-sq),o.s.y*f*sq,o.s.z*f*(2-sq));this.M.compose(o.p,o.q,this.S);P.m.setMatrixAt(k,this.M);S[k]=o.e;k++}
    P.m.count=k;P.m.visible=P.m.count>0;if(k){P.m.instanceMatrix.needsUpdate=true;P.m.geometry.attributes.iS.needsUpdate=true}}
  update(dt){this.stepCurds(this.big,dt);this.stepCurds(this.small,dt);this.drops.update(dt);this.sparks.update(dt);this.mist.update(dt);const r=view.red.value;this.tint.value.setRGB(1,.92-.30*r,.80-.42*r)}
  clear(){for(const P of[this.big,this.small])for(const o of P.l)o.t=9e9;this.drops.clear();this.sparks.clear();this.mist.clear()}
}
