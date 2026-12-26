// The kitchen, put together: geometry from room-set.js, baked light, materials from room-mat.js, moving parts from room-live.js,
// and the moment the chef cuts the whole room apart.
import * as THREE from 'three';
import {SHARDS,END,bottleP} from './room-set.js';
import {loadRoom,tex,detail,U,solid,panel,lamp,tiles,stone,board,M_} from './room-mat.js';
import {buildWater,buildGlass,buildLanterns,buildFlames,buildVoid,toGeo} from './room-live.js';
import {box,M,xf,paint} from './room-kit.js';
import D from './room-data.js';
import {LITE} from './lite.js';
export {END};
const {sin,cos,abs,floor,max,min,hypot,exp}=Math;
let seed=7;export const R=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
await loadRoom();

/* ---------- small shared textures (also used by the tofu and the effects) ---------- */
const P=new Uint8Array(512);for(let i=0;i<512;i++)P[i]=i<256?(R()*256)|0:P[i-256];
const h2=(x,y)=>P[(P[x&255]+y)&255]/255;
function vn(x,y,wx=1e9,wy=1e9){const X=floor(x),Y=floor(y),u=x-X,v=y-Y,a=u*u*(3-2*u),b=v*v*(3-2*v),x0=((X%wx)+wx)%wx,y0=((Y%wy)+wy)%wy,x1=(x0+1)%wx,y1=(y0+1)%wy;return(h2(x0,y0)*(1-a)+h2(x1,y0)*a)*(1-b)+(h2(x0,y1)*(1-a)+h2(x1,y1)*a)*b}
const fbm=(x,y,o=4,wx=1e9,wy=1e9)=>{let s=0,a=.5,t=0;for(let i=0;i<o;i++){s+=a*vn(x+i*17,y+i*31,wx,wy);t+=a;x*=2;y*=2;wx*=2;wy*=2;a*=.5}return s/t}, sst=(a,b,x)=>{x=min(1,max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
export const noiseTex=()=>{const n=256,c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d'),d=g.createImageData(n,n);for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i+=4){d.data[i]=d.data[i+1]=d.data[i+2]=255*fbm(x/n*6,y/n*6,5,6,6);d.data[i+3]=255}g.putImageData(d,0,0);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t};
export const smokeTex=()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),d=g.createImageData(128,128);for(let y=0;y<128;y++)for(let x=0;x<128;x++){const r=hypot(x-64,y-64)/64,a=max(0,1-r)**1.4*sst(.25,.75,fbm(x/22,y/22,4))*255,i=(y*128+x)*4;d.data[i]=d.data[i+1]=d.data[i+2]=255;d.data[i+3]=a}g.putImageData(d,0,0);return new THREE.CanvasTexture(c)};
export const bottleG=()=>toGeo(bottleP());

/* ---------- the cut ---------- */
export const shardU=U.uSh;
const SH=SHARDS.map((s,i)=>{const side=abs(s.x)>8.6,a=i*2.399,dx=s.x,dy=s.y-5.2,l=hypot(dx,dy)+.01,mid=abs(s.x)<4.5;
  return{c:new THREE.Vector3(s.x,s.y,side?-30:-40.4),d:[dx/l,dy/l],amp:(side?1.0:.72)+.42*((i*7)%5)/5+min(.7,l*.035),z:side?-.4:mid?-1.4-1.5*((i*3)%4)/4:(i%2?1:-2.6)*(.7+.5*((i*5)%3)/3),r:side?[.02*sin(a),.028*cos(a),.055*sin(a*1.7+1)]:[.17*sin(a+.6),.21*cos(a*1.3),.12*sin(a*2.1)+.05*Math.sign(dx||1)],w:.012*((i*13)%7)}});
const qe=new THREE.Euler(),qq=new THREE.Quaternion(),m1=new THREE.Matrix4(),m2=new THREE.Matrix4();
/** k 0 = whole, 1 = cut apart; t seconds since the blow: a hard jolt that overshoots, then a slow drift outward */
let open=false;
export function setShatter(k,t){for(let i=0;i<16;i++){const s=SH[i],m=U.uSh.value[i];if(!s||k<=0){if(open&&s&&s.c.x>8)m.makeTranslation(0,-80,0);else m.identity();continue}
    const u=max(0,t-s.w),e=(1-exp(-u*8.5)*cos(u*13))*min(1,k*4),dr=1-exp(-u*.11),f=e*(1+dr*.85),q=e*(1+dr*1.1)+.10*sin(u*.5+i)*dr;
    qq.setFromEuler(qe.set(s.r[0]*q,s.r[1]*q,s.r[2]*q));m.makeTranslation(s.c.x+s.d[0]*s.amp*f,s.c.y+s.d[1]*s.amp*.9*f+.10*sin(u*.6+i*1.7)*dr-.35*dr*(s.y<0?1:0),s.c.z+s.z*e*(1+dr*.5)).multiply(m1.makeRotationFromQuaternion(qq)).multiply(m2.makeTranslation(-s.c.x,-s.c.y,-s.c.z))}}

/* ---------- and how it opens for Julien's shrine: every piece goes its own way, the ceiling and the cabinets (number 13) lift off ---------- */
const GO=SHARDS.map((s,i)=>{const dx=s.x,dy=s.y-5.2,l=hypot(dx,dy)+.01,down=dy<-2||i==8,side=abs(s.x)>8.6;return{c:[s.x,s.y,side?-30:-40.4],d:down?[dx/l*.5,-1]:[dx/l,dy/l+.35],a:down?26:side?46:22,z:down?-4:5,x:new THREE.Vector3(sin(i),cos(i*2),.6).normalize(),r:.5+.5*sin(i*3),w:.26*((i*5)%13)/13,o:i%2?1:-1}});
function setOpen(k,t){if(k>=1){for(let i=0;i<14;i++)U.uSh.value[i].makeTranslation(0,-400,0);return}const j=(1-exp(-t*9)*cos(t*13))*min(1,k*30);for(let i=0;i<16;i++){const s=GO[i],m=U.uSh.value[i];if(!s){i==13?m.makeTranslation(0,j*.25+60*sst(.10,1,k),0):m.identity();continue}if(open&&s.c[0]>8){m.makeTranslation(0,-80,0);continue}
    const e=sst(s.w,s.w+.74,k),f=e*s.a+j*(.35+.25*(i%3)),q=(e*s.r+j*.035*s.o);qq.setFromAxisAngle(s.x,q);m.makeTranslation(s.c[0]+s.d[0]*f,s.c[1]+s.d[1]*f,s.c[2]+s.z*e+j*.5*s.o).multiply(m1.makeRotationFromQuaternion(qq)).multiply(m2.makeTranslation(-s.c[0],-s.c[1],-s.c[2]))}}

/* ---------- geometry with two index ranges ---------- */
function geo(g,inst){const o=new THREE.BufferGeometry(),A=(n,a,s,z)=>o.setAttribute(n,new THREE.BufferAttribute(a,s,z));A('position',g.p,3);A('normal',g.n,3);A('uv',g.u,2);A('col',g.c,4,true);A('mt',g.m,4,true);A('bi',g.b,1);o.setIndex(new THREE.BufferAttribute(g.nv<65536?new Uint16Array(g.i):g.i,1));o.userData={hi:[0,g.nh],lo:g.one?[0,g.nh]:[g.nh,g.nl]};
  if(inst){A('ib',0,0);o.setAttribute('ib',new THREE.InstancedBufferAttribute(new Float32Array(g.base),1));o.setAttribute('ish',new THREE.InstancedBufferAttribute(new Float32Array(g.sh),1))}return o}
let quality=2,bottles=null;const lod=[];
/* Depth first: the fixed parts of the kitchen are drawn once without colour, a hair further back than they are. After that every
   pixel of the room is lit once, instead of once for each thing that stands behind another. */
const depthOnly=()=>new THREE.ShaderMaterial({name:'depth first',uniforms:{uSh:U.uSh},colorWrite:false,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:4,
  vertexShader:`attribute vec4 mt;uniform mat4 uSh[16];
#ifdef USE_INSTANCING
attribute float ish;
#endif
void main(){vec4 p=vec4(position,1.);float sh=mt.b*255.;
#ifdef USE_INSTANCING
p=instanceMatrix*p;sh=ish;
#endif
if(sh<15.5)p=uSh[int(sh+.5)]*p;gl_Position=projectionMatrix*viewMatrix*p;}`,fragmentShader:'void main(){gl_FragColor=vec4(0.);}'});
export function setQuality(q){quality=q;U.uQ.value=q;for(const m of lod){const G=m.geometry.userData;G.now=q>1||(q==1&&m.userData.near)?G.hi:G.lo;m.geometry.setDrawRange(...G.now);if(m.userData.far&&!U.uSh.value[13].elements[13])m.visible=m.userData.twin.visible=q>0||LITE.on}if(bottles)bottles.setDrawRange(...(q>1?bottles.userData.hi:bottles.userData.lo))}

/** S: the shapes, from play-made.js. env: what shiny things reflect; may be handed in later as U.uEnv */
export function buildKitchen(q,env,S){
  const g=new THREE.Group(), mats={};
  {const n=LITE.on?D.lite.slots:D.slots;if(S.slots!=n)console.warn('room light was baked for other geometry: '+n+' vs '+S.slots+(LITE.on?', run lite-room.mjs':', run room-bake.py light'))}
  U.uLB.value=tex.light;U.uLM.value=tex.lm;U.uBd.value=tex.board;U.uWt.value=tex.wet;U.uLab.value=tex.lab;U.uCard.value=tex.card;U.uDet.value=detail(P);U.uEnv.value=env;
  Object.assign(mats,{solid:solid(),prop:null,steel:panel(),hood:null,lamp:lamp(),wall:tiles('wall'),back:tiles('back'),right:stone('right'),left:stone('left')});mats.prop=mats.solid;mats.hood=mats.steel;
  const add=(m,o={})=>{m.frustumCulled=false;Object.assign(m.userData,o);m.geometry.userData.now=m.geometry.userData.hi;lod.push(m);g.add(m);return m};
  for(const k in S.merged){const m=add(new THREE.Mesh(geo(S.merged[k]),mats[k]),{near:k=='prop'});m.name=k;m.receiveShadow=k=='left'||k=='right';if(k=='prop'){m.geometry.computeBoundingSphere();m.frustumCulled=true}}
  const mx=new THREE.Matrix4(),cl=new THREE.Color();
  for(const s of S.inst){if(!s.list.length)continue;const m=add(new THREE.InstancedMesh(geo(s,1),mats[s.k],s.list.length),{near:s.k=='prop',far:s.o.far});m.name=s.k+' set';s.list.forEach(([a,c],i)=>{m.setMatrixAt(i,mx.fromArray(a));m.setColorAt(i,cl.set(c??0xffffff))})}
  {const D=depthOnly();for(const m of lod){const t=m.isInstancedMesh?new THREE.InstancedMesh(m.geometry,D,0):new THREE.Mesh(m.geometry,D);if(m.isInstancedMesh){t.instanceMatrix=m.instanceMatrix;t.count=m.count}t.frustumCulled=m.frustumCulled;t.renderOrder=-3;t.name='depth';m.renderOrder=2;m.userData.twin=t;g.add(t)}}
  /* cutting board */
  {const Q=xf(box(5.2,.62,44,.11,LITE.on?{s:3,nx:8,nz:48}:{s:4,nz:1}),M(0,-.31,END+22)),b=new THREE.Mesh(toGeo(Q),board());const n=Q.nv,c=new Uint8Array(n*4).fill(200),m=new Uint8Array(n*4).fill(0);for(let i=2;i<m.length;i+=4)m[i]=255;b.geometry.setAttribute('col',new THREE.BufferAttribute(c,4,true));b.geometry.setAttribute('mt',new THREE.BufferAttribute(m,4,true));b.geometry.setAttribute('bi',new THREE.BufferAttribute(new Float32Array(n),1));b.receiveShadow=true;b.frustumCulled=false;b.name='board';g.add(b);mats.board=b.material}
  const water=buildWater(g), glass=buildGlass(g,S.glass,env), lan=buildLanterns(g), fl=buildFlames(g), vd=buildVoid(g);
  bottles=glass.geo;setQuality(q);setShatter(0,0);
  // what is made of nothing but pieces that go away need not be drawn while they are gone
  const loose=lod.filter(m=>{const A=m.geometry.attributes,a=m.isInstancedMesh?A.ish.array:A.mt.array,d=m.isInstancedMesh?1:4;for(let i=d==1?0:2;i<a.length;i+=d)if(a[i]>13.5)return false;return true});let parted=0;
  let tofu=null,tg=null;
  const track=(m,poly)=>{tofu=m;tg=null};
  return{group:g,water:water.mesh,mats,glass,vd,shards:SHARDS,lanterns:lan.L,setQ:setQuality,track,
    ripple(x,z,a=.35){water.ripple(x,z,a)},
    update(t,cam){U.uT.value=t;water.step(t);lan.step(t,U.uShat.value);
      if(!tofu)tofu=g.parent?.children.find(o=>o.isMesh&&o.customDepthMaterial)??null;
      if(tofu){if(tg!==tofu.geometry){tg=tofu.geometry;if(!tg.boundingBox)tg.computeBoundingBox()}const b=tg.boundingBox,p=tofu.position,on=tofu.visible&&p.y<.5&&p.z>END;U.uTof.value.set(p.x+(b.min.x+b.max.x)/2,p.y,p.z,on?1-min(1,p.y*2):0);U.uTofS.value.set((b.max.x-b.min.x)/2,b.max.y,(b.max.z-b.min.z)/2)}},
    shatter(k,t){setShatter(k,t);U.uShat.value=min(1,max(0,k));const h=k>0?exp(-t*1.5)+.05*(1+sin(t*2.1))*.5:0;U.uHeat.value=h;vd.set(k,t,k>0?exp(-t*3):0);
      const F=U.uFl.value;for(let i=0;i<16;i++){const dead=i==3||i==7;const w=k>0?(t<1.1?(sin(t*(47+i*9))*sin(t*(23+i*5))>-.1?1:.15):dead?.10+.25*(sin(t*31+i)*sin(t*7.3+i)>.55?1:0):.92+.08*sin(t*13+i)):1;F[i]=w}this.base=null},
    /** the room opens: k 0 = whole, 1 = gone; t: seconds since it cracked */
    part(k,t){if(!k&&!parted)return;const was=parted;parted=k;if(k>0){setOpen(k,t);vd.set(0,0,0);U.uShat.value=min(1,k*8);U.uHeat.value=max(exp(-t*1.1),t>9?.5*(1-k):0)}else{setShatter(0,0);U.uShat.value=U.uHeat.value=0}
      const F=U.uFl.value;for(let i=0;i<16;i++)F[i]=k>0&&t<1.3?(sin(t*(47+i*9))*sin(t*(23+i*5))>-.1?1:.12):1;this.base=null;if(k>=1!==was>=1)for(const m of loose)m.visible=m.userData.twin.visible=k<1&&(!m.userData.far||quality>0||LITE.on)},
    /** the wall on his left steps aside while a camera looks through it */
    open(v){if(v===open)return;open=v;if(!(U.uShat.value>0))setShatter(0,0)},
    /** the lamps go down: 0 on, 1 out */
    lamps(k){const F=U.uFl.value,B=this.base??=Array.from({length:16},(_,i)=>F[i]??1);if(k===this.dk&&this.was===B)return;this.dk=k;this.was=B;for(let i=0;i<16;i++)F[i]=B[i]*(1-.955*k)}}}

/* ---------- reflections: the room itself, photographed offline; a box of lights if that picture is missing ---------- */
/** has the shaders for that built ahead of time. to: any picture that is not the screen */
export function envSoon(renderer,to){if(LITE.on)return{dispose(){}};const was=renderer.getRenderTarget(),P=[32,256].map(size=>{const p=new THREE.PMREMGenerator(renderer);try{renderer.setRenderTarget(to);p._setSize(size);const t=p._allocateTargets();p._compileMaterial(p._blurMaterial);p.compileEquirectangularShader();t.dispose()}catch(e){console.warn(e)}return p});
  renderer.setRenderTarget(was);const p=P[1],drop=p.dispose.bind(p);p.dispose=()=>{drop();P[0].dispose()};return p} // 32: the small studio the knives carry with them
export function buildEnv(renderer,p){if(LITE.on)return null;p??=new THREE.PMREMGenerator(renderer);const s=new THREE.Scene();
  if(tex.env){const m=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{t:{value:tex.env}},vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 d;uniform sampler2D t;void main(){vec3 n=normalize(d);vec2 u=vec2(atan(n.x,-n.z)/6.2831853+.5,acos(clamp(n.y,-1.,1.))/3.14159265);vec3 c=texture2D(t,u).rgb;gl_FragColor=vec4(c*c*24.,1.);}'});s.add(new THREE.Mesh(new THREE.SphereGeometry(20,64,32),m))}
  else{const b=(w,h,d,x,y,z,c)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshBasicMaterial({color:new THREE.Color(...c)}));m.position.set(x,y,z);s.add(m)};
    s.add(new THREE.Mesh(new THREE.BoxGeometry(40,26,40),new THREE.MeshBasicMaterial({color:new THREE.Color(.030,.026,.021),side:THREE.BackSide})));
    b(1.2,.3,26,0,10,0,[13,11.6,9.4]);b(26,.5,.4,0,5.4,-18,[7,5.4,3.6]);b(26,7,.3,0,1,-19,[.26,.23,.14]);b(.3,9,16,18,2,-4,[.22,.20,.17]);for(const y of[-2.5,.7,3.9])b(.3,.25,24,-16,y,-4,[1.7,1.0,.48]);b(.3,10,24,-17,1,-4,[.14,.10,.05]);b(5.2,.3,36,0,-4.6,0,[.42,.27,.17]);b(9,.3,36,8,-5,0,[.30,.25,.19]);b(7,3,.3,9,5,18,[1.5,1.25,.95]);b(4,2.4,.3,-9,6,18,[1.9,1.35,.8])}
  const t=p.fromScene(s,tex.env?0:.03,.1,100).texture;U.uEnv.value=t;return t}
