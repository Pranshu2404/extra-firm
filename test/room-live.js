// The parts of the kitchen that move or bend light: water, glass, paper lanterns, gas flames, and what waits behind the wall.
import * as THREE from 'three';
import {M_,U} from './room-mat.js';
import {M,rng,lathe,fil,curve,box,rev,xf,join,paint} from './room-kit.js';
import {bottleP,BURN,LANT} from './room-set.js';
const {PI,sin,cos,abs,max,min,random}=Math, V=(x,y,z)=>new THREE.Vector3(x,y,z);
export const toGeo=(P,at)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(P.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(P.u,2));if(at){g.setIndex([...P.h,...P.l]);g.userData.hi=[0,P.h.length];g.userData.lo=[P.h.length,P.l.length];g.setDrawRange(0,P.h.length)}else g.setIndex(P.h);return g};
const sh=(name,vs,fs,x={},p={})=>{const m=new THREE.ShaderMaterial({name,uniforms:M_.uni(x),vertexShader:vs,fragmentShader:fs,lights:true,fog:true,...p});return m};
// fragment code shared by everything here: fakes the varyings that static pieces have
const HEAD=M_.FRAG;
const VS=`${M_.VARY}varying vec3 vC0;
#include <common>
#include <shadowmap_pars_vertex>
void main(){vec4 worldPosition=vec4(position,1.);vec3 n=normal;vC0=vec3(0.);
#ifdef USE_INSTANCING
worldPosition=instanceMatrix*worldPosition;n=mat3(instanceMatrix)*n;vC0=instanceMatrix[3].xyz;
#ifdef USE_INSTANCING_COLOR
vC=vec4(instanceColor,1.);
#endif
#else
worldPosition=modelMatrix*worldPosition;n=mat3(modelMatrix)*n;vC0=modelMatrix[3].xyz;
#endif
vO=position;vW=worldPosition.xyz;vN=n;vU=uv;vM=vec2(0.);vA=vB=vec3(0.);vS=255.;vec3 transformedNormal=mat3(viewMatrix)*normalize(n);
#include <shadowmap_vertex>
gl_Position=projectionMatrix*viewMatrix*worldPosition;}`;

/* ---------- water: refracted view of the trough and the blocks in it, traced per pixel ---------- */
const NB=9;
const WATER=`varying vec3 vC0;uniform vec4 uRip[8],uBlk[${NB}];
const vec3 HB=vec3(.475,.40,.625);const float WY=-.78;
float wH(vec2 p){float s=.50*vno(p*vec2(1.05,.62)+vec2(uT*.10,uT*.34))+.27*vno(p*vec2(2.3,1.5)+vec2(-uT*.17,uT*.42)+7.)+.10*vno(p*vec2(5.2,3.7)+vec2(uT*.3,uT*.5));
  for(int i=0;i<8;i++){float a=uT-uRip[i].z;if(a>0.&&a<3.2&&uRip[i].w>0.){float d=length(p-uRip[i].xy),w=d-a*2.5;s+=uRip[i].w*sin(w*8.)*exp(-w*w*2.6)*exp(-a*1.25)*1.1/(1.+d*.6);}}return s;}
float boxT(vec3 o,vec3 d,vec4 b,out vec3 n){float c=cos(b.z),s=sin(b.z);vec3 p=o-vec3(b.x,b.w,b.y);p.xz=vec2(c*p.x-s*p.z,s*p.x+c*p.z);vec3 r=d;r.xz=vec2(c*r.x-s*r.z,s*r.x+c*r.z);r+=vec3(1e-5);vec3 m=1./r,k=abs(m)*HB,a=-m*p-k,e=-m*p+k;float tn=max(max(a.x,a.y),a.z),tf=min(min(e.x,e.y),e.z);if(tn>tf||tf<0.||tn<.001)return 1e3;n=-sign(r)*step(a.yzx,a.xyz)*step(a.zxy,a.xyz);n.xz=vec2(c*n.x+s*n.z,-s*n.x+c*n.z);return tn;}
float cell(vec2 p){float m=1.;vec2 i=floor(p),f=fract(p);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);float a=h21(i+g),b=h21(i+g+31.);vec2 o=.5+.42*sin(uT*.7+6.2831*vec2(a,b));m=min(m,length(g+o-f));}return m;}
float sun(vec3 p){return smoothstep(5.,-9.,p.z)*.75+.25;}
void main(){vec2 p=vW.xz;float dist=length(vW-cameraPosition),e=.035;float h0=wH(p),hx=wH(p+vec2(e,0.)),hz=wH(p+vec2(0.,e));float amp=.030*smoothstep(60.,8.,dist)+.012;vec3 N=normalize(vec3((h0-hx)/e*amp,1.,(h0-hz)/e*amp));
  vec3 I=normalize(vW-cameraPosition),T=refract(I,N,.752),R=reflect(I,N);R.y=abs(R.y);
  // walk the refracted ray through the trough
  vec3 o=vW;float t=(-3.15-o.y)/min(T.y,-.02);vec3 n=vec3(0.,1.,0.);float k=0.;float tx=T.x>0.?(-2.97-o.x)/T.x:(-5.79-o.x)/min(T.x,-1e-4);if(tx<t){t=tx;n=vec3(-sign(T.x),0.,0.);k=1.;}
  vec3 bn;float near=1e3;for(int i=0;i<${NB};i++){float q=boxT(o,T,uBlk[i],bn);if(q<t){t=q;n=bn;k=2.;}vec2 c=abs(p-uBlk[i].xy);near=min(near,length(max(c-vec2(.5,.62),0.)));}
  vec3 b=o+T*t;float dp=max(0.,WY-b.y),cs=1.;if(uQ>.5){float a=cell(b.xz*vec2(.72,.60)+b.y*.3+N.xz*.4);cs=.86+.42*a*a*smoothstep(4.,14.,dist);}
  float occ=1.;for(int i=0;i<${NB};i++){vec2 c=abs(b.xz+vec2(-.22,.40)*(b.y+3.15)*-.4-uBlk[i].xy);occ*=1.-.55*smoothstep(1.15,.35,length(c*vec2(1.05,.85)))*step(k,1.5);}
  vec4 st=texture2D(uDet,b.zx*vec2(.02,.9)),sm=texture2D(uDet,b.xz*.23);vec3 alb=k<.5?vec3(.115,.105,.085)*(.75+.5*st.g)*(.8+.4*sm.r):k<1.5?vec3(.16,.15,.125)*(.75+.5*sm.r):vec3(.80,.73,.60);
  float nl=k<.5?1.:k<1.5?.34:max(.18,dot(n,normalize(vec3(-.2,.9,.36))));vec3 E=(uLK*.95*nl*cs+vec3(.16,.13,.10))*sun(b)*occ;if(k<1.5)E*=smoothstep(-.02,.30,min(b.x+5.80,-2.95-b.x)+(k>.5?.35:0.))*.7+.3;
  vec3 c=alb*E*RECIPROCAL_PI*1.35;c*=exp(-(t+dp)*vec3(.30,.17,.21));c+=vec3(.0045,.0062,.0048)*(1.-exp(-t*.5));
  float nv=clamp(dot(-I,N),0.,1.),F=.02+.98*pow(1.-nv,5.);vec3 rf=min(mirror(vW,R,.035),vec3(1.1,.95,.75));
  if(R.x<-.002){float s=(-12.1-vW.x)/R.x;vec3 q=vW+R*s;float w=.045*s+.05;float in_=win(q.z,-38.5,-9.,1.);vec3 sf=vec3(.055,.036,.018)*smoothstep(-1.,2.,q.y)*smoothstep(11.5,8.,q.y);for(int i=0;i<3;i++){float y=1.36+3.2*float(i);sf+=vec3(.42,.27,.13)*win(q.y,y-.10,y+.10,w)+vec3(.20,.115,.05)*smoothstep(1.7,0.,y-q.y)*step(q.y,y);}rf+=sf*in_;}
  if(uQ>1.5){vec3 m;for(int i=0;i<${NB};i++){float q=boxT(vW+vec3(0.,.002,0.),R,uBlk[i],m);if(q<20.)rf=vec3(.44,.38,.29)*(.35+.65*max(0.,dot(m,vec3(-.2,.9,.36))));}}
  c=mix(c,rf,clamp(F*1.1,0.,1.));
  // a bright lip where water climbs the blocks and the wall, foam where something fell in
  float lip=exp(-near*16.)*.30+exp(-min(vW.x+5.80,-2.96-vW.x)*18.)*.22;c+=vec3(.10,.088,.070)*lip*sun(vW);
  for(int i=0;i<8;i++){float a=uT-uRip[i].z;if(a>0.&&a<1.8&&uRip[i].w>.3){float d=length(p-uRip[i].xy),r=.28+a*.75;float fo=exp(-pow(abs(d-r)*5.,2.))+.8*exp(-d*d*7.)*exp(-a*2.);float bb=smoothstep(.40,.62,vno(p*17.+uT*.5)*.6+vno(p*37.)*.4);c=mix(c,vec3(.50,.45,.36),clamp(fo*bb*exp(-a*1.7)*uRip[i].w*1.5,0.,.85));}}
  done(c);}`;
export function buildWater(g){
  const rip={value:Array.from({length:8},()=>new THREE.Vector4(0,0,-99,0))},blk={value:Array.from({length:NB},()=>new THREE.Vector4())};
  const L=M_.lite,m=L?L.water({uRip:rip,uBlk:blk}):sh('water',VS,HEAD+WATER,{uRip:rip,uBlk:blk});const w=new THREE.Mesh(new THREE.PlaneGeometry(2.86,36,...(L?[10,110]:[])).rotateX(-PI/2),m);w.position.set(-4.38,-.78,-12);w.receiveShadow=true;g.add(w);
  const r=rng(23),fp=[];for(let i=0;i<NB;i++)fp.push([-4.38+(r()-.5)*1.15,-28.4+i*3.75+r()*1.2,r()*6]);
  const bl=new THREE.InstancedMesh(toGeo(box(.95,.8,1.25,.075,{s:3,nx:2,nz:2})),new THREE.MeshPhysicalMaterial({color:0xefe4cf,roughness:.42,clearcoat:.35,clearcoatRoughness:.25,envMapIntensity:.8}),NB);bl.receiveShadow=true;bl.castShadow=false;bl.frustumCulled=false;g.add(bl);
  let ri=0;const d=new THREE.Object3D();const step=t=>{fp.forEach((p,i)=>{d.position.set(p[0]+.10*sin(t*.23+i),-.985+.035*sin(t*.9+p[2]),p[1]+.18*sin(t*.17+i*2));d.rotation.set(.035*sin(t*.7+i),p[2]+.25*sin(t*.09+i),.045*sin(t*.6+i*3));d.updateMatrix();bl.setMatrixAt(i,d.matrix);blk.value[i].set(d.position.x,d.position.z,d.rotation.y,d.position.y)});bl.instanceMatrix.needsUpdate=true};step(0);
  return{mesh:w,blocks:bl,step,ripple(x,z,a){rip.value[ri++%8].set(x,z,U.uT.value,a)}}}

/* ---------- bottles ---------- */
const GLASS=`varying vec3 vC0;uniform float uOp;
void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);if(dot(N,V)<0.)N=-N;float nv=clamp(dot(N,V),.0,1.);
  // through the bottle as a lens: in, across the round body, out again
  vec3 T=refract(-V,N,.68);vec2 c=vW.xz-vC0.xz;float r=max(length(c),.05);vec2 d=T.xz;float a=max(dot(d,d),1e-4),b=dot(c,d),t=max(0.,-2.*b/a);t=min(t,3.);vec3 Q=vW+T*t,nq=normalize(vec3(-(Q.x-vC0.x),0.,-(Q.z-vC0.z))+vec3(1e-5));vec3 O=refract(T,nq,1.47);if(dot(O,O)<.01)O=reflect(T,nq);
  vec3 body=vC.rgb,sig=-log(clamp(body,.004,.98))*(body.g>.5?1.15:2.1);vec3 bg=Q.y<-.2&&O.y<.05?vec3(.34,.28,.21)*smoothstep(8.,-12.,vW.z)+.02:probe(Q,O,.12)*1.1;if(O.z<-.1&&O.y>-.1){vec3 q=mirror(Q,O,.06);bg=mix(bg,q,.8);}
  float neck=smoothstep(2.9,3.5,vO.y);vec3 tr=exp(-sig*mix(t,t*.35,neck));vec3 col=bg*tr;col+=body*vec3(.30,.24,.17)*pow(1.-nv,2.)*.35*uLK.r;
  vec3 R=reflect(-V,N);float F=.045+.955*pow(1.-nv,5.);vec3 sp=probe(vW,R,.045);
  // tall soft lights either side read as the long highlights glass is known by
  float az=atan(N.x,N.z)-atan(V.x,V.z);az=mod(az+PI,2.*PI)-PI;float side=exp(-pow((az+.62)/.085,2.))*.55+exp(-pow((az-.98)/.045,2.))*.9;side*=smoothstep(.0,.35,vO.y)*smoothstep(3.05,2.2,vO.y)*(.45+.55*smoothstep(10.,-10.,vW.z));
  // the pale board mirrored in the side that faces it
  float bd=max(0.,-R.y)*win(vW.x+R.x*(vW.y+.1)/max(-R.y,.05),-2.6,2.6,.25)*step(0.,-R.y);sp=mix(sp,vec3(.40,.26,.16),clamp(bd*4.,0.,1.));
  col=col*(1.-F)+sp*F*1.25+vec3(1.,.90,.76)*side*F*5.5;done(col);}`;
const GC={a:[.30,.075,.030],g:[.10,.16,.045],c:[.86,.62,.26]};
export function buildGlass(g,list,env){
  const P=toGeo(bottleP(),1),soft=sh('glass',VS,HEAD+GLASS,{uOp:{value:1}});
  const mt=new THREE.Matrix4();const mk=(L,m)=>{const I=new THREE.InstancedMesh(P,m,L.length);L.forEach(([x,z,s,k],i)=>{I.setMatrixAt(i,mt.makeScale(s,s,s).setPosition(x,-.7,z));I.setColorAt(i,new THREE.Color(...GC[k]))});I.frustumCulled=false;g.add(I);return I};
  // one shader for every quality: a bottle works out for itself what it bends. (three's own glass draws the whole kitchen a second time.)
  const all=mk(list,soft);return{all,geo:P}}

/* ---------- lanterns: lit paper on split-bamboo hoops ---------- */
const PAPER=`varying vec3 vC0;uniform float uGl;
void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);if(dot(N,V)<0.)N=-N;float nv=clamp(dot(N,V),0.,1.);float y=vO.y,a=atan(vO.x,vO.z);vec4 d=texture2D(uDet,vec2(a*.9,y*.55)),d2=texture2D(uDet,vec2(a*2.7,y*1.9)+.3);
  float hoop=.5+.5*cos(y*PI*2.*4.35);hoop=pow(hoop,10.);float seam=smoothstep(.035,.0,abs(fract(a/6.2831853*8.+.5)-.5));
  float bulb=exp(-pow((y+.12)/.78,2.));float thru=(.30+.70*pow(nv,.75))*(.24+.92*bulb);thru*=(.80+.38*d.r)*(.93+.14*d2.b);thru*=1.-.50*hoop;thru*=1.-.22*seam;
  // house mark: a block in a ring, brushed on the side that faces the room
  vec2 q=vec2(a*1.32,y);float rr=abs(length(q)-.62)-.045,sq=max(abs(q.x),abs(q.y))-.27;float ink=smoothstep(.03,-.01,min(rr,sq)+(d2.b-.5)*.05);thru*=1.-.72*ink;
  vec3 col=mix(vec3(.62,.13,.022),vec3(1.,.50,.17),clamp(thru*1.15,0.,1.))*thru*uGl;vec3 alb=vec3(.42,.27,.15)*(1.-.6*ink);col+=alb*(uLK*.10*max(0.,N.y+.35)+uAmb*2.)*RECIPROCAL_PI+vec3(.05,.035,.02)*pow(1.-nv,3.)*.5;done(col);}`;
export function buildLanterns(g){const G=toGeo(lathe(fil(curve([[.52,-1.42],[.92,-1.26],[1.24,-.68],[1.33,0],[1.24,.68],[.92,1.26],[.52,1.42]],9).map(([x,y])=>[x*(1-.032*abs(sin(y*PI*4.35))),y,-1]),0,1),40));
  const paper=sh('paper',VS,HEAD+PAPER,{uGl:{value:.62}},{side:THREE.DoubleSide}),black=new THREE.MeshStandardMaterial({color:0x14100d,roughness:.3,metalness:.1,envMapIntensity:.7});
  const C=toGeo(join(...[-1,1].map(s=>xf(rev([[.40,0],[.60,0,.03],[.60,.17,.03],[.40,.17]],32),M(0,s*1.46-.085,0))),xf(rev([[0,0],[.022,0],[.022,6],[0,6]],6),M(0,1.5,0)),xf(rev([[0,0],[.05,0,.02],[.07,-.05,.02],[.045,-.62,.02],[0,-.62]].map(q=>[q[0],q[1],q[2]]).reverse(),10),M(0,-1.55,0))));
  const L=LANT.map(([x,y,z])=>{const pv=new THREE.Group();pv.position.set(x,y+7,z);const o=new THREE.Group();o.position.y=-7;pv.add(o);o.add(new THREE.Mesh(G,paper),new THREE.Mesh(C,black));g.add(pv);return pv});
  return{L,paper,step(t,k){L.forEach((l,i)=>{const s=1+k*3.5;l.rotation.z=.022*s*sin(t*.8+i*2);l.rotation.x=.014*s*sin(t*.63+i)});paper.uniforms.uGl.value=.62*(1+.03*sin(t*7.3)*sin(t*3.1))*(1-.35*k)}}}

/* ---------- gas flames ---------- */
export function buildFlames(g){const n=18,q=new THREE.PlaneGeometry(.24,.36,1,3).translate(0,.13,0),a=q.clone().rotateY(PI/2),G=new THREE.InstancedBufferGeometry();const mg=[q,a];const pos=[],uv=[],ix=[];let b=0;for(const x of mg){pos.push(...x.attributes.position.array);uv.push(...x.attributes.uv.array);for(const i of x.index.array)ix.push(i+b);b+=x.attributes.position.count}G.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));G.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));G.setIndex(ix);
  const s=[],r=rng(5);for(const[x,rad]of BURN)for(let i=0;i<n;i++){const t=i/n*PI*2;s.push(x+cos(t)*rad*.70,-39.7+sin(t)*rad*.70,t,r())}G.setAttribute('s',new THREE.InstancedBufferAttribute(new Float32Array(s),4));
  const m=new THREE.ShaderMaterial({name:'flames',transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,uniforms:{uT:U.uT,uSh:U.uSh,uShat:U.uShat,uK:{value:1}},
    vertexShader:`attribute vec4 s;uniform float uT;uniform mat4 uSh[16];varying vec2 u;varying float f;void main(){u=uv;f=.82+.18*sin(uT*31.+s.w*40.)+.10*sin(uT*17.3+s.w*91.);float h=position.y;vec3 p=vec3(position.x,h*f,position.z);p.x+=h*h*(.95+.25*sin(uT*9.+s.w*30.));float c=cos(s.z),n=sin(s.z);p=vec3(c*p.x-n*p.z,p.y,n*p.x+c*p.z)+vec3(s.x,.02,s.y);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:`varying vec2 u;varying float f;uniform float uK,uShat;void main(){if(uShat>.45)discard;float y=u.y,x=abs(u.x-.5)*2.;float w=mix(.62,.02,pow(y,.8))*smoothstep(-.05,.18,y)+.02;float o=smoothstep(w,w*.35,x),c=smoothstep(w*.55,0.,x)*smoothstep(.62,.08,y);vec3 k=vec3(.03,.13,.62)*o+vec3(.22,.55,1.15)*c;gl_FragColor=vec4(k*uK*f*smoothstep(1.,.80,y),1.);}`});
  const me=new THREE.Mesh(G,m);me.frustumCulled=false;me.renderOrder=1;g.add(me);return{mesh:me,mat:m}}

/* ---------- behind the wall: smoke lit from deep inside, and splinters hanging in the gaps ---------- */
export function buildVoid(g){
  const m=new THREE.ShaderMaterial({name:'void',depthWrite:false,uniforms:{uT:U.uT,uK:{value:0},uDet:U.uDet,uJolt:{value:0}},vertexShader:'varying vec3 w;void main(){w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 w;uniform float uT,uK,uJolt;uniform sampler2D uDet;float f(vec2 p){return .55*texture2D(uDet,p).r+.30*texture2D(uDet,p*2.13+.17).r+.15*texture2D(uDet,p*4.7+.41).a;}
    void main(){vec2 p=w.xy*.021;vec2 q=vec2(f(p+vec2(uT*.006,-uT*.012)),f(p.yx+vec2(.3-uT*.008,uT*.005)))-.5;float far=f(p*1.3+q*.55+vec2(0.,-uT*.010)),mid=f(p*.62+q*.85+vec2(uT*.007,-uT*.022)+.5);float s=smoothstep(.40,.78,far),b=smoothstep(.44,.74,mid);
      float r=length((w.xy-vec2(0.,1.))*vec2(.045,.060));s=smoothstep(.52,.86,far);vec3 c=vec3(.30,.004,.004)*s*s*exp(-r*r*1.2);c+=vec3(.46,.010,.006)*pow(max(s*(1.-b),0.),3.)*exp(-r*r*3.);c*=.25+.75*(1.-b*.95);c*=smoothstep(17.,3.,w.y)*.75+.10;c+=vec3(.0045,.0002,.0002);c*=1.+uJolt*2.2;gl_FragColor=vec4(c*uK,1.);}`});
  const v=new THREE.Mesh(new THREE.PlaneGeometry(130,90),m);v.position.set(0,4,-58);v.visible=false;v.renderOrder=-1;g.add(v);
  const n=120,r=rng(77),P=toGeo(xf(box(1,1,1,.08,{s:1}),M(0,0,0,.4,.3,.2))),p=[],k=[];const G=new THREE.InstancedBufferGeometry();G.index=P.index;G.attributes.position=P.attributes.position;G.attributes.normal=P.attributes.normal;for(let i=0;i<n;i++){const a=r()*6.28,d=3+r()*12;p.push(cos(a)*d,5+sin(a)*d*.62,-44.5-r()*9,r()*6.28);const s=.05+r()**3*.62;k.push(s*(.6+r()),s*(.4+r()*.9),s*(.3+r()*.5),r()<.45?1:0)}
  G.setAttribute('s',new THREE.InstancedBufferAttribute(new Float32Array(p),4));G.setAttribute('k',new THREE.InstancedBufferAttribute(new Float32Array(k),4));
  const dm=new THREE.ShaderMaterial({name:'debris',uniforms:{uT:U.uT,uK:{value:0},uS:{value:0},uHeat:U.uHeat},vertexShader:`attribute vec4 s,k;uniform float uT,uS;varying vec3 n,w;varying float g;mat3 R(vec3 a,float t){float c=cos(t),q=sin(t),o=1.-c;return mat3(o*a.x*a.x+c,o*a.x*a.y-a.z*q,o*a.z*a.x+a.y*q,o*a.x*a.y+a.z*q,o*a.y*a.y+c,o*a.y*a.z-a.x*q,o*a.z*a.x-a.y*q,o*a.y*a.z+a.x*q,o*a.z*a.z+c);}
    void main(){vec3 a=normalize(vec3(sin(s.w*7.),cos(s.w*3.),.4));mat3 m=R(a,s.w*9.+uS*(.35+k.x)+min(uS,1.)*5.);vec3 p=s.xyz;float e=1.-exp(-uS*3.);p.xy+=normalize(p.xy-vec2(0.,5.)+.001)*(e*2.2+uS*.10);p.z+=e*5.*fract(s.w*5.);p.y+=.15*sin(uS*.6+s.w*5.);vec3 q=m*(position*k.xyz)*min(1.,uS*8.);n=m*normal;w=p+q;g=k.w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader:`varying vec3 n,w;varying float g;uniform float uK,uHeat;void main(){vec3 N=normalize(n);vec3 a=mix(vec3(.16,.14,.115),vec3(.15,.17,.085),g);float t=max(0.,dot(N,normalize(vec3(-.2,.75,.62))));float b=pow(max(0.,-N.z*.75+.25),1.5);vec3 c=a*(t*.55+.05)+vec3(.42,.012,.008)*b*.5+vec3(1.2,.18,.05)*uHeat*.18;gl_FragColor=vec4(c,1.);}`});
  const d=new THREE.Mesh(G,dm);d.frustumCulled=false;d.visible=false;g.add(d);
  return{set(k,t,j){const on=k>0;v.visible=d.visible=on;m.uniforms.uK.value=min(1,k*1.3);m.uniforms.uJolt.value=j;dm.uniforms.uS.value=t}}}
