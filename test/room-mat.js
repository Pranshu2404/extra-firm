// Surfaces of the kitchen. Static pieces take their light from the bake (one channel per light group, so groups can still
// flicker and change colour) plus one live shadow; reflections are traced against the real room instead of a distant sky.
import * as THREE from 'three';
import D from './room-data.js';
import {PLANES,PLATES,HOODBARS} from './room-set.js';
import {LITE} from './lite.js';
import {liteRoom} from './lite-room.js';
const V=(x,y,z)=>new THREE.Vector3(x,y,z), f=x=>{const s=(+x).toFixed(5);return s};
/* ---------- assets ---------- */
export const tex={};
const url=n=>new URL('./'+n,import.meta.url).href;
const image=n=>new Promise(r=>{const i=new Image();i.onload=()=>(i.decode?i.decode():Promise.resolve()).then(()=>r(i),()=>r(i));i.onerror=()=>{console.warn('missing '+n);r(null)};i.src=url(n)});
function mk(img,{srgb,flip=false,near,mip=true,aniso=1,wrap}={},fb=[128,128,128]){let t;if(img)t=new THREE.Texture(img);else t=new THREE.DataTexture(new Uint8Array([...fb,255]),1,1);t.flipY=img?flip:false;t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;if(near){t.minFilter=t.magFilter=THREE.NearestFilter;t.generateMipmaps=false}else if(!mip){t.minFilter=THREE.LinearFilter;t.generateMipmaps=false}else if(!img)t.minFilter=THREE.LinearFilter;t.magFilter=near?THREE.NearestFilter:THREE.LinearFilter;t.anisotropy=aniso;if(wrap)t.wrapS=t.wrapT=THREE.RepeatWrapping;t.needsUpdate=true;return t}
export async function loadRoom(){const[a,b,c,d,e,g,h]=await Promise.all((LITE.on?['room-light-s.webp','room-lm.webp','room-board-s.webp','room-wet-s.webp','room-labels-s.webp','room-card.webp','room-cube.webp']:['room-light.webp','room-lm.webp','room-board.webp','room-wet.webp','room-labels.webp','room-card.webp','room-env.webp']).map(image));
  tex.light=mk(a,{near:1},[90,90,40]);tex.lm=mk(b,{mip:false},[90,90,40]);tex.board=mk(c,{srgb:1,aniso:LITE.on?4:8},[206,152,108]);tex.wet=mk(d,{aniso:LITE.on?2:4},[0,0,128]);if(LITE.on)tex.board.wrapT=tex.wet.wrapT=THREE.MirroredRepeatWrapping;tex.lab=mk(e,{srgb:1,flip:true,aniso:4},[210,196,160]);tex.card=mk(g,{},[30,26,18]);tex.env=h?LITE.on?LITE.room(h):mk(h,{mip:false}):null;tex.ok=!!a}
/** small tiling noise: r clouds, g streaks along v, b grain, a cells */
export function detail(P,n=256){const h=(x,y)=>P[(P[x&255]+y)&255]/255,vn=(x,y,w,q)=>{const X=Math.floor(x),Y=Math.floor(y);let u=x-X,v=y-Y;u*=u*(3-2*u);v*=v*(3-2*v);const a=X%w,b=Y%q,c=(a+1)%w,d=(b+1)%q;return(h(a,b)*(1-u)+h(c,b)*u)*(1-v)+(h(a,d)*(1-u)+h(c,d)*u)*v};
  const o=new Uint8Array(n*n*4);for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i+=4){const u=x/n,v=y/n;o[i]=255*(.5*vn(u*5,v*5,5,5)+.27*vn(u*11,v*11,11,11)+.15*vn(u*23,v*23,23,23)+.08*vn(u*47,v*47,47,47));o[i+1]=255*(.42*vn(u*96,v*3,96,3)+.33*vn(u*41+7,v*2,41,2)+.25*vn(u*17+3,v*4,17,4));o[i+2]=255*(.6*vn(u*128,v*128,128,128)+.4*vn(u*64,v*64,64,64));o[i+3]=255*vn(u*9+50,v*9+20,9,9)}
  const t=new THREE.DataTexture(o,n,n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t}

/* ---------- the volume the one live shadow covers ---------- */
export const SHADOW={w:18,h:48,d:42};

/* ---------- shared uniforms ---------- */
export const U={uT:{value:0},uSh:{value:Array.from({length:16},()=>new THREE.Matrix4())},uShat:{value:0},uHeat:{value:0},uRed:{value:0},
  uLK:{value:V(1,.74,.48)},uLT:{value:V(1,1,1)},uLH:{value:V(1,1,1)},uLF:{value:V(1,1,1)},uLS:{value:V(1,1,1)},uLU:{value:V(1,1,1)},uAmb:{value:V(.02,.017,.014)},
  uEnv:{value:null},uEnvI:{value:1},uLB:{value:null},uLM:{value:null},uDet:{value:null},uLab:{value:null},uBd:{value:null},uWt:{value:null},uCard:{value:null},
  uTubeR:{value:V(7,6.3,5.2)},uBarR:{value:V(2.9,2.35,1.7)},uCardI:{value:1.5},uChef:{value:new THREE.Vector4(0,1,0,0)},uTof:{value:new THREE.Vector4(0,0,0,0)},uTofS:{value:V(.5,1.5,.5)},uLamp:{value:new Float32Array([5.2,1.7,4.6,3,1.2,1.5])},uFl:{value:new Float32Array(17).fill(1)},uQ:{value:2}};
const pl=PLANES.map(([a,b,d])=>`vec3(${f(a)},${f(b)},${f(d)})`).join(','), top=D.top;
const LK={}; // uniforms for one material: three's lights and fog by value, everything else shared
const uni=x=>({...THREE.UniformsUtils.merge([THREE.UniformsLib.lights,THREE.UniformsLib.fog]),...U,...x});

const VARY=`varying vec3 vW,vN,vO;varying vec2 vU;varying vec4 vC;varying vec2 vM;varying vec3 vA,vB;varying float vS;`;
const VERT=`${VARY}attribute vec4 col;attribute vec4 mt;attribute float bi;uniform sampler2D uLB;uniform mat4 uSh[16];
#ifdef USE_INSTANCING
attribute float ib,ish;
#endif
#include <common>
#include <shadowmap_pars_vertex>
void main(){vec4 worldPosition=vec4(position,1.);vec3 n=normal;vec3 c=pow(col.rgb,vec3(2.2));float sh=mt.b*255.,ix=bi;
#ifdef USE_INSTANCING
worldPosition=instanceMatrix*worldPosition;n=mat3(instanceMatrix)*n;ix+=ib;sh=ish;
#ifdef USE_INSTANCING_COLOR
c*=instanceColor;
#endif
#endif
vO=worldPosition.xyz;
#ifdef LM
vA=vB=vec3(0.);
#else
int i=int(ix+.5);ivec2 q=ivec2(i&1023,i>>10);vec3 a=texelFetch(uLB,q,0).rgb,b=texelFetch(uLB,q+ivec2(0,${D.rows}),0).rgb;vA=a*a*vec3(${top.slice(0,3).map(f)});vB=b*b*vec3(${top.slice(3).map(f)});
#endif
if(sh>12.5&&sh<13.5&&uSh[13][3].y==0.)sh=255.;vS=sh;if(sh<15.5){mat4 S=uSh[int(sh+.5)];worldPosition=S*worldPosition;n=mat3(S)*n;}
vW=worldPosition.xyz;vN=n;vU=uv;vC=vec4(c,col.a);vM=mt.rg*vec2(1.,255.);vec3 transformedNormal=mat3(viewMatrix)*normalize(n);
#include <shadowmap_vertex>
gl_Position=projectionMatrix*viewMatrix*worldPosition;}`;

/* ---------- shared fragment code ---------- */
const FRAG_=`${VARY}
#include <common>
#include <packing>
#include <lights_pars_begin>
#define ENVMAP_TYPE_CUBE_UV
#define CUBEUV_TEXEL_WIDTH ${1/768}
#define CUBEUV_TEXEL_HEIGHT ${1/1024}
#define CUBEUV_MAX_MIP 8.0
#include <cube_uv_reflection_fragment>
#include <shadowmap_pars_fragment>
uniform float uT,uShat,uHeat,uRed,uEnvI,uQ,fogDensity;uniform vec3 fogColor,uLK,uLT,uLH,uLF,uLS,uLU,uAmb,uTubeR,uBarR,uTofS;uniform vec4 uChef,uTof;uniform float uCardI;uniform sampler2D uEnv,uLM,uDet,uLab,uBd,uWt,uCard;
const vec3 PL[5]=vec3[5](${pl});
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vno(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
// light groups -> irradiance. a: key, tube+bounce, hood  b: flames, accents, openness
vec3 irr(vec3 a,vec3 b,vec3 w,float sh){float hot=smoothstep(.0,.05,a.y);return uLK*a.x*sh+uLT*a.y*mix(vec3(1.,.86,.72),vec3(1.),hot)+uLH*a.z+uLF*b.x+mix(uLU,uLS,smoothstep(-9.6,-10.8,w.x))*b.y*(1.+5.*step(11.4,w.x)*step(-19.,w.z))+uAmb*b.z;}
float keyShadow(){
#if NUM_DIR_LIGHT_SHADOWS > 0
return receiveShadow?getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowIntensity,directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]):1.;
#else
return 1.;
#endif
}
// reflection probe pinned to the walls of the room
vec3 probe(vec3 P,vec3 R,float r){R=normalize(R+vec3(1e-4));vec3 q=clamp(P,vec3(-13.6,-3.,-42.4),vec3(11.6,16.,9.));vec3 m=max((vec3(11.7,16.5,12.)-q)/R,(vec3(-14.,-9.,-42.6)-q)/R);float t=min(min(m.x,m.y),m.z);return textureCubeUV(uEnv,q+R*t-vec3(0.,4.2,-12.),r).rgb*uEnvI;}
vec2 dfg(float r,float nv){vec4 c=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a=min(c.x*c.x,exp2(-9.28*nv))*c.x+c.y;return vec2(-1.04,1.04)*a+c.zw;}
float win(float x,float a,float b,float w){return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));}
// what a flat, shiny surface sees: ceiling tube, the lit back wall, the chef standing in front of it
vec3 mirror(vec3 P,vec3 R,float k){vec3 c=vec3(.006,.005,.004)+vec3(.010,.008,.006)*smoothstep(.5,-.1,R.y);
  if(R.y>.004){float t=(14.28-P.y)/R.y;vec3 q=P+R*t;float w=k*t+.03;c+=uTubeR*win(q.x,-.27,.27,w)*min(1.,.54/(w*1.1+.27))*win(q.z,-28.,-1.,w*1.6)*(1.-smoothstep(60.,140.,t));}
  if(R.z<-.002){float t=(-39.-P.z)/R.z;vec3 q=P+R*t;float w=k*t;vec2 u=vec2((q.x+15.)/28.,(q.y+1.)/14.);float a=win(u.x,0.,1.,.02+w*.03)*win(u.y,0.,1.,.02+w*.05);if(a>.001){vec3 e=textureLod(uCard,vec2(u.x,1.-u.y),clamp(log2(w*18.+1.),0.,7.)).rgb;e=e*e*8.*uCardI;float bg=0.;${HOODBARS.map(([a,b])=>`bg+=win(q.x,${f(a)},${f(b)},.12+w*.7);`).join('')}e+=uBarR*bg*win(q.y,9.25,10.55,.10+w*.6)*min(1.,1.3/(1.3+w))*(1.-smoothstep(.0,1.,abs(q.y-9.9))*.35);
      float s=(-33.2-P.z)/R.z;vec3 g=P+R*s;g.x-=uChef.x;float b=k*s*1.2+.10;vec2 y=abs(vec2(g.x,g.y-4.7))-vec2(1.75+.5*smoothstep(3.,6.3,g.y),2.9);float body=1.-smoothstep(-b,b,max(y.x,y.y)),apr=body*(1.-smoothstep(1.6-b,1.6+b,g.y)),head=1.-smoothstep(-b,b,length((g.xy-vec2(0.,8.75))*vec2(1.15,.85))-.82),hat=win(g.x,-.92,.92,b)*win(g.y,9.7,11.6,b);
      vec3 ch=vec3(.42,.36,.29);e=mix(e,ch,body*uChef.y);e=mix(e,vec3(.012,.012,.018),apr*uChef.y);e=mix(e,vec3(.20,.09,.05),head*uChef.y);e=mix(e,ch,hat*uChef.y);c=mix(c,e,a);}}
  return c;}
vec3 mirrorV(vec3 P,vec3 R,float k,float a){vec3 c=vec3(0.);float n=0.;int N=uQ>1.5?6:uQ>.5?3:1;for(int i=0;i<N;i++){float f=(float(i)+.5)/float(N)*2.-1.;float w=1.-.55*f*f;c+=mirror(P,normalize(R+vec3(0.,f*a,0.)),k)*w;n+=w;}return c/n;}
// a row of soft ceiling panels seen only in shiny wood: the pale window shapes on the left half of the board
float glint(vec3 P,vec3 R,float w){if(R.y<.03)return 0.;vec3 q=P+R*((13.-P.y)/R.y);float z=mod(q.z+4.,12.)-6.;return win(q.x,-10.,-1.7,w)*win(z,-3.4,3.4,w)*(1.-smoothstep(38.,70.,-q.z));}
float cutDist(vec3 p){float d=1e3;for(int i=0;i<5;i++)d=min(d,abs(dot(p.xy,PL[i].xy)-PL[i].z));return d;}
// red light leaking round the shards, white-hot edges right after the cut
vec3 wound(vec3 alb){if(uShat<=0.||vS>15.5)return vec3(0.);float d=cutDist(vO);float e=exp(-d*42.),g=exp(-d*3.4);return vec3(1.9,.20,.07)*e*(uHeat*2.6+.055)+alb*vec3(.85,.014,.010)*g*uShat*(.16+uHeat*.7);}
void done(vec3 c){c=max(c,vec3(0.));float d=length(vW-cameraPosition);c=mix(fogColor,c,exp(-fogDensity*fogDensity*d*d));gl_FragColor=vec4(min(c,vec3(60.)),1.);}
vec4 lmAt(vec3 p,vec4 r,vec3 o,vec3 iu,vec3 iv){return vec4(0.);}
void lmap(vec2 q,vec4 r,out vec3 a,out vec3 b){vec2 h=vec2(${f(.5/D.atlas[0])},${f(.5/D.atlas[1])});vec2 u=r.xy+clamp(q*r.zw,h,r.zw-h);u.y*=.5;a=texture2D(uLM,u).rgb;b=texture2D(uLM,u+vec2(0.,.5)).rgb;a*=a*vec3(${top.slice(0,3).map(f)});b*=b*vec3(${top.slice(3).map(f)});}
`;
/* phones look the room up in a real cube (lite.js) */
const FRAG=LITE.on?FRAG_.replace(/#define ENVMAP_TYPE_CUBE_UV[\s\S]*?#include <cube_uv_reflection_fragment>/,'uniform samplerCube uCub;').replace('return textureCubeUV(uEnv,q+R*t-vec3(0.,4.2,-12.),r).rgb*uEnvI;','return textureLod(uCub,q+R*t-vec3(0.,4.2,-12.),r*5.).rgb*uEnvI;'):FRAG_;
const plate=k=>{const p=PLATES[k],d=v=>v[0]*v[0]+v[1]*v[1]+v[2]*v[2],r=D.plates[k],i=v=>v.map(x=>f(x/d(v)));return`lmap(vec2(dot(vO-vec3(${p.o.map(f)}),vec3(${i(p.u)})),dot(vO-vec3(${p.o.map(f)}),vec3(${i(p.v)}))),vec4(${r.map(f)}),vA_,vB_);`};
const make=(fs,x={},o={})=>{const m=new THREE.ShaderMaterial({uniforms:uni(x),vertexShader:VERT,fragmentShader:FRAG+fs,lights:true,fog:true,defines:o.defines??{},...o.p});m.name=o.name??'room';return m};
export const M_={make,uni,VERT,FRAG,VARY,plate,get lite(){return lite}};

/* ---------- most props: vertex-painted PBR with a little surface character per kind ---------- */
const SOLID=(panel)=>`void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);if(dot(N,V)<0.&&!gl_FrontFacing)N=-N;float rough=vC.a,metal=vM.x;int k=int(vM.y+.5);vec3 alb=vC.rgb,emi=vec3(0.);float ao=vB.z;
  vec2 lu=k==3?vU:vec2(.985,.03);vec4 lb=texture2D(uLab,lu);vec4 d0=texture2D(uDet,vU*.37),d1=texture2D(uDet,k==2?vec2(vU.x*.55,vU.y*.045):vec2(vU.y*.8,vU.x*.035));vec3 T=normalize(abs(N.y)>.9?vec3(1.,0.,0.):cross(vec3(0.,1.,0.),N)),B=cross(N,T);float an=0.;
  if(k==0){rough*=.75+.6*d0.r;N=normalize(N+(T*(d0.a-.5)+B*(d0.r-.5))*.035);}
  else if(k==1){float s=d1.g-.5;rough=clamp(rough*(.8+.5*d1.g)+.10*(d0.r-.4),.08,1.);N=normalize(N+B*s*.05+T*(d0.a-.5)*.03);an=.55;}
  else if(k==2){alb*=.62+.8*d1.g;rough*=.8+.45*d1.g;N=normalize(N+T*(d1.g-.5)*.10);}
  else if(k==3){alb=lb.rgb;N=normalize(N+(T*(d0.b-.5)+B*(d0.r-.5))*.05);}
  else if(k==4){float w=.5+.25*(sin(vU.x*170.)+sin(vU.y*170.));alb*=.9+.14*w*d0.b;N=normalize(N+(T*(d0.r-.5)+B*(d0.a-.5))*.25);}
  else if(k==5){alb*=.7+.7*d0.b;rough*=.8+.4*d0.r;N=normalize(N+(T*(texture2D(uDet,vU*1.7).b-.5)+B*(texture2D(uDet,vU*1.7+.4).b-.5))*.16);}
  else if(k==6){rough=clamp(rough*(.55+1.1*d0.r),.06,1.);N=normalize(N+(T*(d0.a-.5)+B*(d0.r-.5))*.05+B*(d1.g-.5)*.035);an=.35;}
  else if(k==7){N=normalize(N+(T*(d0.b-.5)+B*(d0.r-.5))*.04);}
  else if(k==9){float w=sin(vU.x*62.)*sin(vU.y*50.);alb*=.80+.35*d0.b+.10*w;N=normalize(N+(T*cos(vU.x*62.)+B*cos(vU.y*50.))*.12);}
  else if(k==8){float l=fract(vO.z*1.6+.1*d0.r);alb=mix(vec3(.10,.075,.055),vec3(.26,.22,.18),smoothstep(.3,.7,texture2D(uDet,vec2(vU.y*.9,vU.x*.3)).r));alb*=mix(.55,1.,smoothstep(.02,.08,l)*smoothstep(1.,.9,l));alb=mix(alb,vec3(.42,.38,.33),step(-43.02,vO.z)*step(vO.z,-42.7));rough=.75;metal=0.;alb*=.42;float e=smoothstep(.35,.85,d0.r);float lip=exp(-abs(vO.z+42.9)*9.);emi=vec3(1.7,.16,.05)*uHeat*(e*.28+lip*1.1)+vec3(.030,.0008,.0006)*uShat*(.3+e+lip*1.5);emi*=smoothstep(.85,.45,abs(N.z));}
  ${panel?`{float s=texture2D(uDet,vec2(vU.y*1.35,vU.x*.02)).g-.5,s2=texture2D(uDet,vec2(vU.y*.23+.3,vU.x*.011)).g-.5;float nz=smoothstep(30.,8.,length(vW-cameraPosition));rough=clamp(rough+.05*s*nz+.07*(d0.r-.5),.12,.8);N=normalize(N+vec3(0.,1.,0.)*(s*.012*nz+s2*.022)+T*(d0.a-.5)*.010);an=.82;alb*=1.+.05*s*nz+.06*(d0.r-.5);}`:''}
  float nv=clamp(dot(N,V),.02,1.);vec3 E=irr(vA,vB,vO,1.);
  // probe light follows the local light level, so nothing glows in a dark corner
  float loc=clamp(lum(E)*2.4+.05,0.,1.35);vec3 aN=normalize(cross(cross(T,V),T)),bN=normalize(mix(N,aN,an*(1.-rough*.35)));vec3 R=reflect(-V,bN);R=normalize(mix(R,N,rough*rough*.8));float so=clamp(pow(nv+ao,exp2(-16.*rough-1.))-1.+ao,0.,1.);
  vec3 pr=probe(vW,R,rough)*mix(so,1.,.12)*mix(loc,1.,.18);
  ${panel?'pr=mix(pr,mirrorV(vW,R,rough*rough*.55+.02,.16+.35*rough),.62)*mix(so,1.,.4);':''}float sat=metal*smoothstep(.10,.55,rough)*.72;pr=mix(pr,E*RECIPROCAL_PI*1.7,sat);
  vec3 f0=mix(vec3(.04),alb,metal);vec2 ab=dfg(rough,nv);vec3 c=alb*(1.-metal)*E*RECIPROCAL_PI+pr*(f0*ab.x+ab.y);
  if(k==4)c+=alb*E*pow(1.-nv,3.)*.10;if(k==7||k==10)c+=alb*E*.06;
  c+=emi;if(k!=8)c+=wound(alb);done(c);}`;
const lite=LITE.on?liteRoom(U):null; // phones have their own (lite-room.js)
export const solid=()=>lite?.solid()??make(SOLID(0),{},{name:'solid'}), panel=()=>lite?.panel()??make(SOLID(1),{},{name:'panel'});

/* ---------- lamps ---------- */
export const lamp=()=>new THREE.ShaderMaterial({name:'lamp',uniforms:uni(),fog:true,lights:true,vertexShader:VERT,fragmentShader:`${VARY}uniform float uLamp[6],uFl[17];uniform float uT;void main(){int k=int(vM.y+.5);float s=vS<15.5?uFl[int(vS+.5)]:1.;gl_FragColor=vec4(vC.rgb*uLamp[k]*s,1.);}`});

/* ---------- glazed finger tiles, worked out in the shader so no two are alike ---------- */
const TILE=k=>`void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);vec3 vA_,vB_;${plate(k)}
  vec2 p=${k=='wall'?'vec2(vO.x,vO.y+.34)':'vec2(-vO.z,vO.y+.2)'},sz=vec2(.30,1.16),q=p/sz;float col=floor(q.x);q.y+=.5*mod(col,2.)*0.;vec2 id=floor(q),g=(fract(q)-.5)*sz;vec2 fw=fwidth(p);float far=smoothstep(.35,1.4,fw.x/sz.x*3.);
  float r1=h21(id),r2=h21(id+17.3),r3=h21(id+41.7);vec2 e=sz*.5-abs(g);float ed=min(e.x,e.y),gr=smoothstep(.006-fw.x*.7,.018+fw.x*.9,ed);
  vec2 bv=vec2(smoothstep(.075,.012,e.x)*sign(g.x),smoothstep(.075,.012,e.y)*sign(g.y));vec4 d=texture2D(uDet,p*.21+r1*3.),w=texture2D(uDet,p*vec2(.9,.33)+r2*5.);
  vec3 alb=vC.rgb*mix(vec3(.66,.70,.62),vec3(1.38,1.30,1.12),r1*.65+.35*d.r);alb=mix(alb,vec3(.20,.135,.055),.42*smoothstep(.72,.98,r2));alb*=mix(1.,.62,smoothstep(.10,.0,ed)*(1.-far));
  vec3 grout=vec3(.045,.040,.032);alb=mix(grout,alb,mix(gr,.86,far));float rough=mix(.75,.13+.14*d.r+.12*far,gr);
  vec3 S=${k=='wall'?'vec3(1.,0.,0.)':'vec3(0.,0.,-1.)'};vec3 Nn=normalize(N+(S*((r2-.5)*.055+bv.x*.55*(1.-far)+(w.r-.5)*.10)+vec3(0.,1.,0.)*((r3-.5)*.06+bv.y*.20*(1.-far)+(w.a-.5)*.10))*gr);
  if(vS<15.5){}float nv=clamp(dot(Nn,V),.02,1.);vec3 E=irr(vA_,vB_,vO,1.);float ao=vB_.z,loc=clamp(lum(E)*2.2+.04,0.,1.3);vec3 R=reflect(-V,Nn);vec3 pr=probe(vW,R,rough)*(.25+.75*ao)*mix(loc,1.,.12);
  // glaze picks up the hood light above it as a long soft streak
  vec3 Lh=normalize(vec3(0.,9.9-vO.y,3.2));vec3 H=normalize(Lh+V);float gl=pow(max(dot(Nn,H),0.),90.)*1.6*gr;vec2 ab=dfg(rough,nv);vec3 c=alb*E*RECIPROCAL_PI+pr*(.045*ab.x+ab.y)+uLH*vA_.z*gl*.55;
  c+=wound(alb);done(c);}`;
export const tiles=k=>lite?.tiles(k)??make(TILE(k),{},{name:'tiles-'+k,defines:{LM:1}});

/* ---------- pale stone counters ---------- */
const STONE=k=>`void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);vec3 vA_,vB_;${plate(k)}
  vec2 p=vO.xz;vec4 a=texture2D(uDet,p*.11),b=texture2D(uDet,p*.53+.3),c1=texture2D(uDet,p*1.9);float sp=smoothstep(.70,.80,c1.b)*.5,dk=smoothstep(.30,.22,c1.b)*.6;
  vec3 alb=vC.rgb*(.90+.16*a.r+.07*(b.r-.5));alb=mix(alb,vec3(.33,.27,.20),dk*.30);alb=mix(alb,vec3(.86,.82,.75),sp*.35);alb*=mix(vec3(1.),vec3(.93,.885,.82),smoothstep(.52,.72,a.a));
  float rough=.26+.20*b.r;N=normalize(N+vec3(a.a-.5,0.,b.r-.5)*.02);float sh=N.y>.3?keyShadow():1.;vec3 E=irr(vA_,vB_,vO,sh);float nv=clamp(dot(N,V),.02,1.);vec3 R=reflect(-V,N);R.y=abs(R.y);float ao=vB_.z;
  vec3 pr=mirror(vW,R,rough*rough*1.15+.012)*ao*ao;vec2 ab=dfg(rough,nv);vec3 c=alb*E*RECIPROCAL_PI+pr*(.04*ab.x+ab.y);done(c);}`;
export const stone=k=>lite?.stone(k)??make(STONE(k),{},{name:'stone-'+k,defines:{LM:1}});

/* ---------- the cutting board ---------- */
const BOARD=`void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);vec3 vA_,vB_;${plate('board')}
  vec2 u=vec2((vO.x+2.6)/5.2,(4.-vO.z)/34.);u.y=u.y<0.?-u.y:u.y;vec3 col=texture2D(uBd,u).rgb;vec4 m=texture2D(uWt,u);float top=smoothstep(.75,.98,N.y),dist=length(cameraPosition-vW);
  vec4 d=texture2D(uDet,vec2(vO.x*2.6,vO.z*.10)),d2=texture2D(uDet,vO.xz*.42),d3=texture2D(uDet,vO.xz*vec2(.13,.07)+.37);float nr=smoothstep(22.,6.,dist);
  // water film: thin, soft-edged, no outline (a line on this board would read as a slash)
  float wet=smoothstep(.40,.62,m.r)*top;
  float ex=.0011;float l0=lum(col),lx=lum(texture2D(uBd,u+vec2(ex,0.)).rgb)-lum(texture2D(uBd,u-vec2(ex,0.)).rgb);
  vec3 alb=col*(1.+(d.g-.5)*.10*nr);float damp=m.g*top;alb*=mix(vec3(1.),vec3(.95,.92,.89),damp*.6);alb*=mix(vec3(1.),vec3(.97,.945,.92),wet);alb*=mix(.72,1.,smoothstep(0.,.10,2.6-abs(vO.x)))*mix(.8,1.,smoothstep(.0,.10,vO.z+30.));
  float rough=.43+.13*(d.g-.5)+.16*(m.b-.5)+.10*(d2.r-.5)-.10*smoothstep(.45,.75,d3.r);rough=mix(rough,.17,smoothstep(.12,.7,damp));
  vec3 Nd=normalize(N+vec3(-lx*1.7-(d.g-.5)*.05*nr,0.,(m.b-.5)*.03)*(1.-wet)*top);vec3 Nw=normalize(vec3((d2.a-.5)*.030,1.,(d2.r-.5)*.030));
  float sh=keyShadow();vec3 E=irr(vA_,vB_,vO,sh);float nv=clamp(dot(Nd,V),.02,1.);
  // the block on the board: soft contact shade and its reflection
  vec3 tl=vW-uTof.xyz;vec2 q=abs(tl.xz)-uTofS.xz;float td=length(max(q,0.))+min(max(q.x,q.y),0.);float con=uTof.w*exp(-max(td,0.)*3.6)*.55;E*=1.-con;
  vec3 R=reflect(-V,Nd);R.y=abs(R.y);float k=rough*rough;vec3 pr=mirror(vW,R,k*.95+.006);vec2 ab=dfg(rough,nv);
  float ts=0.;if(uTof.w>.5&&R.z<-.01){float s=(uTof.z+uTofS.z-vW.z)/R.z;if(s>0.){vec3 h=vW+R*s-uTof.xyz;float w=k*s*.9+.02;ts=win(h.x,-uTofS.x,uTofS.x,w)*(1.-smoothstep(uTofS.y-w,uTofS.y+w,h.y));}}
  vec3 tc=vec3(.62,.52,.40);pr=mix(pr,tc,ts);vec3 GL=vec3(1.,.91,.79)*(.25+.75*sh)*(1.-ts)*smoothstep(0.,.35,vA_.x);vec3 c=alb*E*RECIPROCAL_PI+pr*(.04*ab.x+ab.y)*mix(1.,.55,con);if(uQ>.5)c+=GL*glint(vW,R,1.5)*(.018+.030*damp)*top;
  if(wet>.001){vec3 Rw=reflect(-V,Nw);Rw.y=abs(Rw.y);float nw=clamp(dot(Nw,V),.02,1.),F=.02+.98*pow(1.-nw,5.);vec3 w=mirrorV(vW,Rw,.020,.030);float s=(uTof.z+uTofS.z-vW.z)/min(Rw.z,-.01);vec3 h=vW+Rw*s-uTof.xyz;float t2=uTof.w*step(0.,s)*win(h.x,-uTofS.x,uTofS.x,.03)*(1.-smoothstep(uTofS.y-.03,uTofS.y+.03,h.y));w=mix(w,tc,t2);c=mix(c,c*.965+w*F*.7+GL*glint(vW,Rw,.40)*(1.-t2)*(.150+F*.6),wet);}
  done(c);}`;
export const board=()=>lite?.board()??make(BOARD,{},{name:'board',defines:{LM:1}});
