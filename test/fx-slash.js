// Slashes. All of them are drawn together, one draw call per layer:
//   line   the cutting edge: exact position, never thinner than a pixel and a half, crisp at any distance
//   wake   the translucent crescent behind it, with fine streaks along its path
//   mirror its reflection in the wet board
//   streak / pool  the hot mark where it meets the wood, and the light it throws on the wood
//   stamp  the flash that stays for a moment where the cut lands (and where an invisible one is let go)
//   bend   refraction: the glassy wake, and the only thing that betrays an invisible slash
// The game talks to Slash objects (on, look, g.position.z, off). It only says where and how bright; what a slash IS follows from
// where it starts and how it first looks (see `role`), and that decides how it is drawn. update() turns all of it into instance data.
import * as THREE from 'three';
import {view,heat,heatGL,heatMat,lightMat,poolMat,noiseGL} from './fx-heat.js';
import {glow} from './tofu-look.js';
import {LITE} from './lite.js';
const MAX=84,STR=16,clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),ss=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
/* fly: a visible slash on its way   blind: one that is only seen leaving the knife and arriving   hang: a red warning in the block's plane
   ghost: the blade behind a warning   stamp: the flash where it cuts   left: what flies on afterwards */
export const FLY=1,BLIND=2,HANG=3,GHOST=4,STAMP=5,LEFT=6;

export class Slash{
  constructor(){this.g={position:new THREE.Vector3(),visible:false};this.off()}
  /** x = where it meets the board, th = lean (positive leans right) */
  on(x,z,th){this.g.visible=true;this.g.position.set(x,0,z);Object.assign(this,{x,th,z0:z,k:0,a:0,w:1,sheet:0,streak:0,red:0,n:0,ph:0,seed:Math.random()*50});
    // a flash is born bright: it has to be there in the very frame the cut happens
    const d=z-view.tofu.value.z;if(d>.3&&d<1.2){this.k=STAMP;this.a=1.35;this.w=1.28;this.sheet=.5;this.streak=1}return this}
  /** a = brightness, th = thickness, sheet = wake, streak = mark on the board, red = 1 for a hanging warning line */
  look(a,th=1,sheet=1,streak=1,red=0){
    if(red>.99)this.k=HANG;else if(!this.k&&a>0){const d=this.z0-view.tofu.value.z;this.k=Math.abs(d)<=.3?LEFT:red>.05?GHOST:th>1.2?BLIND:FLY}
    this.a=a;this.w=th;this.sheet=sheet;this.streak=streak;this.red=red}
  off(){this.g.visible=false;this.a=0;this.k=0}
}
/* ---------- geometry: strips in (s along the blade, side) ---------- */
function strip(n,m,buf){const g=new THREE.InstancedBufferGeometry(),p=[],ix=[];for(let i=0;i<=n;i++)for(let j=0;j<=m;j++)p.push(i/n,j/m,0);
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=i*(m+1)+j,b=a+m+1;ix.push(a,b,a+1,b,b+1,a+1)}
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);['iA','iB','iC','iD'].forEach((k,i)=>g.setAttribute(k,new THREE.InterleavedBufferAttribute(buf,4,i*4)));g.instanceCount=0;return g}
/* iA x, z, lean, start along the blade | iB brightness, thickness, wake, streak | iC red, length, pulse, seed | iD wake shift, wake length, past the block 0..1, age of a stamp */
const COMMON=`attribute vec4 iA,iB,iC,iD;uniform float px,t;
// the edge is straight where the block is; higher up it sweeps back into a crescent
vec3 blade(float y,float u){float l=max(0.,y*cos(iA.z)-1.9);return vec3(iA.x+sin(iA.z)*y,cos(iA.z)*y,iA.y-.028*l*l-u);}
float ppu(vec4 c){return projectionMatrix[1][1]*px*.5/max(c.w,.05);}
`;
const RIBBON=COMMON+`varying float vD,vR,vP;varying vec2 vS;varying vec4 vB,vC,vE;
#ifdef MIRROR
varying vec3 vH;
#endif
void main(){float s=position.x,y=iA.w+s*(iC.y-iA.w);vec3 P=blade(y,0.),Q=blade(y+.06,0.);
#ifdef MIRROR
  // where the eye sees the mirror image: drawn on the board itself, so that whatever stands on it hides it
  y=max(y,0.);P=blade(y,0.);Q=blade(y+.06,0.);P.y=-P.y;Q.y=-Q.y;vec3 C=cameraPosition;P=C+(P-C)*(C.y/max(C.y-P.y,.01));Q=C+(Q-C)*(C.y/max(C.y-Q.y,.01));P.y=Q.y=.012;vH=vec3(P.x,y,P.z);
#endif
  mat4 M=projectionMatrix*viewMatrix;vec4 a=M*vec4(P,1.),b=M*vec4(Q,1.);float asp=projectionMatrix[1][1]/projectionMatrix[0][0];
  vec2 d=(b.xy/max(b.w,.05)-a.xy/max(a.w,.05))*vec2(asp,1.);d/=max(length(d),1e-6);vP=ppu(a);
  float tip=smoothstep(-.03,.05,s)*.75+.25;tip*=pow(max(1.-smoothstep(.45,1.02,s),0.),.75);
  float r=iB.y*tip*vP;
#ifdef MIRROR
  r=r*1.6+y*.055*vP;
#endif
  vR=max(r,.62*smoothstep(1.,.9,s));float W=
#ifdef MIRROR
  vR*2.6+3.;
#else
  vR*5.+vP*.20*GLOW+4.;
#endif
  vD=(position.y*2.-1.)*W;vS=vec2(y,s);vB=iB;vC=iC;vE=iD;gl_Position=a;gl_Position.xy+=vec2(-d.y/asp,d.x)*vD*2./px*a.w;}`;
const LINE=noiseGL+`uniform float t;uniform vec3 tc;varying float vD,vR,vP;varying vec2 vS;varying vec4 vB,vC,vE;void main(){
  float gain=vE.w,s=vS.y,near=smoothstep(2.2,6.,vR),d=abs(vD)*(1.+near*.13*(n1(vS.x*7.-t*37.+vC.w)-.5)+near*.08*(n1(vS.x*23.-t*61.)-.5)),end=smoothstep(1.,.80,s)*smoothstep(-.005,.012,s),live=.93+.14*n1(vS.x*5.-t*46.+vC.w);
  float core=smoothstep(vR+.72,vR-.62,d),in1=exp(-max(d-vR*.7,0.)/(vR*.75+1.1)),out1=exp(-d/(vP*.085*GLOW+vR*.6+1.6)),big=smoothstep(1.2,6.,vR);
  // white: hot core, cool skin. red: pink core in a red sleeve that also darkens what is behind it, so it reads on white cloth
  vec3 w=core*mix(vec3(1.),tc,.42)*mix(vec3(1.35,1.38,1.42),mix(vec3(2.4,2.5,2.7),vec3(2.95,2.78,2.70),big),gain)+tc*tc*(in1*vec3(.62,.63,.78)*(.45+.6*big)+out1*WIDE*vec3(.13,.145,.20)*(.18+big))*gain;
  float run=fract(vS.x*.16+vC.z*.35),bead=exp(-sq((run-.5)*9.)),hot=clamp(vC.x-1.,0.,1.);
  vec3 r=core*mix(mix(vec3(1.18,.235,.26),vec3(1.6,.40,.42),gain),mix(vec3(1.5,.95,.92),vec3(2.9,1.9,1.8),gain),hot)*(1.+bead*.45)+in1*vec3(.70,.012,.035)*(.55+.45*gain)*(.8+bead*.5)+out1*WIDE*vec3(.30,.006,.022)*gain;
  float red=clamp(vC.x,0.,1.),a=vB.x*end*live;vec3 c=mix(w,r,red);float cov=mix(core*.92+in1*.16*gain,core*.90+in1*.62,red)*clamp(vB.x,0.,1.)*end;
  gl_FragColor=vec4(c*a,clamp(cov,0.,1.));}`;
// The same line for phones: what does not change across its width is worked out at the corners of the strip. kA core, kB skin or red sleeve, kC the light around it
const LINE_V=(noiseGL+RIBBON.replace(/#ifdef MIRROR[\s\S]*?#endif/g,x=>x.includes('#else')?x.slice(x.indexOf('#else')+5,-6):'').replace('varying vec2 vS;varying vec4 vB,vC,vE;','varying vec3 kA,kB,kC;varying vec4 kD;varying vec3 vNo;uniform vec3 tc;'))
  .replace('vS=vec2(y,s);vB=iB;vC=iC;vE=iD;',`float gain=iD.w,big=smoothstep(1.2,6.,vR),end=smoothstep(1.,.80,s)*smoothstep(-.012,.004,s),live=.93+.14*n1(y*5.-t*46.+iC.w),red=clamp(iC.x,0.,1.),hot=clamp(iC.x-1.,0.,1.),run=fract(y*.16+iC.z*.35),bead=exp(-sq((run-.5)*9.)),on=clamp(iB.x,0.,1.)*end,k=iB.x*end*live;
  kA=k*mix(mix(vec3(1.),tc,.42)*mix(vec3(1.35,1.38,1.42),mix(vec3(2.4,2.5,2.7),vec3(2.95,2.78,2.70),big),gain),mix(mix(vec3(1.18,.235,.26),vec3(1.6,.40,.42),gain),mix(vec3(1.5,.95,.92),vec3(2.9,1.9,1.8),gain),hot)*(1.+bead*.45),red);
  kB=k*mix(tc*tc*vec3(.62,.63,.78)*((.45+.6*big)*gain),vec3(.70,.012,.035)*((.55+.45*gain)*(.8+bead*.5)),red);kC=k*gain*WIDE*mix(tc*tc*vec3(.13,.145,.20)*(.18+big),vec3(.30,.006,.022),red);
  kD=vec4(on*mix(.92,.90,red),on*mix(.16*gain,.62,red),1./(vR*.75+1.1),1./(vP*.085*GLOW+vR*.6+1.6));vNo=vec3(y*7.-t*37.+iC.w,y*23.-t*61.,smoothstep(2.2,6.,vR));`);
const LINE_F=noiseGL+`varying float vD,vR,vP;varying vec3 kA,kB,kC;varying vec4 kD;varying vec3 vNo;void main(){float d=abs(vD);if(vNo.z>0.)d*=1.+vNo.z*(.13*(n1(vNo.x)-.5)+.08*(n1(vNo.y)-.5));
  mediump float core=smoothstep(vR+.72,vR-.62,d),in1=exp(-max(d-vR*.7,0.)*kD.z),out1=exp(-d*kD.w);gl_FragColor=vec4(kA*core+kB*in1+kC*out1,min(kD.x*core+kD.y*in1,1.));}`;
const MIRROR=noiseGL+`uniform vec3 tc;varying float vD,vR,vP;varying vec2 vS;varying vec4 vB,vC,vE;varying vec3 vH;void main(){
  float on=smoothstep(2.60,2.50,abs(vH.x))*step(-30.,vH.z);float d=vD/max(vR,.5),g=exp(-d*d*1.1),up=exp(-vH.y*.42)*smoothstep(1.,.7,vS.y);
  float grain=.55+.9*n2(vec2(vH.x*26.,vH.z*.8));vec3 c=mix(vec3(.62,.66,.78)*tc*tc,vec3(.85,.12,.15),clamp(vC.x,0.,1.));
  gl_FragColor=vec4(c*g*up*on*grain*vB.x*.36*vE.w*smoothstep(.0,.03,vB.y),0.);}`;
const WAKEV=COMMON+`varying vec2 vS;varying vec4 vB,vC,vE;varying float vY,vZ;void main(){float s=position.x,u=position.y,y=mix(max(iA.w,-.02),iC.y*1.02,s);
  float shp=sqrt(max(sin(3.14159*clamp(s*.96+.035,0.,1.)),0.));vec3 P=blade(y,u*u*iD.y*shp);P.z+=iD.x;vS=vec2(s,u);vB=iB;vC=iC;vE=iD;vY=P.y;vec4 q=viewMatrix*vec4(P,1.);vZ=-q.z;gl_Position=projectionMatrix*q;}`;
const WAKE=noiseGL+`uniform float t;uniform vec3 tc;varying vec2 vS;varying vec4 vB,vC,vE;varying float vY,vZ;void main(){if(vY<-.02)discard;
  float s=vS.x,u=clamp(vS.y,0.,1.),b=u*u,sd=vC.w,k=s*vC.y;
  float st=n1(k*13.+sd)*n1(k*41.+sd*2.),fine=n1(k*150.+sd*5.),len=.25+.75*n1(k*23.+sd*3.);st=st*st*3.2*smoothstep(len,len*.25,u)*(.55+.9*fine);
  float edge=exp(-b*70.)*.75,fog=pow(max(1.-u,0.),2.6)*.30,ends=smoothstep(0.,.10,s)*smoothstep(1.,.62,s);
  vec3 c=mix(vec3(.50,.68,1.0)*tc*tc,vec3(1.,.16,.20),clamp(vC.x,0.,1.)*.8)*(fog*(.55+st)+st*.20*(1.-u))+mix(vec3(.80,.90,1.05)*tc,vec3(1.2,.5,.5),clamp(vC.x,0.,1.))*edge;
  float near=smoothstep(.6,2.6,vZ);gl_FragColor=vec4(c*vB.z*ends*near*.62,edge*vB.z*ends*near*.25);}`;
// contact with the board: x across, z along the path
const MARKV=COMMON+`varying vec2 vU;varying float vP;varying vec4 vB,vC,vE;void main(){vec2 q=vec2(position.y*2.-1.,position.x);
#ifdef POOL
  float R=mix(2.3,1.15,clamp(iC.x,0.,1.));vU=vec2(q.x,q.y*2.-1.)*R;vec3 P=vec3(iA.x+sin(iA.z)*iA.w+vU.x,iA.w<-.1?-.69:.010,iA.y+vU.y);
#else
  vU=vec2(q.x*.30,mix(.55,-4.6,q.y));vec3 P=vec3(iA.x+vU.x,.014,iA.y+vU.y);if(iA.w<-.1)P.y=-9.;
#endif
  P.z+=iD.x*0.;vB=iB;vC=iC;vE=iD;vec4 c=projectionMatrix*viewMatrix*vec4(P,1.);vP=ppu(c);gl_Position=c;}`;
const MARK=noiseGL+`uniform float t;varying vec2 vU;varying float vP;varying vec4 vB,vC,vE;void main(){
  float z=vU.y,back=max(-z,0.),rd=clamp(vC.x,0.,1.),r=max(.015*(1.+1.1*exp(-back*2.6)*(1.-rd)),.65/vP),x=abs(vU.x)/r;
  float along=z>0.?smoothstep(.36,0.,z):exp(-back*mix(.62,2.6,rd))*smoothstep(4.6,2.6,back),hot=exp(-back*1.5)*smoothstep(.36,.0,z)*(1.-.75*rd);
  float core=exp(-x*x*.55),gl=exp(-abs(vU.x)/(.045+1.2/vP));vec3 pink=vec3(1.9,.52,.46),c=mix(pink,vec3(3.3,2.5,2.3),hot);
  float gn=vE.w;gl_FragColor=vec4((c*core*(.8+.35*n1(z*9.+t*30.))*mix(.42,1.,gn)+pink*gl*.30*gn)*along*vB.w,core*along*vB.w*.55);}`;
const MARK_=noiseGL+`uniform float t;varying vec2 vU;varying float vP;varying vec4 vB,vC,vE;void main(){ // phones: painted over the finished picture
  float z=vU.y,back=max(-z,0.),rd=clamp(vC.x,0.,1.),x=abs(vU.x)/max(.015*(1.+1.1*exp(-back*2.6)*(1.-rd)),.65/vP);
  mediump float along=z>0.?smoothstep(.36,0.,z):exp(-back*mix(.62,2.6,rd))*smoothstep(4.6,2.6,back),hot=exp(-back*1.5)*smoothstep(.36,.0,z)*(1.-.75*rd),o=clamp(along*vB.w,0.,1.)*min(exp(-x*x*.55)*(.55+.4*hot)*mix(.6,1.,vE.w)*(.85+.3*n1(z*9.+t*30.))+exp(-abs(vU.x)/(.045+1.2/vP))*.20*vE.w,1.);
  gl_FragColor=vec4(mix(vec3(1.,.70,.67),vec3(1.,.96,.93),hot)*o,o);}`;
const POOL=`uniform vec3 tc;varying vec2 vU;varying float vP;varying vec4 vB,vC,vE;void main(){float red=clamp(vC.x,0.,1.),R=mix(2.3,1.15,red),d=length(vU*vec2(1.,.8)),e=1./(d+.10)-1./(R+.10);
  vec3 c=mix(vec3(1.,.98,1.08)*tc*tc,vec3(1.7,.10,.14),red);gl_FragColor=vec4(c*max(e,0.)*vB.x*smoothstep(.0,.035,vB.y+.02*red)*mix(.15,.11,red)*vE.w*step(d,R),1.);}`;
// refraction of the edge and of an invisible slash
const BENDV=COMMON+`varying vec2 vS,vN;varying vec4 vB,vC,vE;varying float vD,vZ;void main(){float s=position.x,y=max(iA.w,0.)+s*iC.y;vec3 P=blade(y,0.),Q=blade(y+.06,0.);mat4 M=projectionMatrix*viewMatrix;vec4 a=M*vec4(P,1.),b=M*vec4(Q,1.);
  float asp=projectionMatrix[1][1]/projectionMatrix[0][0];vec2 d=(b.xy/max(b.w,.05)-a.xy/max(a.w,.05))*vec2(asp,1.);d/=max(length(d),1e-6);float W=max(iD.z*ppu(a),5.);
  vD=position.y*2.-1.;vN=vec2(-d.y,d.x);vS=vec2(y,s);vB=iB;vC=iC;vE=iD;vZ=a.w;gl_Position=a;gl_Position.xy+=vec2(-d.y/asp,d.x)*vD*W*2./px*a.w;}`;
const BEND=heatGL+noiseGL+`uniform float t;varying vec2 vS,vN;varying vec4 vB,vC,vE;varying float vD;void main(){float e=smoothstep(0.,.06,vS.y)*smoothstep(1.,.7,vS.y),w=n1(vS.x*3.1-t*21.+vC.w)-.5,w2=n1(vS.x*9.+t*34.+vC.w*3.)-.5;
  float x=vD+w*.5+w2*.22,f=x*exp(-x*x*3.6)*2.3;float lens=exp(-x*x*9.)-.55*exp(-sq(abs(x)-.62)*14.);gl_FragColor=vec4(vN*f*vE.w,lens*vE.w*vC.z,0.)*e*seen();}`;

// phones do not bend the picture: there the same edge shows as a line of glass, light on one side and dark on the other
const SHEEN=noiseGL+`uniform float t;varying vec2 vS,vN;varying vec4 vB,vC,vE;varying float vD;void main(){float e=smoothstep(0.,.06,vS.y)*smoothstep(1.,.7,vS.y),w=n1(vS.x*3.1-t*21.+vC.w)-.5,w2=n1(vS.x*9.+t*34.+vC.w*3.)-.5,x=vD+w*.5+w2*.22,f=x*exp(-x*x*3.6)*2.3,l=exp(-x*x*9.);
  float k=e*clamp(vE.w,0.,1.5);gl_FragColor=vec4(vec3(.70,.82,1.)*(max(f,0.)*.20+l*.07)*k,clamp(max(-f,0.)*.38*k,0.,.6));}`;

export class Slashes{
  constructor(root,n=60){this.pool=Array.from({length:n},()=>new Slash());this.used=new Set();this.stamps=Array.from({length:MAX},()=>({l:0}));this.si=0;
    const B=()=>{const b=new THREE.InstancedInterleavedBuffer(new Float32Array(MAX*STR),STR);b.setUsage(THREE.DynamicDrawUsage);return b};this.A=B();this.F=B();this.H=B();
    const add=(name,geo,mat,ord,to=root)=>{const m=new THREE.Mesh(geo,mat);m.frustumCulled=false;m.renderOrder=ord;m.name='fx-'+name;m.visible=false;to.add(m);return this[name]=m};
    const gl=x=>({defines:{GLOW:LITE.on?String(+x*1.7):x,...(LITE.on?{WIDE:'2.1'}:{WIDE:'1.'})}}); // no bloom on phones: the line brings its own
    add('pools',strip(1,1,this.A),poolMat({vertexShader:'#define POOL\n'+MARKV,fragmentShader:POOL}),2);
    add('mirrors',strip(22,1,this.A),lightMat({vertexShader:'#define MIRROR\n'+RIBBON,fragmentShader:MIRROR,...gl('1.')}),3);
    add('marks',strip(1,1,this.A),lightMat({vertexShader:MARKV,fragmentShader:LITE.on?MARK_:MARK,...(LITE.on?{userData:{looks:1}}:{})}),4);
    add('wakes',strip(18,10,this.A),lightMat({vertexShader:WAKEV,fragmentShader:WAKE}),5);
    const line=LITE.on?{vertexShader:LINE_V,fragmentShader:LINE_F}:{vertexShader:RIBBON,fragmentShader:LINE};
    add('lines',strip(30,1,this.A),lightMat({...line,...gl('1.')}),6);
    add('fpools',strip(1,1,this.F),poolMat({vertexShader:'#define POOL\n'+MARKV,fragmentShader:POOL}),2);
    add('fmirrors',strip(22,1,this.F),lightMat({vertexShader:'#define MIRROR\n'+RIBBON,fragmentShader:MIRROR,...gl('1.')}),3);
    add('flashes',strip(30,1,this.F),lightMat({...line,depthTest:false,...gl('1.15')}),7);
    add('bends',strip(26,1,this.H),LITE.on?lightMat({vertexShader:BENDV,fragmentShader:SHEEN}):heatMat({vertexShader:BENDV,fragmentShader:BEND}),LITE.on?6:1,LITE.on?root:heat.scene);
    this.bent=0;this.extra=[]}
  take(){for(const s of this.pool)if(!this.used.has(s)){this.used.add(s);return s}return null}
  give(s){if(s){s.off();this.used.delete(s)}}
  clear(){for(const s of[...this.used])this.give(s);for(const f of this.stamps)f.l=0}
  /** the flash that marks a cut: x, z, lean; T = how long it lasts */
  stamp(x,z,th,o={}){const f=this.stamps[this.si++%MAX];return Object.assign(f,{x,z,th,l:1,T:.16,r:.066,len:6.8,red:0,k:1,seed:Math.random()*50},o)}
  /** is some edge passing through this point right now? used to throw debris out of the cut itself */
  through(p){let b=null,m=.30;for(const s of this.used){if(!s.g.visible||s.k==LEFT||s.k==GHOST||Math.abs(s.g.position.z-p.z)>1.6)continue;const d=Math.abs(s.x+Math.tan(s.th)*p.y-p.x);if(d<m){m=d;b=s}}return b}
  /** ev.release(slash): an invisible one leaves the knife; ev.land(slash, dt): an edge runs over the board */
  update(dt,t,tz,ev={}){let n=0,h=0,m=0,hang=0,cuts=0;const A=this.A.array,F=this.F.array,H=this.H.array,L=[];for(const s of this.used)if(s.g.visible){if(s.k==HANG)hang++;else if(s.k==STAMP)cuts++}
    const crowd=ss(3,13,Math.max(hang,cuts)),one=1-crowd; // a barrage has to read as single lines: every line gets a smaller share of width, glow and light
    const put=(B,i,s,z,y0,a,r,sheet,streak,red,len,shift,wl,gain)=>{i*=STR;B[i]=s.x;B[i+1]=z;B[i+2]=s.th;B[i+3]=y0;B[i+4]=a;B[i+5]=r;B[i+6]=sheet;B[i+7]=streak;B[i+8]=red;B[i+9]=len;B[i+10]=s.ph||0;B[i+11]=s.seed;B[i+12]=shift;B[i+13]=wl;B[i+14]=0;B[i+15]=gain},
      bend=(s,z,len,w,k,lens=0)=>{if(k<2e-4||h>=MAX)return;const q=h++*STR;H[q]=s.x;H[q+1]=z;H[q+2]=s.th;H[q+3]=0;H[q+9]=len;H[q+10]=lens;H[q+11]=s.seed;H[q+14]=w;H[q+15]=k},
      lamp=(k,z,s,red)=>{if(k>.02)L.push([k,Math.abs(z-tz),s.x,s.th,z,red])};
    for(const s of this.used){if(!s.g.visible||!s.k||n>=MAX||m>=MAX)continue;const z=s.g.position.z,dz=z-tz,y0=Math.abs(s.x)>2.6?-.70/Math.cos(s.th):0,wl=Math.min(4.4,(z-s.z0)*.85+.05),near=ss(-13,-.4,dz),k=s.k;
      if(k==FLY){ // hair-thin at the knife; over the last third it swells into a hot beam
        const w=.5+.5*Math.min(1.5,s.w/.92),r=(.0095+.0620*near**1.7)*w;ev.land?.(s,dt);
        put(A,n++,s,z,y0,s.a*(1+.25*near),r,Math.min(1.2,s.sheet*(1+near)),s.streak,0,10.5,0,wl,1);lamp(s.a*1.05,z,s,0);bend(s,z,9,.26,.0024*s.a*ss(-14,-1,dz))}
      else if(k==BLIND){if(!s.n&&dt>0){s.n=1;this.stamp(s.x,s.z0+.2,s.th,{T:.15,r:.085,len:5.4,k:.9});ev.release?.(s)}
        const vis=ss(.10,.75,s.a);put(A,n++,s,z,y0,s.a*vis,.0095+.030*near,s.sheet*vis,s.streak*vis,0,10.5,0,wl,1);lamp(s.a*vis,z,s,0);bend(s,z,8,.36,.0115*(1-ss(.12,.6,s.a))*ss(0,2,z-s.z0),17)}
      else if(k==HANG){const c=clamp((s.w-.5)/.38,0,1);s.ph+=dt*(1.2+c*c*7.5);
        put(A,n++,s,z,y0,s.a*(1+.30*c*Math.sin(s.ph*6.283)),(.020+.016*c)*(1-.46*crowd),s.sheet*.7*one,s.streak*.75,1+Math.max(0,(c-.86)/.14)*.55,7,0,3.4,1-.92*crowd);lamp(s.a*.42*(1-.75*crowd),z,s,1)}
      else if(k==GHOST)put(A,n++,s,z,y0,s.a*(1-.6*crowd),.0095+.012*near,s.sheet*.55*one*one,s.streak*.5*one,.45,9,0,wl,.35*one);
      else if(k==LEFT)put(A,n++,s,z,y0,s.a*one,.012,s.sheet*.9*one,0,s.red,9.5,0,4.4,.4*one);
      else{const f=clamp(s.a/1.35,0,1),v=clamp(s.w/1.28,0,1),r=.074*v**1.6*(1-.62*crowd)*(.35+.65*f);
        put(F,m++,s,z,y0,Math.min(1.12,s.a*1.05),r,0,0,Math.min(1,s.red),6.8,0,0,1-.90*crowd);lamp(f*1.4*(1-.75*crowd),z,s,s.red>.5?1:0);bend(s,z,6.8,.22+.85*(1-f),.0080*f*f*one*one)}}
    // the cage leaves marks, light and reflections too: instances after the slashes, drawn by those three layers only
    let e=n;for(const c of this.extra){if(e>=MAX)break;const o=e*STR;A[o]=c.x;A[o+1]=c.z;A[o+2]=0;A[o+3]=Math.abs(c.x)>2.6?-.70:0;A[o+4]=c.a;A[o+5]=c.r;A[o+6]=0;A[o+7]=c.streak;A[o+8]=0;A[o+9]=c.len;A[o+10]=0;A[o+11]=c.x*7;A[o+12]=A[o+13]=A[o+14]=0;A[o+15]=1;e++;L.push([c.a*c.glow,Math.abs(c.z-tz)+Math.abs(c.x-(ev.x||0))*.5,c.x,0,c.z,0])}
    for(const f of this.stamps){if(f.l<=0||m>=MAX)continue;f.l-=dt/f.T;if(f.l<=0)continue;const u=1-f.l,a=(u<.2?1:Math.pow(1-(u-.2)/.8,1.35))*f.k,o=m*STR;F[o]=f.x;F[o+1]=f.z;F[o+2]=f.th;F[o+3]=Math.abs(f.x)>2.6?-.70/Math.cos(f.th):0;F[o+4]=a*1.15;F[o+5]=f.r*(.30+.70*Math.pow(f.l,.8));F[o+6]=0;F[o+7]=0;F[o+8]=f.red;F[o+9]=f.len;F[o+10]=0;F[o+11]=f.seed;F[o+15]=1;m++;if(h<MAX){const q=h++*STR;H[q]=f.x;H[q+1]=f.z;H[q+2]=f.th;H[q+3]=0;H[q+9]=f.len;H[q+10]=0;H[q+11]=f.seed;H[q+14]=.22+.85*u;H[q+15]=.0075*f.l*f.l*f.k}L.push([a*1.7,Math.abs(f.z-tz),f.x,f.th,f.z,f.red])}
    // the four that matter most light up the block
    L.sort((a,b)=>b[0]/(1+b[1])-a[0]/(1+a[1]));for(let i=0;i<4;i++){const l=L[i],v=glow.uSA.value[i];if(!l){v.w=0;continue}v.set(l[2],l[3],l[4],l[0]);l[5]?glow.uSC.value[i].setRGB(1,.10,.12):glow.uSC.value[i].setRGB(.92,.96,1.1)}
    const show=(k,x)=>{const o=this[k];o.geometry.instanceCount=x;o.visible=x>0};
    for(const k of['pools','mirrors','marks'])show(k,e);for(const k of['wakes','lines'])show(k,n);for(const k of['fpools','fmirrors','flashes'])show(k,m);show('bends',h);
    if(e)this.A.needsUpdate=true;if(m)this.F.needsUpdate=true;if(h)this.H.needsUpdate=true;this.bent=h}
}
