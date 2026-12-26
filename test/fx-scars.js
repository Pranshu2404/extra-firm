// What a slash leaves on the board: a white-hot line that cools through pink and dark red to a faint burnt score.
import * as THREE from 'three';
import {lightMat,noiseGL} from './fx-heat.js';
import {LITE} from './lite.js';
// on phones only as wide as there is something to see: the glow of a hot one reaches further than a cold score
const WIDTH=LITE.on?`float w=2.*max(mix(.036,.13,smoothstep(.04,.5,iA.w)),1.4*max(-(viewMatrix*vec4(iA.x,0.,z,1.)).z,.05)/(projectionMatrix[1][1]*px*.5));`:'float w=.26;';
const V=`attribute vec4 iA,iB;uniform float px;varying vec2 vU;varying float vP,vZ;varying vec4 vA,vB;void main(){float z=mix(iA.y,iA.z,position.y+.5);${WIDTH}vec3 P=vec3(iA.x+position.x*w,.0085,z);vU=vec2(position.x*w,z);vA=iA;vB=iB;
  vec4 c=projectionMatrix*viewMatrix*vec4(P,1.);vP=projectionMatrix[1][1]*px*.5/max(c.w,.05);gl_Position=c;}`;
const F=noiseGL+`uniform float t;varying vec2 vU;varying float vP;varying vec4 vA,vB;void main(){
  float z=vU.y,n=n1(z*2.3+vB.z),f=n1(z*13.+vB.z*3.),x=vU.x+(n-.5)*.008,r=max(.0098*(.85+.3*f),.50/vP),d=abs(x)/r,back=max(vA.z-z,0.);
  float h=vA.w*mix(1.,exp(-back*.045),.8)*(.95+.10*f),ends=smoothstep(0.,.25,vA.z-z)*smoothstep(-30.,-29.7,z);
  // black body, more or less
  vec3 hot=vec3(3.0,2.2,2.0)*smoothstep(.80,1.02,h)+vec3(1.75,.50,.44)*smoothstep(.30,.86,h)+vec3(.62,.060,.030)*smoothstep(.02,.42,h);
  float core=exp(-d*d*.8),gl=exp(-abs(x)/(.030+1./vP));
  float burn=exp(-d*d*.42)*vB.x*(.65+.5*f),lip=exp(-sq(d-2.1)*1.2)*step(0.,x)*vB.x*.05; // a dark groove with a lit lip
  gl_FragColor=vec4((hot*(core+gl*.20)+vec3(.9,.62,.36)*lip+vec3(.055,.020,.008)*burn)*ends,clamp(burn,0.,.8)*ends);}`;
// phones paint the line over the finished picture, in the colours it has there after the film look: dark red, pink, almost white
const F_=noiseGL+`varying vec2 vU;varying float vP;varying vec4 vA,vB;void main(){float z=vU.y,n=n1(z*2.3+vB.z),f=n1(z*13.+vB.z*3.),x=vU.x+(n-.5)*.008,d=abs(x)/max(.0098*(.85+.3*f),.50/vP),back=max(vA.z-z,0.);
  mediump float h=vA.w*(.2+.8*exp(-back*.045))*(.95+.10*f),ends=smoothstep(0.,.25,vA.z-z)*smoothstep(-30.,-29.7,z),s1=smoothstep(.80,1.02,h),s2=smoothstep(.30,.86,h),core=exp(-d*d*.8);
  mediump float s3=smoothstep(.02,.42,h);mediump vec3 P=mix(mix(vec3(.88,.41,.32),vec3(1.,.80,.77),s2),vec3(1.,.93,.88),s1);mediump float o=min(s3*(core*(.60+.10*s2+.2*s1)+exp(-abs(x)/(.030+1./vP))*(.06+.12*s2)),1.)*ends,b=min(exp(-d*d*.42)*vB.x*(.65+.5*f),.8)*(.52-.36*s3)*ends;
  gl_FragColor=vec4(P*o+vec3(.27,.155,.095)*(b*(1.-o)),1.-(1.-b)*(1.-o));}`;
export class Scars{
  constructor(root,n=96){this.n=n;this.i=0;this.l=Array.from({length:n},()=>({x:0,a:0,b:0,h:0,l:0,t:0,s:Math.random()*40}));const g=new THREE.InstancedBufferGeometry(),q=new THREE.PlaneGeometry(1,1);g.index=q.index;g.setAttribute('position',q.attributes.position);
    this.A=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4);this.B=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4);this.A.setUsage(THREE.DynamicDrawUsage);this.B.setUsage(THREE.DynamicDrawUsage);g.setAttribute('iA',this.A);g.setAttribute('iB',this.B);g.instanceCount=0;
    this.mesh=new THREE.Mesh(g,lightMat({vertexShader:V,fragmentShader:LITE.on?F_:F,...(LITE.on?{userData:{looks:1}}:{}),blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor}));this.mesh.frustumCulled=false;this.mesh.renderOrder=3;this.mesh.name='fx-scars';root.add(this.mesh);this.g=g}
  add(x,a,red=0){const s=this.l[this.i++%this.n];Object.assign(s,{x,a,b:a,h:1,l:1,t:0,red,up:1});return s}
  clear(){for(const s of this.l){s.h=0;s.l=0}}
  /** `hide(x)`: true while an invisible slash is still on its way along x */
  update(dt,hide){let k=0;const A=this.A.array,B=this.B.array;for(const s of this.l){if(!s.l)continue;if(s.up)s.t=0;else s.t+=dt;s.up=0;s.h=Math.max(0,s.h-dt*(.24+.5*s.h));s.l=Math.max(.16,s.l-dt*.055);if(s.b-s.a<.02||Math.abs(s.x)>2.55||hide?.(s.x))continue;
      A[k*4]=s.x;A[k*4+1]=s.a;A[k*4+2]=s.b;A[k*4+3]=s.h;B[k*4]=s.l*.62;B[k*4+1]=s.red||0;B[k*4+2]=s.s;k++}
    this.g.instanceCount=k;this.mesh.visible=this.g.instanceCount>0;if(k){this.A.needsUpdate=this.B.needsUpdate=true}}
}
