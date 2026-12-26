// The dicing cage: a crisp luminous lattice box with two echoes trailing behind it, thin lines and dark gaps.
// When it reaches the block the whole lattice flashes in place, exactly where it cuts, while the box itself flies on.
import * as THREE from 'three';
import {lightMat,noiseGL} from './fx-heat.js';
const ss=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
const VSH=`attribute vec4 sA,sB;uniform float px,t,uA,uR,uGrow,uFar;varying float vD,vR,vP,vS,vK,vL;void main(){
  float s=position.x,lay=sB.w;vec3 A=sA.xyz,B=sB.xyz;A.z*=uGrow;B.z*=uGrow;vec3 P=mix(A,B,s),Q=mix(A,B,s+.02);
  mat4 M=projectionMatrix*modelViewMatrix;vec4 a=M*vec4(P,1.),b=M*vec4(Q,1.);float asp=projectionMatrix[1][1]/projectionMatrix[0][0];
  vec2 d=(b.xy/max(b.w,.05)-a.xy/max(a.w,.05))*vec2(asp,1.);d/=max(length(d),1e-6);vP=projectionMatrix[1][1]*px*.5/max(a.w,.05);
  float tip=.35+.65*smoothstep(0.,.07,s)*smoothstep(1.,.93,s);vR=max(uR*sA.w*tip*vP,.55);float W=vR*3.2+vP*.06+3.;
  vD=(position.y*2.-1.)*W;vS=s;vK=lay;vL=sA.w;gl_Position=a;gl_Position.xy+=vec2(-d.y/asp,d.x)*vD*2./px*a.w;}`;
const FSH=noiseGL+`uniform float t,uA,uFar;varying float vD,vR,vP,vS,vK,vL;void main(){float d=abs(vD);
  float core=smoothstep(vR+.70,vR-.60,d),in1=exp(-max(d-vR*.7,0.)/(vR*.55+.8)),out1=exp(-d/(vP*.035+1.4));
  // the echoes fade, and step back while the cage is small: gaps have to stay dark
  float echo=vK<.5?1.:(vK<1.5?.50:.26)*smoothstep(26.,60.,vP);if(vL<.5)echo*=.55;
  float a=uA*echo*smoothstep(-.005,.02,vS)*smoothstep(1.005,.98,vS)*(.93+.14*n1(vS*7.-t*30.+vK*5.));
  vec3 c=core*vec3(2.75,2.8,3.05)+in1*vec3(.46,.50,.95)*.75+out1*vec3(.10,.12,.24);
  gl_FragColor=vec4(c*a,clamp((core*.85+in1*.14)*a,0.,1.));}`;
export class Cages{
  constructor(root,G=2.3,n=6,count=3){this.G=G;this.n=n;const seg=[],add=(x0,y0,z0,x1,y1,z1,w,l)=>seg.push([x0,y0,z0,w,x1,y1,z1,l]);
    for(let l=0;l<3;l++){const z=-l*1.3;for(let k=0;k<n;k++){const p=k/(n-1);add((p-.5)*G,.0,z,(p-.5)*G,G+.05,z,1,l);if(k)add(-G/2-.07,p*G,z,G/2+.07,p*G,z,k==n-1?1.15:.86,l)}}
    // the box: thin edges running back from the front lattice
    for(let k=0;k<n;k++){const x=(k/(n-1)-.5)*G;add(x,G,.02,x,G,-2.6,.42,0)}for(let k=1;k<n-1;k++)for(const q of[-1,1])add(q*G/2,k/(n-1)*G,.02,q*G/2,k/(n-1)*G,-2.6,.36,0);
    const mk=list=>{const g=new THREE.InstancedBufferGeometry(),p=[],ix=[],N=6;for(let i=0;i<=N;i++)p.push(i/N,0,0,i/N,1,0);for(let i=0;i<N;i++){const a=i*2;ix.push(a,a+2,a+1,a+2,a+3,a+1)}g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);
      g.setAttribute('sA',new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(s=>s.slice(0,4))),4));g.setAttribute('sB',new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(s=>s.slice(4))),4));g.instanceCount=list.length;return g};
    const g=mk(seg),f=mk(seg.filter(s=>s[7]==0&&s[3]>.5)),M=dt=>lightMat({vertexShader:VSH,fragmentShader:FSH,depthTest:dt,uniforms:{uA:{value:1},uR:{value:.02},uGrow:{value:1},uFar:{value:1}}});
    this.m=M(true);this.mf=M(false);
    this.list=Array.from({length:count},()=>{const o=new THREE.Group(),a=new THREE.Mesh(g,this.m),b=new THREE.Mesh(f,this.mf),c={o,a,b,A:0,z0:null,hit:0,l:0,s:1,x:0};
      // one material, three cages: each mesh brings its own numbers along
      a.onBeforeRender=()=>{const u=this.m.uniforms;u.uA.value=c.va||0;u.uR.value=c.vr||.02;u.uGrow.value=c.vg||0;this.m.uniformsNeedUpdate=true};b.onBeforeRender=()=>{const u=this.mf.uniforms;u.uA.value=c.fa||0;u.uR.value=c.fr||.02;u.uGrow.value=1;this.mf.uniformsNeedUpdate=true};
      a.frustumCulled=b.frustumCulled=false;a.renderOrder=6;b.renderOrder=7;b.visible=false;o.add(a);o.visible=false;root.add(o,b);return c})}
  look(a,streak,o){for(const c of this.list)if(o?c.o===o:c.o.visible){c.A=a;c.s=streak}}
  clear(){for(const c of this.list){c.o.visible=false;c.b.visible=false;c.l=0;c.z0=null}}
  update(dt,tz,out,ev={}){for(const c of this.list){const o=c.o;if(o.visible){const z=o.position.z,dz=z-tz;if(c.z0===null){c.z0=z;c.hit=0}const past=ss(-.1,1.6,dz);
        if(!c.hit&&dz>=-.1&&dt>0){c.hit=1;c.l=1;c.x=o.position.x;c.b.position.set(c.x,0,tz+.53);ev.hit?.(c)}
        c.va=c.A*(1-.80*past);c.vr=(.0125+.0095*ss(-30,-2,dz))*(1-.5*past);c.vg=Math.min(1,(z-c.z0)*.22);
        for(let k=0;k<this.n;k++)out.push({x:o.position.x+(k/(this.n-1)-.5)*this.G,z,a:c.A*(1-past)*.30,r:.014,streak:c.A*c.s*(1-past)*.8,len:this.G,glow:1.3})}else c.z0=null;
      if(c.l>0){c.l-=dt/.20;const f=1-c.l;c.fa=(f<.2?1:Math.pow(Math.max(0,1-(f-.2)/.8),1.3))*1.1;c.fr=.041*(.35+.65*Math.max(0,c.l));c.b.visible=c.l>0;for(let k=0;k<this.n;k+=1)out.push({x:c.x+(k/(this.n-1)-.5)*this.G,z:tz+.53,a:c.fa*.38,r:.03,streak:0,len:this.G,glow:1.5})}else c.b.visible=false}}
}
