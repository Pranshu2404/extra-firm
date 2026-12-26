// What only some of the chefs do: cuts that stay on fire (Kiln), blades that take a whole slab (Bruno), knives in flight (Julien).
import * as THREE from 'three';
import {lightMat,poolMat,noiseGL} from './fx-heat.js';
const {min,max,abs,tan,cos,sin,exp,random,PI}=Math,V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const inst=(names,n)=>{const g=new THREE.InstancedBufferGeometry(),q=new THREE.PlaneGeometry(1,1,1,8);g.index=q.index;g.setAttribute('position',q.attributes.position);const o={g};for(const k of names){const a=o[k]=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,a)}g.instanceCount=0;return o};
const mesh=(root,g,m,ord,name)=>{const x=new THREE.Mesh(g,m);x.frustumCulled=false;x.renderOrder=ord;x.name=name;root.add(x);return x};

/* ---------- a line of fire along the board ---------- */
const M=36;
export class Fires{
  constructor(root,n=8){this.l=Array.from({length:n},()=>({on:0,h:0}));const A=this.A=inst(['iA','iB'],n*M),B=this.B=inst(['iA'],n);
    // flames turn to the eye about their own upright axis and lean with the cut
    this.m=mesh(root,A.g,lightMat({blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,vertexShader:`attribute vec4 iA,iB;varying vec2 q;varying vec4 vB;varying float vS;void main(){float y=position.y+.5;vec3 P=vec3(iA.x,.0,iA.y),d=normalize(vec3(cameraPosition.x-P.x,0.,cameraPosition.z-P.z)),r=vec3(d.z,0.,-d.x);
        float h=iB.y*iB.x;P+=r*position.x*(.62+.25*iB.w)*(.5+.5*iB.x);P.x+=iA.z*y*h;P.y+=y*h-.03;q=vec2(position.x*2.,y);vB=iB;vS=iA.w;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
      fragmentShader:noiseGL+`uniform float t;varying vec2 q;varying vec4 vB;varying float vS;void main(){float y=q.y,T=t*2.6+vS*7.;
        // tongues: two sizes of noise climbing at different speeds pull the outline apart, more and more towards the tip
        float w=n2(vec2(q.x*1.5+vS*13.,y*1.7-T))*.60+n2(vec2(q.x*3.9+vS*5.,y*4.1-T*1.8))*.40,x=q.x+(w-.5)*(.30+1.25*y),wide=.62*(1.-pow(y,1.35))*smoothstep(-.10,.26,y);
        float f=(1.-abs(x)/max(wide,.02))*(.62+.85*w)-y*y*.55;f*=smoothstep(.0,.20,y+w*.10);f=clamp(f,0.,1.4);float cv=smoothstep(.03,.40,f)*.88;
        vec3 c=mix(vec3(1.55,.24,.02),vec3(2.2,.95,.14),smoothstep(.16,.62,f));c=mix(c,vec3(2.7,2.0,.95),smoothstep(.62,1.12,f));c=c*cv+vec3(.05,.14,.60)*exp(-y*13.)*(1.-smoothstep(.1,.5,abs(q.x)))*.5;
        gl_FragColor=vec4(c,cv)*vB.z;}`}),6,'fx-fire');
    this.p=mesh(root,B.g,poolMat({vertexShader:`attribute vec4 iA;varying float x,z;varying float k;void main(){vec3 P=vec3(iA.x+position.x*3.4,.011,mix(-30.,14.,position.y+.5));x=position.x*3.4;z=P.z;k=iA.y;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
      fragmentShader:noiseGL+`uniform float t;varying float x,z,k;void main(){float f=.75+.45*n2(vec2(z*.8,t*9.));gl_FragColor=vec4(vec3(1.9,.62,.14)*k*f*(1./(abs(x)*2.2+.16)-1./(3.9))*.55*smoothstep(1.7,1.2,abs(x)),1.);}`}),2,'fx-fireglow');
    this.embers=null}
  /** x where it burns, th the lean of the cut, T for how long */
  add(x,th,T){const f=this.l.find(q=>!q.on)||this.l[0];return Object.assign(f,{on:1,x,th,T,t:0,h:0,out:0,z0:0,s:random()*9})}
  /** put it out: hiss and gone */
  end(f){if(f&&f.on)f.out=f.out||1e-4}
  clear(){for(const f of this.l)f.on=0}
  update(dt,tz){let k=0,b=0;const A=this.A.iA.array,B=this.A.iB.array,P=this.B.iA.array;for(const f of this.l){if(!f.on)continue;f.t+=dt;if(f.t>f.T)f.out=f.out||1e-4;if(f.out)f.out+=dt;const h=min(1,f.t*9)*(f.out?max(0,1-f.out*4.5):1);if(f.out&&h<=0){f.on=0;continue}f.h=h;
      const z1=Math.floor((tz+6.5)/.42)*.42;for(let i=0;i<M;i++){const z=z1-i*.42-Math.max(0,i-16)**2*.055,s=Math.abs(sin(Math.round(z1/.42-i)*12.9898+f.s*3.7)*43.758)%1,near=exp(-abs(z-tz)*.10);if(z<-29.6||abs(f.x)>2.6)continue;A[k*4]=f.x+(s-.5)*.16;A[k*4+1]=z+(s-.5)*.3;A[k*4+2]=tan(f.th)*.55;A[k*4+3]=s;B[k*4]=h*(.50+.75*s);B[k*4+1]=1.05+.55*near;B[k*4+2]=h*(.55+.45*near);B[k*4+3]=s;k++}
      P[b*4]=f.x;P[b*4+1]=h;b++}
    this.A.g.instanceCount=k;this.B.g.instanceCount=b;this.m.visible=this.p.visible=k>0;if(k)this.A.iA.needsUpdate=this.A.iB.needsUpdate=this.B.iA.needsUpdate=true}
}
/* ---------- the air between two edges that travel together ---------- */
export class Panes{
  constructor(root,n=20){this.l=[];this.n=n;const A=this.A=inst(['iA','iB'],n);
    this.m=mesh(root,A.g,lightMat({depthTest:true,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,vertexShader:`attribute vec4 iA,iB;varying vec2 q;varying vec4 vB;void main(){float y=(position.y+.5)*6.6;q=vec2(position.x+.5,y);vB=iB;vec3 P=vec3(mix(iA.x,iA.y,position.x+.5)+sin(iA.z)*y,cos(iA.z)*y,iA.w-.028*sq_(max(0.,y-1.9)));gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`.replace('sq_(','pow2(').replace('void main','float pow2(float x){return x*x;}void main'),
      fragmentShader:noiseGL+`uniform float t;uniform vec3 tc;varying vec2 q;varying vec4 vB;void main(){float e=min(q.x,1.-q.x),up=smoothstep(6.4,1.2,q.y)*smoothstep(.0,.1,q.y+.02);float s=n2(vec2(q.x*9.+vB.z,q.y*.7-t*13.)),b=n2(vec2(q.x*34.+vB.z,q.y*.35-t*22.));
        float f=.30+.55*s*s+.5*b*b*b+.55*exp(-e*16.);vec3 c=mix(vec3(.62,.66,.78)*tc*tc,vec3(1.0,.09,.10),vB.y);gl_FragColor=vec4(c*f*up*vB.x,0.);}`}),4,'fx-pane')}
  take(){const p={a:0};if(this.l.length<this.n)this.l.push(p);return p}
  give(p){const i=this.l.indexOf(p);if(i>=0)this.l.splice(i,1)}
  clear(){this.l.length=0}
  update(){let k=0;const A=this.A.iA.array,B=this.A.iB.array;for(const p of this.l){if(!(p.a>.002))continue;A[k*4]=p.x-p.w/2;A[k*4+1]=p.x+p.w/2;A[k*4+2]=p.th;A[k*4+3]=p.z;B[k*4]=p.a;B[k*4+1]=p.red||0;B[k*4+2]=p.s??=random()*9;k++}
    this.A.g.instanceCount=k;this.m.visible=k>0;if(k)this.A.iA.needsUpdate=this.A.iB.needsUpdate=true}
}
/* ---------- knives on their way ---------- */
const q=new THREE.Quaternion(),q2=new THREE.Quaternion(),q3=new THREE.Quaternion(),X=V(1,0,0),Z=V(0,0,1),m=new THREE.Matrix4(),sc=V(),O=V(0,-99,0),p2=V();
export class Darts{
  constructor(root,n=44){this.root=root;this.n=n;this.l=[];this.g=null}
  /** the parts of the knife that flies: [[geometry, material], ...] */
  use(parts){if(this.g||!parts)return;this.g=parts.map(([g,mt])=>{const o=new THREE.InstancedMesh(g,mt,this.n);o.castShadow=true;o.frustumCulled=false;o.visible=false;o.name='fx-dart';o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.root.add(o);return o})}
  take(){const d={p:V(0,-99,0),th:0,k:1,s:random()*6,roll:0};if(this.g&&this.l.length<this.n)this.l.push(d);return d}
  give(d){const i=this.l.indexOf(d);if(i>=0)this.l.splice(i,1)}
  clear(){this.l.length=0}
  update(){if(!this.g)return;const n=this.l.length;for(let i=0;i<n;i++){const d=this.l[i];q.setFromAxisAngle(Z,-d.th).multiply(q2.setFromUnitVectors(X,Z)).multiply(q2.setFromAxisAngle(X,PI+d.roll));if(d.face>0)q.slerp(q3.setFromAxisAngle(Z,d.dir||0),d.face);sc.setScalar(max(.001,d.k));this.g[0].setMatrixAt(i,m.compose(d.p,q,sc));p2.set(-.42*d.k,0,0).applyQuaternion(q).add(d.p);sc.set(d.k,d.k*.72,d.k*.72);this.g[1]?.setMatrixAt(i,m.compose(p2,q,sc))}
    for(const o of this.g){o.count=n;o.visible=n>0;if(n)o.instanceMatrix.needsUpdate=true}}
}
