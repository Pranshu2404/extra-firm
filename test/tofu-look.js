// How the tofu looks: silken bean curd. Light enters, wanders and comes out again somewhere else, so
//  - lit and unlit faces are close together in brightness, and red light travels furthest (coloured wrap)
//  - light that falls on the top bleeds down the sides; thin slices and edges glow
//  - the skin has pores, the print of the pressing cloth and patches of whey; cut faces are smoother and wetter
//  - water beads sit on it with their own sharp highlights
//  - it wobbles like jelly: the top arrives late, it bulges when squashed, and the normals follow, so highlights swim
//  - slashes light it up as they come (fx.js fills `glow`)
import * as THREE from 'three';
import {view} from './fx-heat.js';
import {skinData,N} from './tofu-skin.js';
import {LITE} from './lite.js';
import {liteTofu} from './lite-tofu.js';
export const jelly={uJ:{value:new THREE.Vector4()},uJT:{value:0},uJL:{value:new THREE.Vector4()}};
/** light of up to 4 slashes: a = (x at the board, lean, z, strength), c = colour */
export const glow={uSA:{value:[0,1,2,3].map(()=>new THREE.Vector4())},uSC:{value:[0,1,2,3].map(()=>new THREE.Color(0,0,0))}};
/** art direction, all live uniforms: lum = own light, keeps it the brightest solid thing in a dark room */
export const curd={uLum:{value:1},uWet:{value:1}};

/* ---------- textures: slopes instead of heights, one fetch each, and mip levels stay correct ---------- */
let tex=null;
/** the pictures from tofu-skin.js, as textures; without data they are worked out here and now */
export function skin(data){
  if(tex)return tex;const D=data||skinData(),mk=d=>{const t=new THREE.DataTexture(d,N,N,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t};
  return tex={skin:mk(D.skin),bead:mk(D.bead)}}

/* ---------- jelly ---------- */
const JEL=`uniform vec4 uJ,uJL;uniform float uJT;
vec3 jel(vec3 p,vec3 n){float h=max(p.y,0.),k=clamp(h*.6,0.,1.);
  vec4 j=mix(uJ,uJL,k*k*.85);                                         // the top has not heard the news yet
  p.xz+=vec2(j.x,j.y)*h*h*.30;                                          // sway
  p.x+=uJ.w*sin(h*4.4-uJT*25.)*h*.040;p.z+=uJ.w*cos(h*3.7-uJT*22.)*h*.026; // shiver running upwards
  float a=j.x*h*.16+uJ.w*.05*sin(uJT*19.)*h,c=cos(a),s=sin(a);p.xz=mat2(c,-s,s,c)*p.xz; // a little twist
  float z=clamp(j.z,-.45,.45);p.y*=1.+z;float b=1.-z*(.34+.42*sin(k*3.1416)+.22*exp(-h*3.)); // squash: bulges in the middle and at the foot
  p.x*=b;p.z*=b;
  return p+n*uJ.w*.0085*sin(dot(p,vec3(9.,7.,8.))+uJT*33.);}
`;
const JN=`{vec3 _n=normal,_a=normalize(abs(_n.y)<.9?cross(_n,vec3(0.,1.,0.)):cross(_n,vec3(1.,0.,0.))),_b=cross(_n,_a);const float _e=.03;
  vec3 _p=jel(position,_n),_x=jel(position+_a*_e,_n)-_p,_y=jel(position+_b*_e,_n)-_p;vec3 _c=cross(_x,_y);objectNormal=_c/max(length(_c),1e-9);}`;

/* ---------- shading ---------- */
const FS=`uniform sampler2D tSkin,tBead;uniform float uLum,uWet;uniform vec4 uSA[4];uniform vec3 uSC[4];
varying vec3 vTk,vTw,vTn;varying vec2 vTu;float tSh=1.;
vec3 tBump(vec3 P,vec3 n,vec2 g,float fd){vec2 a=dFdx(vTu),b=dFdy(vTu);vec2 d=vec2(dot(g,a),dot(g,b));vec3 sx=dFdx(P),sy=dFdy(P),r1=cross(sy,n),r2=cross(n,sx);float det=dot(sx,r1)*fd;vec3 v=abs(det)*n-sign(det)*(d.x*r1+d.y*r2);return v/max(length(v),1e-9);}
`;
const DIRECT=`
void RE_Direct_Tofu(const in IncidentLight L,const in vec3 gP,const in vec3 gN,const in vec3 gV,const in vec3 gC,const in PhysicalMaterial m,inout ReflectedLight R){
  float sh=tSh;tSh=1.;float nl=dot(gN,L.direction);vec3 c=L.color*sh;
  R.directSpecular+=saturate(nl)*c*BRDF_GGX(L.direction,gV,gN,m);
  #ifdef USE_CLEARCOAT
  clearcoatSpecularDirect+=saturate(dot(gC,L.direction))*c*BRDF_GGX_Clearcoat(L.direction,gV,gC,m);
  #endif
  vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz),w=vec3(.72,.60,.46),t=clamp((nl+w)/((1.+w)*(1.+w)),0.,1.);
  // its own shadow map says dark on faces turned away, but curd hands light on
  float s=mix(1.,sh,smoothstep(-.10,.34,nl)),thin=exp(-vTk.x*6.);
  vec3 bleed=exp(-vTk.y*vec3(.80,1.05,1.45))*saturate(dot(L.direction,up))*.30*(1.-.8*saturate(dot(gN,up)));
  vec3 thru=vec3(1.,.80,.52)*thin*(.10+.55*pow(saturate(dot(gV,-L.direction)*.6+.4),3.));
  R.directDiffuse+=L.color*(t*s+bleed*s+thru*mix(1.,sh,.5))*BRDF_Lambert(m.diffuseColor);
}
#undef RE_Direct
#define RE_Direct RE_Direct_Tofu
`;
const END=`{float nv=saturate(dot(normal,normalize(vViewPosition))),e=exp(-vTk.x*9.),pr=tS.a*(1.-tCut);vec3 nw=(vec4(normal,0.)*viewMatrix).xyz;
  // own light: brighter near the lit top, warm from the board below, a soft rim where the block is thin
  vec3 own=vec3(.150,.128,.098)*(.80+.45*exp(-vTk.y*1.3))+vec3(.085,.050,.024)*exp(-max(vTw.y,0.)*2.4)*saturate(.7-nw.y)+vec3(.13,.10,.066)*pow(1.-nv,2.5)+vec3(.075,.056,.034)*e;
  vec3 sl=vec3(0.);for(int i=0;i<4;i++){vec4 a=uSA[i];if(a.w>0.){vec3 D=vec3(sin(a.y),cos(a.y),0.),O=vec3(a.x,0.,a.z),q=vTw-O;vec3 v=O+D*clamp(dot(q,D),0.,7.)-vTw;float dd=length(v);
    float wr=saturate(dot(nw,v/max(dd,1e-3))*.55+.45);sl+=uSC[i]*a.w*(wr*wr+.35*exp(-dd*3.5))/(.10+dd*dd*1.1+dd*.5);}}
  reflectedLight.indirectDiffuse+=diffuseColor.rgb*(own*uLum+sl*.30);
  vec3 dT=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse;float lT=dot(dT,vec3(.2126,.7152,.0722));float ev=pow(max(lT,.02)*1.18,-.40);reflectedLight.directDiffuse*=ev;reflectedLight.indirectDiffuse*=ev;
  #ifdef USE_CLEARCOAT
  {vec3 nc=(vec4(clearcoatNormal,0.)*viewMatrix).xyz,vd=normalize(vTw-cameraPosition),rd=reflect(vd,nc);float ro=material.clearcoatRoughness,fz=.04+.96*pow(saturate(1.-dot(-vd,nc)),5.);
    vec3 A=vec3(0.,14.35,-28.),S=vec3(0.,0.,27.),rr=vTw-A;float b=dot(rd,S),cc=dot(S,S),d=dot(rd,rr),e2=dot(S,rr),s0=clamp((e2-b*d)/max(cc-b*b,1e-3),0.,1.),q=max(dot(A+S*s0-vTw,rd),0.),x=length(vTw+rd*q-A-S*s0),w0=.35+q*ro*.55;
    clearcoatSpecularIndirect+=vec3(4.6,4.2,3.5)*fz*exp(-x*x/(w0*w0))*(.42/w0)*step(.0,rd.y);}
  #endif
  float oc=1.-pr*.16;reflectedLight.indirectDiffuse*=oc;reflectedLight.directDiffuse*=mix(1.,oc,.7);
  clearcoatSpecularIndirect+=vec3(.02,.019,.017)*sl*tB.b;}`;
function patch(m,wob){
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,glow,curd);const T=skin();s.uniforms.tSkin={value:T.skin};s.uniforms.tBead={value:T.bead};
    let v='attribute vec4 tk;varying vec3 vTk,vTw,vTn;varying vec2 vTu;\n';
    if(wob){Object.assign(s.uniforms,jelly);v+=JEL;s.vertexShader=s.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n'+JN).replace('#include <begin_vertex>','vec3 transformed=jel(position,normal);')}
    s.vertexShader=v+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      vTk=tk.w>1.5?tk.xyz:vec3(.3,.6,0.);vTw=(modelMatrix*vec4(transformed,1.)).xyz;vTn=normal;vTu=uv;`);
    const sh=THREE.ShaderChunk.lights_fragment_begin.replaceAll('directLight.color *= ( directLight.visible && receiveShadow )','tSh = ( directLight.visible && receiveShadow )');
    s.fragmentShader=FS+s.fragmentShader
      .replace('#include <lights_physical_pars_fragment>','#include <lights_physical_pars_fragment>\n'+DIRECT)
      .replace('#include <map_fragment>',`#include <map_fragment>
        vec4 tS=texture2D(tSkin,vTu),tB=texture2D(tBead,vTu*1.31+.37);float dP=max(length(dFdx(vTw)),length(dFdy(vTw)))+1e-6,bend=max(length(dFdx(vTn)),length(dFdy(vTn)))/dP,fit=smoothstep(1.7,.9,max(length(dFdx(vTu)),length(dFdy(vTu)))/dP); // fit: 0 where the mapping is squeezed into a bevel
        float tCut=smoothstep(.015,.10,abs(vTn.x*vTn.y))*smoothstep(5.,1.5,bend);tS=mix(vec4(.498,.498,.5,0.),tS,fit);tB=mix(vec4(.498,.498,0.,0.),tB,fit*uWet);
        diffuseColor.rgb*=mix(vec3(.955,.935,.895),vec3(1.,1.,1.),smoothstep(.30,.68,tS.b))*(1.-.05*tS.a*(1.-tCut));diffuseColor.rgb*=mix(vec3(1.),vec3(1.022,1.018,1.01),tCut);`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor+(tS.b-.5)*.22,.34,tCut*.6);`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        {vec2 g=(tS.rg-.498)*2.*mix(1.,.30,tCut);float k=vTu.x*150.,f=fract(k);g.x+=tCut*.10*(fract(sin(floor(k)*12.9898)*43758.5453)-.5)*sin(f*3.1416); // the blade leaves faint lines
        normal=tBump(-vViewPosition,normal,g*uBmp,faceDirection);}`)
      .replace('#include <clearcoat_normal_fragment_maps>',`#include <clearcoat_normal_fragment_maps>
        clearcoatNormal=tBump(-vViewPosition,nonPerturbedNormal,(tS.rg-.498)*2.*uBmp*.45*(1.-tB.b)+(tB.rg-.498)*2.*uBead,faceDirection);normal=normalize(mix(normal,clearcoatNormal,tB.b*.55));`)
      .replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
        {float wet=saturate(smoothstep(.62,.40,tS.b)*.65+tCut*.55);material.clearcoat=saturate(mix(clearcoat*(.55+.6*wet),1.,tB.b))*(1.-.6*tS.a*(1.-tB.b));material.clearcoatRoughness=mix(clearcoatRoughness-.10*wet,.055,tB.b);material.clearcoatF90=mix(.9,.34,tB.b);} // the rim of a bead mirrors the curd next to it, not the dark room`)
      .replace('#include <lights_fragment_begin>',sh)
      .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n'+END).replace('#include <dithering_fragment>','#include <dithering_fragment>\ngl_FragColor.a=1.5;'); // see lightMat: keeps the block sharp and half free of contact shade
    s.fragmentShader=`#define uBmp ${(m.bumpScale*.62).toFixed(4)}\n#define uBead 2.5\n`+s.fragmentShader;if(LITE.on)LITE.fit(s,m)};
  m.customProgramCacheKey=()=>'tofu2'+(wob?1:0)+m.bumpScale;m.userData.tofu=wob?2:1;
  return m}
/** `bump` is kept for the old signature; the material brings its own textures */
export function tofuMaterial(bump,wob=false){if(LITE.on){const T=skin(),m=liteTofu({jel:wob?JEL:'',wob,un:{...glow,...curd,...jelly,tSkin:{value:T.skin},tBead:{value:T.bead}}});m.userData.tofu=wob?2:1;return m}return patch(new THREE.MeshPhysicalMaterial({color:0xf6f0e2,roughness:.50,clearcoat:.46,clearcoatRoughness:.30,specularIntensity:.8,bumpScale:1}),wob)}
/** depth for the shadow map: same wobble */
export const tofuDepth=()=>{const m=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});m.onBeforeCompile=s=>{Object.assign(s.uniforms,jelly);s.vertexShader=JEL+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=jel(position,normal);')};m.customProgramCacheKey=()=>'tofu2d';return m};
/** loose curds: the same stuff on instanced lumps. Every instance has its own seed and so its own shape: rounded lobes with creases. */
const LUMP=`attribute float iS;varying vec3 vTk,vTw,vTn;varying vec2 vTu;varying float vCr;
vec4 lobe(vec3 p,vec3 k,float s){float x=dot(p,k)+s,q=sin(x);return vec4(k*cos(x)*(q<0.?-1.:1.),abs(q)-.55);}
vec3 lumpN;vec3 lump(vec3 p,float s){vec4 f=lobe(p,vec3(1.7,1.1,-1.3),s)*.30+lobe(p,vec3(-1.9,2.2,1.5),s*1.7)*.22+lobe(p,vec3(3.1,-2.9,3.3),s*2.3)*.15+lobe(p,vec3(-6.1,4.7,5.3),s*3.1)*.07;
  vCr=f.w;lumpN=normalize(p*(1.+f.w)-(f.xyz-p*dot(p,f.xyz)));return p*(1.+f.w);}
`;
export function curdMaterial(){if(LITE.on)return liteTofu({jel:LUMP.replace('varying vec3 vTk,vTw,vTn;varying vec2 vTu;varying float vCr;','float vCr;'),curd:true,un:{...glow,...curd,tSkin:{value:null},tBead:{value:null}}});const m=new THREE.MeshPhysicalMaterial({color:0xf6f0e2,roughness:.48,clearcoat:.5,clearcoatRoughness:.24,specularIntensity:.8});
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,curd,glow);s.uniforms.tSkin={value:null};s.uniforms.tBead={value:null};
    s.vertexShader=LUMP+s.vertexShader.replace('#include <beginnormal_vertex>','vec3 lumpP=lump(normalize(position),iS);vec3 objectNormal=lumpN;').replace('#include <begin_vertex>','vec3 transformed=lumpP;')
      .replace('#include <project_vertex>',`#include <project_vertex>
      vTk=vec3(.10,.25,0.);vTw=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;vTn=vec3(0.);vTu=vec2(0.);`);
    const sh=THREE.ShaderChunk.lights_fragment_begin.replaceAll('directLight.color *= ( directLight.visible && receiveShadow )','tSh = ( directLight.visible && receiveShadow )');
    s.fragmentShader='varying float vCr;\n'+FS+s.fragmentShader.replace('#include <lights_physical_pars_fragment>','#include <lights_physical_pars_fragment>\n'+DIRECT).replace('#include <map_fragment>',`#include <map_fragment>
        vec4 tS=vec4(.5,.5,.5,0.),tB=vec4(0.);float tCut=1.,cr=smoothstep(-.34,.10,vCr);diffuseColor.rgb*=mix(vec3(.80,.72,.60),vec3(1.),cr);`)
      .replace('#include <lights_fragment_begin>',sh).replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n'+END+'reflectedLight.indirectDiffuse*=.62+.38*cr;');if(LITE.on)LITE.fit(s,m)};
  m.customProgramCacheKey=()=>'curd2';return m}

/* ---------- per-geometry data: how far each point is from the next face, and from the top ---------- */
const S=[];
export function prep(g){if(g.attributes.tk)return g;const p=g.attributes.position,n=g.attributes.normal,c=p.count,a=new Float32Array(c*4);let z0=null,hz=0;S.length=0;
  for(let i=0;i<c;i++){hz=Math.max(hz,Math.abs(p.getZ(i)));if(Math.abs(n.getZ(i))<.01){const z=p.getZ(i);if(z0===null)z0=z;if(Math.abs(z-z0)<1e-5)S.push(p.getX(i),p.getY(i),n.getX(i),n.getY(i))}}
  for(let i=0;i<c;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i),cap=Math.abs(nz)>.7;let d=cap?hz*2:hz-Math.abs(z),u=9;
    for(let k=0;k<S.length;k+=4){const q=Math.max(0,(S[k]-x)*S[k+2]+(S[k+1]-y)*S[k+3]);if(cap||S[k+2]*nx+S[k+3]*ny<.7)d=Math.min(d,q);if(S[k+3]>.15)u=Math.min(u,q/S[k+3])}
    a[i*4]=d;a[i*4+1]=u>8?0:u;a[i*4+3]=2}
  g.setAttribute('tk',new THREE.BufferAttribute(a,4));return g}
/** once per step, before drawing: new pieces get their data, the effects learn where the block is, the wobble gets its delay */
let lastT=0;
export function tick(scene,t){let vis=false;for(const c of scene.children){const k=c.material?.userData?.tofu;if(!k)continue;if(!c.geometry.attributes.tk)prep(c.geometry);if(k===2){view.tofu.value.copy(c.position);vis=c.visible}}
  const dt=Math.min(.05,Math.max(0,t-lastT));lastT=t;const j=jelly.uJ.value,l=jelly.uJL.value;l.lerp(j,1-Math.exp(-17*dt));return vis}
