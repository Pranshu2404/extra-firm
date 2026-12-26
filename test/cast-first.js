// Taro, the first chef: the very body, clothes and knife this game started with. The rest of the cast is built by cast-rig.js, which grew out of this file
// and offers the same handles, so everything else treats him like anybody else.
// The jacket carries simulated drapes for several arm poses; the vertex shader blends them by upper-arm direction.
import * as THREE from 'three';
import {LITE,SOFT_GL} from './lite.js';
const V3=(x,y,z)=>new THREE.Vector3(x,y,z), Q=()=>new THREE.Quaternion(), {PI,sin,cos,abs,min,max,sqrt,exp,floor,hypot,random}=Math;
const TY={u2:Uint16Array,i2:Int16Array,i1:Int8Array,u1:Uint8Array,f4:Float32Array}, CC=THREE.ShaderChunk;
const smooth=(a,b,x)=>{x=min(1,max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
const clamp=(v,a,b)=>min(b,max(a,v));

/* ---------- decoding ---------- */
function decode(s){ // base64 to bytes without a callback per byte
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(s).buffer;
  const T=new Uint8Array(128),A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';for(let i=0;i<64;i++)T[A.charCodeAt(i)]=i;
  const n=s.length,pad=s.endsWith('==')?2:s.endsWith('=')?1:0,o=new Uint8Array(n/4*3-pad);
  for(let i=0,j=0;i<n;i+=4){const v=T[s.charCodeAt(i)]<<18|T[s.charCodeAt(i+1)]<<12|T[s.charCodeAt(i+2)]<<6|T[s.charCodeAt(i+3)];o[j++]=v>>16;o[j++]=v>>8;o[j++]=v}
  return o.buffer;
}
/** the phone's edition of the numbers (made by lite-cast.mjs): differences to the value before, column by column, low bytes and high bytes apart */
function unpack(bin,[o,n,t,c]){const T=TY[t],a=new T(n),b=new Uint8Array(bin),m=n/c;let p=o;for(let k=0;k<c;k++){let v=0;if(T.BYTES_PER_ELEMENT==1)for(let i=k;i<n;i+=c){const z=b[p++];v+=z>>1^-(z&1);a[i]=v}else{const h=p+m;for(let i=k;i<n;i+=c,p++){const z=b[p]|b[p+m]<<8;v+=z>>1^-(z&1);a[i]=v}p=h+m}}return a}
function tex(src,srgb){const t=new THREE.TextureLoader().load(src);if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=LITE.on?2:8;return t}

/* ---------- small procedural textures ---------- */
function rnd(seed){return()=>{seed=(seed*16807)%2147483647;return seed/2147483647}}
function normalTex(n,height){ // tiling height function -> normal map with mipmaps, so detail fades with distance on its own
  const h=new Float32Array(n*n),d=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++)h[y*n+x]=height(x/n,y/n);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const a=h[y*n+(x+1)%n]-h[y*n+(x+n-1)%n],b=h[((y+1)%n)*n+x]-h[((y+n-1)%n)*n+x],l=1/sqrt(a*a+b*b+1),i=(y*n+x)*4;d[i]=(-a*l*.5+.5)*255;d[i+1]=(-b*l*.5+.5)*255;d[i+2]=(l*.5+.5)*255;d[i+3]=clamp(h[y*n+x]*.5+.5,0,1)*255}
  const t=new THREE.DataTexture(d,n,n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t;
}
function tileNoise(seed){const R=rnd(seed),P=Float32Array.from({length:4096},R),g=(x,y,w)=>P[(((y%w)+w)%w*61+((x%w)+w)%w*17)&4095];
  return(u,v,w)=>{u*=w;v*=w;const X=floor(u),Y=floor(v),a=u-X,b=v-Y,s=a*a*(3-2*a),t=b*b*(3-2*b);return(g(X,Y,w)*(1-s)+g(X+1,Y,w)*s)*(1-t)+(g(X,Y+1,w)*(1-s)+g(X+1,Y+1,w)*s)*t}}
const weaveN=()=>normalTex(128,(u,v)=>{const N=16,x=u*N,y=v*N,X=floor(x),Y=floor(y),o=(X+Y)%2,a=sin((x-X)*PI),b=sin((y-Y)*PI);return(o?a*(.55+.45*b):b*(.55+.45*a))*.62+((X*7+Y*13)%5)*.012});
function creaseN(){const n=tileNoise(11),r=(u,v,w)=>{const q=n(u,v,w);return 1-abs(2*q-1)};return normalTex(256,(u,v)=>{const wu=u+.05*n(u,v,3),wv=v+.05*n(v,u,3);return(r(wu,wv,4)**2*2.2+r(wv+.3,wu+.1,7)**2.*1.2+n(u,v,12)*.7+n(v+.4,u,26)*.28)*1.15})}

/* ---------- shader pieces ---------- */
const TBN=`mat3 frameOf(vec3 p,vec3 n,vec2 q){vec3 q0=dFdx(p),q1=dFdy(p);vec2 s0=dFdx(q),s1=dFdy(q);vec3 a=cross(q1,n),b=cross(n,q0),t=a*s0.x+b*s1.x,c=a*s0.y+b*s1.y;float d=max(dot(t,t),dot(c,c));float s=d>1e-20?inversesqrt(d):0.;return mat3(t*s,c*s,n);}`;
const SOFT=LITE.on?SOFT_GL:`
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS>0
uniform mat4 directionalShadowMatrix[NUM_DIR_LIGHT_SHADOWS];
float softSh(sampler2D m,mat4 M,vec4 c,float bias,float I){ // 14 taps on a disc of fixed size in the world. Taps slide along the surface plane (no acne);
  // where the surface turns away from the light the test point lifts off it, so wrapped light fades out instead of being cut
  vec3 p=c.xyz/c.w;if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.)return 1.;
  vec3 n=inverseTransformDirection(gN,viewMatrix),r0=vec3(M[0][0],M[1][0],M[2][0]),r1=vec3(M[0][1],M[1][1],M[2][1]),r2=vec3(M[0][2],M[1][2],M[2][2]);vec3 q=vec3(dot(r0,n),dot(r1,n),dot(r2,n));
  float s0=dot(r0,r0),s1=dot(r1,r1),s2=dot(r2,r2),d2=sqrt(s2),nl=-q.z/d2,k=smoothstep(.34,-.02,nl),nz=min(q.z/s2,-.15/d2);p+=q*(.012+.24*k);
  vec2 sl=-vec2(q.x/s0,q.y/s1)/nz*(1.-k),sc=vec2(sqrt(s0),sqrt(s1))*SHR;float lim=d2*.45,e=d2*.018,a=6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),s=0.;
  for(int i=0;i<14;i++){float r=sqrt((float(i)+.5)/14.),t=a+float(i)*2.39996;vec2 o=vec2(cos(t),sin(t))*r*sc;s+=texture2DCompare(m,p.xy+o,p.z+clamp(dot(sl,o),-lim,lim)-e);}
  return mix(1.,s/14.,I);}
#endif
`;
const shadowed=f=>CC.lights_fragment_begin.replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap[^;]*;/,'directLight.color *= shTint( ( directLight.visible && receiveShadow ) ? softSh( directionalShadowMap[ i ], directionalShadowMatrix[ i ], vDirectionalShadowCoord[ i ], directionalLightShadow.shadowBias, directionalLightShadow.shadowIntensity ) : 1.0 );').replace('IncidentLight directLight;','IncidentLight directLight;\n'+(f||''));
function patch(m,key,{vp='',vn='',vb='',vs='',fp='',fc='',fn='',fl='',irr='',direct='',tint='vec3(s)',fo='',un={},shr='.10'}){
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,un);let v=s.vertexShader,f=s.fragmentShader;
    v=v.replace('#include <common>','#include <common>\n'+vp).replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n'+vn).replace('#include <begin_vertex>','#include <begin_vertex>\n'+vb).replace('#include <skinning_vertex>','#include <skinning_vertex>\n'+vs);
    f=f.replace('#include <common>','#include <common>\n'+TBN+'\nvec3 gN,gF;float gA=1.;vec3 shTint(float s){return '+tint+';}\n'+fp).replace('#include <color_fragment>','#include <color_fragment>\n'+fc).replace('#include <normal_fragment_maps>','gN=normal;\n'+fn+'\n#include <normal_fragment_maps>')
      .replace('#include <lights_physical_pars_fragment>',CC.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;','vec3 irradiance = dotNL * directLight.color;'+irr).replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',direct||'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );'))
      .replace('#include <shadowmap_pars_fragment>','#include <shadowmap_pars_fragment>\n#define SHR '+shr+'\n'+SOFT).replace('#include <lights_fragment_begin>',shadowed(fl)).replace('#include <aomap_fragment>',fo);
    s.vertexShader=v;s.fragmentShader=f;if(LITE.on)LITE.fit(s,m)};
  m.customProgramCacheKey=()=>'chef-'+key;return m}

/* ---------- eyes ---------- */
function eyeMaterial(){
  const m=new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:.34,clearcoat:1,clearcoatRoughness:.04,emissive:0xff8a30,emissiveIntensity:0,envMapIntensity:.9});
  const un={uGz:{value:new THREE.Matrix3()},uLid:{value:new THREE.Vector2(.02,-.05)},uIr:{value:.082},uPu:{value:.030}};m.userData.un=un;
  return patch(m,'eye',{un,vp:'varying vec3 vP,vH,vW;uniform mat3 uGz;',vb:'vP=position;vH=uGz*position;vW=transpose(mat3(modelViewMatrix))*(-(modelViewMatrix*vec4(position,1.)).xyz);',
    fp:`varying vec3 vP,vH,vW;uniform vec2 uLid;uniform float uIr,uPu;float eh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}float en(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(eh(i),eh(i+vec2(1,0)),f.x),mix(eh(i+vec2(0,1)),eh(i+vec2(1,1)),f.x),f.y);}float gI;`,
    fc:`vec3 vd=normalize(vW);vec2 q=vP.xy;float r0=length(q);float fz=step(0.,vP.z);
      // the iris lies behind the cornea: look through it
      float dp=.030*smoothstep(uIr*1.15,0.,r0);q-=vd.xy/max(vd.z,.35)*dp;float r=length(q),a=atan(q.y,q.x);gI=fz*(1.-smoothstep(uIr*.96,uIr*1.05,r));
      float fib=en(vec2(a*14.,r*22.))*.6+en(vec2(a*34.+3.,r*60.))*.4,k=r/uIr;vec3 ir=mix(vec3(.62,.30,.07),vec3(.30,.115,.028),smoothstep(.35,.95,k));ir=mix(ir,vec3(.92,.55,.16),smoothstep(.62,.36,k)*.65);ir*=.55+.9*fib;ir*=1.-.85*smoothstep(.80,1.0,k);
      ir*=.75+.75*smoothstep(uIr*.5,-uIr,q.y); // light gathers in the lower half
      float pu=1.-smoothstep(uPu*.9,uPu*1.12,r);ir=mix(ir,vec3(.004,.003,.003),pu);
      float ve=en(vec2(atan(vP.y,vP.x)*9.,r0*26.));vec3 sc=mix(vec3(.80,.74,.68),vec3(.72,.50,.43),smoothstep(.09,.17,r0)*.55+.10*smoothstep(.66,.8,ve));
      diffuseColor.rgb=mix(sc,ir,gI);
      float ld=uLid.x-1.1*vH.x*vH.x-vH.y,lo=vH.y-uLid.y+.7*vH.x*vH.x;gA=mix(.12,1.,smoothstep(-.012,.062,ld))*mix(.55,1.,smoothstep(-.004,.03,lo))*mix(1.,.55,smoothstep(.09,.17,abs(vH.x)));`,
    fn:'{float w=1.-smoothstep(0.,.016,abs(vH.y-uLid.y+.7*vH.x*vH.x-.006));normal=normalize(normal+w*.55*normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz));}', // tear line along the lower lid
    fl:'material.roughness=mix(.42,.6,gI);',
    fo:'float eA=gA*gA;reflectedLight.directDiffuse*=gA;reflectedLight.indirectDiffuse*=gA;reflectedLight.directSpecular*=eA;reflectedLight.indirectSpecular*=eA;clearcoatSpecularDirect*=gA;clearcoatSpecularIndirect*=eA;totalEmissiveRadiance*=gI*(1.-smoothstep(uPu,uPu*.8,length(vP.xy)))*gA;'});
}

/* ---------- knives ---------- */
let steelEnv=null;
/** the soft boxes that light the blades: e how high the direction points, a which way round */
const beams=(e,a)=>{const w=(c,s)=>{let q=abs(a-c);q=min(q,2*PI-q);return exp(-((q/s)**2))},b1=w(1.1,.50)*smooth(-.45,0,e)*smooth(1.2,.6,e),b2=w(3.4,.42)*smooth(-.6,-.1,e)*smooth(1.0,.5,e),b3=w(5.0,.60)*smooth(-.3,.2,e)*smooth(1.25,.7,e);
  return[.46+.40*smooth(-1.25,.30,e)-.20*smooth(.55,1.45,e)+.10*cos(a*2+.6)*cos(e)+b1*.95+b2*.55+b3*.75,b1]};
function studio(){ // the blades carry their own soft-box lighting, so they read as polished steel in any room
  if(steelEnv)return steelEnv;if(LITE.on)return steelEnv=LITE.cubeOf((x,y,z)=>beams(Math.asin(y),Math.atan2(z,x)+PI)[0]);const W=128,H=64,d=new Uint16Array(W*H*4),f=THREE.DataUtils.toHalfFloat;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const[k,b1]=beams((y+.5)/H*PI-PI/2,(x+.5)/W*2*PI),i=(y*W+x)*4;d[i]=f(k*(1.0+.03*b1));d[i+1]=f(k*.995);d[i+2]=f(k*(1.025-.03*b1));d[i+3]=f(1)}
  const t=new THREE.DataTexture(d,W,H,THREE.RGBAFormat,THREE.HalfFloatType);t.mapping=THREE.EquirectangularReflectionMapping;t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return steelEnv=t}
/** a material that sees those soft boxes instead of the room */
const lit=(m,k)=>{if(LITE.on)return LITE.own(m,studio(),k);m.envMap=studio();m.envMapIntensity=k;return m};
function bladeGeo(){ // spine, flat, ridge line, bevel, micro bevel: separate facets so each catches its own light
  const n=46,L0=.42,L1=3.74,P=[],N=[],U=[],I=[],e1=V3(),e2=V3(),nn=V3();
  const prof=x=>{const t=clamp((x-L0)/(L1-L0),0,1),tip=smooth(.80,1,t)**1.35;return{sp:.25-.035*t-.16*smooth(.90,1,t),ed:-.52+.03*t+(.60*tip),th:.040*(1-.45*t)}};
  const rows=[];for(let i=0;i<=n;i++){const x=L0+(L1-L0)*(1-(1-i/n)**1.18),p=prof(x),h=p.sp-p.ed,rg=p.ed+h*.44,mb=p.ed+h*.055;rows.push([[p.sp,p.th*.55],[p.sp-.03*h,p.th],[rg,p.th*.86],[mb,p.th*.13],[p.ed,0]].map(([y,z])=>[x,y,z]))}
  const quad=(a,b,c,d,ua,ub,uc,ud)=>{e1.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);e2.set(d[0]-a[0],d[1]-a[1],d[2]-a[2]);nn.crossVectors(e1,e2);if(nn.lengthSq()<1e-14)e1.set(c[0]-a[0],c[1]-a[1],c[2]-a[2]),nn.crossVectors(e1,e2);nn.normalize();const k=P.length/3;for(const[q,u]of[[a,ua],[b,ub],[c,uc],[d,ud]]){P.push(...q);const z=abs(nn.z),cx=(q[0]-2.0)*.075*z,cy=(q[1]+.1)*.30*z*(u[1]>.43?1:.45);e2.set(nn.x+cx,nn.y+cy,nn.z).normalize();N.push(e2.x,e2.y,e2.z);U.push(...u)}I.push(k,k+1,k+2,k,k+2,k+3)};
  for(const s of[1,-1])for(let i=0;i<n;i++)for(let j=0;j<4;j++){const f=(r,c)=>{const v=rows[r][c];return[v[0],v[1],v[2]*s]},uv=(r,c)=>[(rows[r][c][0]-L0)/(L1-L0),[1,.97,.44,.055,0][c]];const A=f(i,j),Bq=f(i+1,j),C=f(i+1,j+1),D=f(i,j+1),a=uv(i,j),b=uv(i+1,j),c=uv(i+1,j+1),d=uv(i,j+1);s>0?quad(A,D,C,Bq,a,d,c,b):quad(A,Bq,C,D,a,b,c,d)}
  for(let i=0;i<n;i++){const a=rows[i][0],b=rows[i+1][0];quad([a[0],a[1],a[2]],[b[0],b[1],b[2]],[b[0],b[1],-b[2]],[a[0],a[1],-a[2]],[0,1],[1,1],[1,1],[0,1])}
  {const r=rows[0];for(let j=0;j<4;j++)quad([r[j][0],r[j][1],r[j][2]],[r[j][0],r[j][1],-r[j][2]],[r[j+1][0],r[j+1][1],-r[j+1][2]],[r[j+1][0],r[j+1][1],r[j+1][2]],[0,.9],[0,.9],[0,.9],[0,.9])}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);return g}
let KN=null;
function knifeParts(){
  if(KN)return KN;const nz=tileNoise(5),W=1024,H=128,c=document.createElement('canvas'),c2=document.createElement('canvas');c.width=c2.width=W;c.height=c2.height=H;const g=c.getContext('2d'),g2=c2.getContext('2d'),A=g.createImageData(W,H),B=g2.createImageData(W,H);
  for(let y=0;y<H;y++){const v=1-(y+.5)/H;for(let x=0;x<W;x++){const u=x/W,i=(y*W+x)*4; // u along the blade, v 0 edge .. 1 spine, ridge at .44
      const wv=.245+.020*sin(u*19+.8*sin(u*8))+.007*sin(u*43+1.3),dh=v-wv,gr=nz(u*.5,v*.02,256)-.5,mist=exp(-((dh/.050)**2)); // temper line, faint ground texture
      let k,r;if(v>.44){k=.84+.030*gr;r=.36+.05*gr}else{k=dh>0?.87:.955;r=dh>0?.30:.22;const j=smooth(-.012,.012,dh);k=.955*(1-j)+.875*j+mist*.055;r=.22*(1-j)+.30*j+mist*.10}
      if(v<.055){k=1;r=.16}const q=clamp(k,0,1)*255;A.data[i]=q*.985;A.data[i+1]=q*.99;A.data[i+2]=q;A.data[i+3]=255;B.data[i]=0;B.data[i+1]=clamp(r,.05,1)*255;B.data[i+2]=255;B.data[i+3]=255}}
  g.putImageData(A,0,0);g2.putImageData(B,0,0);const m=new THREE.CanvasTexture(c),r=new THREE.CanvasTexture(c2);m.colorSpace=THREE.SRGBColorSpace;m.anisotropy=r.anisotropy=8;
  const steel=lit(new THREE.MeshStandardMaterial({map:m,roughnessMap:r,metalness:1,roughness:1}),.92);
  // magnolia handle, eight sided, slightly swollen, with a black horn collar
  const oct=(pr,sx=1)=>{const P=[],N=[],U=[],I=[];const S=8;pr.forEach(([x,r],i)=>{for(let k=0;k<S;k++)for(const e of[-1,1]){const a=(k+.5+e*.42)*PI/4,m_=(k+.5)*PI/4,ro=r/cos(.42*PI/4)*cos(0);P.push(x,cos(a)*ro,sin(a)*ro*.84);const sm=e*.18;N.push(0,cos(m_+sm),sin(m_+sm));U.push(x*1.2,(k+.5+e*.4)/8)}});
    const w=S*2;for(let i=0;i<pr.length-1;i++)for(let k=0;k<w;k++){const a=i*w+k,b=i*w+(k+1)%w;I.push(a,b,a+w,b,b+w,a+w)}const c0=P.length/3;P.push(pr[0][0],0,0);N.push(-1,0,0);U.push(0,0);for(let k=0;k<w;k++){const j=k*3;P.push(P[j],P[j+1],P[j+2]);N.push(-1,0,0);U.push(P[j+1],P[j+2])}for(let k=0;k<w;k++)I.push(c0,c0+1+(k+1)%w,c0+1+k);
    const q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.Float32BufferAttribute(P,3));q.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));q.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));q.setIndex(I);return q};
  const wc=document.createElement('canvas');wc.width=512;wc.height=128;const wg=wc.getContext('2d'),wd=wg.createImageData(512,128);for(let y=0;y<128;y++)for(let x=0;x<512;x++){const u=x/512,v=y/128,f=nz(u*.12,v,64)*.55+nz(u*.3,v+.2,128)*.45,rg=.5+.5*sin(v*26+nz(u*.2,v,8)*7),q=.80+.26*(f-.5)-.12*rg*rg,i=(y*512+x)*4;wd.data[i]=min(255,q*226);wd.data[i+1]=q*166;wd.data[i+2]=q*108;wd.data[i+3]=255}wg.putImageData(wd,0,0);const wt=new THREE.CanvasTexture(wc);wt.colorSpace=THREE.SRGBColorSpace;wt.wrapS=wt.wrapT=THREE.RepeatWrapping;wt.anisotropy=4;
  const wood=new THREE.MeshStandardMaterial({map:wt,roughness:.50}),horn=lit(new THREE.MeshStandardMaterial({color:0x100d0c,roughness:.22}),.55);
  return KN={blade:bladeGeo(),steel,wood,horn,hg:oct([[-1.06,.118],[-1.045,.134],[-.9,.140],[-.45,.134],[-.05,.136],[.16,.140]]),fg:oct([[.155,.139],[.165,.147],[.395,.143],[.405,.132],[.42,.05]])}}
function buildKnife(){const K=knifeParts(),k=new THREE.Group(),b=new THREE.Mesh(K.blade,K.steel),h=new THREE.Mesh(K.hg,K.wood),f=new THREE.Mesh(K.fg,K.horn);k.add(b,h,f);k.traverse(o=>{o.castShadow=true});b.receiveShadow=false;h.receiveShadow=f.receiveShadow=true;k.userData.tip=V3(3.7,0,0);k.userData.type='gyuto';return k}

/* ---------- IK helpers without allocation ---------- */
const m4=new THREE.Matrix4(),ax=V3(),ay=V3(),az=V3(),q_=Q(),qI=Q();
function frame(a,b,o){ax.copy(a).normalize();az.crossVectors(ax,b).normalize();ay.crossVectors(az,ax);return o.setFromRotationMatrix(m4.makeBasis(ax,ay,az))}
const twist=(q,a,o)=>{const p=q.x*a.x+q.y*a.y+q.z*a.z;o.set(a.x*p,a.y*p,a.z*p,q.w);const l=o.length();if(l<1e-6)return o.identity();o.normalize();if(o.w<0)o.set(-o.x,-o.y,-o.z,-o.w);return o};

export function buildFirst(id){
  const H=window.CASTDATA[id],bin=decode(H.data);H.data=null;const get=r=>r[3]?unpack(bin,r):new TY[r[2]](bin,r[0],r[1]);
  const bones=H.bones.map(b=>{const o=new THREE.Bone();o.name=b.n;return o});
  H.bones.forEach((b,i)=>{const p=V3(...b.x);if(b.p>=0){p.sub(V3(...H.bones[b.p].x));bones[b.p].add(bones[i])}bones[i].position.copy(p)});
  const group=new THREE.Group();group.add(bones[0]);group.updateMatrixWorld(true);
  const skel=new THREE.Skeleton(bones),by={};H.bones.forEach((b,i)=>by[b.n]={b:bones[i],x:V3(...b.x),t:V3(...b.t)});
  const head=by.head, U={kR:{value:new Float32Array(H.keys.length)},kL:{value:new Float32Array(H.keys.length)},swR:{value:V3(0,0,0)},swL:{value:V3(0,0,0)},swB:{value:V3(0,0,0)},wv:{value:new THREE.Vector4()},hF:{value:V3(0,0,1)},mo:{value:0},aS:{value:[V3(0,0,0),V3(0,0,0)]},aE:{value:[V3(0,0,0),V3(0,0,0)]},aW:{value:[V3(0,0,0),V3(0,0,0)]},rU:{value:V3(...H.limb.u)},rF:{value:V3(...H.limb.f)}};

  /* materials */
  const sk=window.CASTSKIN[id],wv=weaveN(),cr=creaseN(),map=tex(sk.map,true),hgt=tex(sk.height),msk=tex(sk.mask);
  const aoV='attribute float ao;varying float vA;',S=sk.size||2048;
  const skinDirect=`{vec3 L=directLight.direction;float a=dot(gN,L),b=dot(geometryNormal,L);vec3 n=mix(vec3(b),vec3(a),vec3(.80,.50,.35)),w=vec3(.34,.15,.085);
      vec3 d=clamp((n+w)/((1.+w)*(1.+w)),0.,1.);d*=mix(1.,smoothstep(-.05,.80,gA+.40*max(b,0.)),.55);reflectedLight.directDiffuse+=d*directLight.color*BRDF_Lambert(material.diffuseColor);}`;
  const tN={value:null},skinMat=(key,mouth)=>patch(new THREE.MeshStandardMaterial({map,roughness:.52}),key,{un:LITE.on?{tN,hF:U.hF}:{tH:{value:hgt},tM:{value:msk},hF:U.hF},vp:aoV+(mouth?'attribute float part;varying float vI;':''),vb:'vA=ao;'+(mouth?'vI=part;':''),
    fp:'varying float vA;'+(LITE.on?'uniform sampler2D tN;vec4 gT;':'uniform sampler2D tH,tM;')+'uniform vec3 hF;'+(mouth?'varying float vI;':'')+'vec3 gM;',
    fc:`${LITE.on?'gT=texture2D(tN,vMapUv);gM=gT.baa;':'gM=texture2D(tM,vMapUv).rgb;'}gA=vA*mix(1.,gM.r,.85);${mouth?'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.045,.04),vI);':''}`,
    fn:LITE.on?'normal=normalize(frameOf(-vViewPosition,normal,vMapUv)*vec3((gT.rg-.5)*2.,1.));':`{float e=1./${S.toFixed(1)},h0=texture2D(tH,vMapUv).r,hx=texture2D(tH,vMapUv+vec2(e,0.)).r,hy=texture2D(tH,vMapUv+vec2(0.,e)).r;vec3 mn=normalize(vec3((h0-hx)*3.4,(h0-hy)*3.4,1.));normal=normalize(frameOf(-vViewPosition,normal,vMapUv)*mn);}`,
    direct:skinDirect,shr:'.075',tint:'vec3(pow(s,.74),pow(s,.95),s)',
    fl:`roughnessFactor=clamp(gM.g,.2,1.);material.roughness=max(roughnessFactor,.0525);material.specularColor=vec3(.030)*mix(.35,1.,gA);`,
    fo:`{vec3 al=material.diffuseColor;vec3 mb=max(vec3(gA),((gA*(2.0404*al-.3324)-(4.7951*al-.6417))*gA+(2.7552*al+.6903))*gA);reflectedLight.indirectDiffuse*=mb;reflectedLight.indirectSpecular*=gA*gA*.8;
      float fr=pow(clamp(1.-dot(gN,geometryViewDir),0.,1.),3.);reflectedLight.indirectDiffuse+=al*vec3(.030,.013,.009)*gA*(.55+fr*1.1);${mouth?'if(vI>.01){float k=mix(1.,vA*vA*2.,vI);reflectedLight.directDiffuse*=k;reflectedLight.indirectDiffuse*=k;reflectedLight.directSpecular*=k*.2;reflectedLight.indirectSpecular*=k*.1;}':''}}`});
  const KN_=H.keys.length,keyV=`attribute float ao,part,loose;varying float vA,vPt;varying vec2 vC;uniform sampler2D kT;uniform float kR[${KN_}],kL[${KN_}];uniform vec3 swR,swL,swB;uniform vec4 wv;uniform vec3 aS[2],aE[2],aW[2],rU,rF;float pk=0.;vec3 pn=vec3(0.);
    // keep p outside a limb: r = radius at three places tt along a-b, m = gap, t0 = where it starts to matter
    vec3 clr(vec3 p,vec3 a,vec3 b,vec3 r,vec3 tt,float m,float t0){vec3 d=b-a;float t=dot(p-a,d)/max(dot(d,d),1e-4);if(t<t0||t>1.12)return p;float c=clamp(t,0.,1.);vec3 q=p-(a+d*c);float l=length(q),R=(c<tt.y?mix(r.x,r.y,clamp((c-tt.x)/(tt.y-tt.x),0.,1.)):mix(r.y,r.z,clamp((c-tt.y)/(tt.z-tt.y),0.,1.)))+m;R*=smoothstep(t0,t0+.16,t);if(l>=R)return p;float e=R-l;if(e/.22>pk){pk=e/.22;pn=q/max(l,.03);}return p+q*(e/max(l,.03));}
    vec4 kf(int l,int o){int i=gl_VertexID;return texelFetch(kT,ivec2(i&255,(i>>8)+(l*2+o)*KROWS),0);}float kw(int l,float s){return mix(kR[l],kL[l],s);}`;
  const clothDirect=`{vec3 L=directLight.direction;float a=dot(gN,L),b=dot(geometryNormal,L),n=mix(b,a,.35),w=.20;float d=clamp((n+w)/((1.+w)*(1.+w)),0.,1.);d*=mix(1.,smoothstep(.0,.85,gA+.35*max(n,0.)),.75);float fz=pow(clamp(1.-dot(geometryNormal,geometryViewDir),0.,1.),3.);
      reflectedLight.directDiffuse+=(d+fz*.22*clamp(a+.35,0.,1.))*directLight.color*BRDF_Lambert(material.diffuseColor);}`;
  const clothF=(seam,al)=>({fp:'varying float vA,vPt;varying vec2 vC;uniform sampler2D tW,tC;uniform vec3 colB;float fw=.001;float gv(float d,float w){float W=max(w,fw);return exp(-(d*d)/(W*W))*w/W;}vec2 gS;',
    fc:`gA=vA;gS=vec2(0.);fw=max(.001,.75*length(fwidth(vC)));{vec2 p=vC;${seam}}`,
    fn:LITE.on?`{vec2 b=texture2D(tC,vC*${al.crease}).xy*2.-1.;normal=normalize(frameOf(-vViewPosition,normal,vC)*vec3(b*${al.ck}+gS,1.));}`:`{float dn=1.;vec3 a=texture2D(tW,vC*${al.weave}).xyz*2.-1.,b=texture2D(tC,vC*${al.crease}).xyz*2.-1.;vec3 mn=vec3(a.xy*${al.wk}+b.xy*${al.ck}+gS,1.);normal=normalize(frameOf(-vViewPosition,normal,vC)*normalize(mn));}`,
    direct:clothDirect,tint:'vec3(s)',
    fo:`{vec3 al=material.diffuseColor;vec3 mb=max(vec3(gA),((gA*(2.0404*al-.3324)-(4.7951*al-.6417))*gA+(2.7552*al+.6903))*gA);reflectedLight.indirectDiffuse*=mb;reflectedLight.indirectSpecular*=gA*gA;reflectedLight.directSpecular*=gA;}`});
  // seams and stitches are drawn in the flat cut of the garment, so they stay sharp at any size and follow the cloth
  const C17=cos(17*PI/180).toFixed(5),S17=sin(17*PI/180).toFixed(5);
  const jacketSeam=`if(vPt<1.5){vec2 q=vec2(abs(p.x),p.y),r=q-vec2(.82,.34),X=vec2(${C17},-${S17});float s=sign(p.x),d=4.72-dot(r,X)-.24,w=.010;vec2 g=vec2(X.x*s,X.y);float e=gv(d,w);gS-=g*(d/w)*e*.55;gA*=1.-.30*e;
      float t=dot(r,vec2(X.y,-X.x)),st=mix(.5,smoothstep(.35,.65,abs(fract(t*22.)-.5)*2.),clamp(1.4-fw*44.,0.,1.))*gv(d+.030,.007);diffuseColor.rgb*=1.-.16*st;
      float d2=q.x-2.62-.10*(q.y+1.2)*(q.y+1.2)*.35;if(q.y>-3.1){float f=gv(d2,.013);gS+=vec2(s,0.)*(d2/.013)*f*.55;gA*=1.-.34*f;gS+=vec2(s,0.)*.10*gv(d2-.035,.03);}}
    else if(vPt<2.5){float t=p.y;for(int i=0;i<2;i++){float d=i==0?t-.042:t-.428,f=gv(d,.008);gS+=vec2(0.,1.)*(d/.008)*f*.35;gA*=1.-.16*f;float st=mix(.5,smoothstep(.35,.65,abs(fract(p.x*22.)-.5)*2.),clamp(1.4-fw*44.,0.,1.))*f;diffuseColor.rgb*=1.-.12*st;}}`;
  function garment(m,key,seam,al,key3){const un={tW:{value:wv},tC:{value:cr},colB:{value:new THREE.Color(1,1,1)}};
    const c=clothF(seam,al);m.userData.cloth=!/c[MR]=/.test(seam);if(!key3)return patch(m,key,{...c,un,vp:'attribute float ao,part;varying float vA,vPt;varying vec2 vC;',vb:'vA=ao;vPt=part*255.;vC=uv;'});
    Object.assign(un,U,{kT:{value:key3.t}});const pos=`{float s=smoothstep(-.9,.9,position.x);for(int l=0;l<${KN_};l++){float w=kw(l,s);if(w>.002){vec4 d=kf(l,0);transformed+=d.xyz*w;KAO}}}`;
    const sway=`{float ux=abs(uv.x),sl=part*255.>2.5?1.:part*255.>1.5?0.:max(smoothstep(3.40,3.62,ux),smoothstep(2.4,3.2,ux)*smoothstep(-3.45,-2.75,uv.y));vec3 q=mix(swB,position.x>0.?swL:swR,sl);transformed+=q*loose+normalize(transformed-vec3(0.,transformed.y,0.)+1e-4)*(wv.x*sin(uv.x*3.1+uv.y*2.3-wv.y)+wv.x*.6*sin(uv.y*5.3-uv.x*1.7-wv.y*1.4))*loose;
      if(sl>.3){int s=position.x>0.?1:0;float m=part*255.>2.5?.050-.032*step(.01,uv.y):.062;transformed=clr(transformed,aE[s],aW[s],rF,vec3(.06,.3,.7),m,-.12);transformed=clr(transformed,aS[s],aE[s],rU,vec3(.45,.72,.97),m,.26);}}`,bendN=`if(pk>0.){vec3 rn=normalize(normalMatrix*pn);vNormal=normalize(mix(vNormal,dot(rn,vNormal)<-.2?-rn:rn,min(pk,.75)));}`;
    const D=m.customDepth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide});const vp=keyV.replace(/KROWS/g,key3.rows);
    D.onBeforeCompile=s=>{Object.assign(s.uniforms,un);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+vp).replace('#include <begin_vertex>','#include <begin_vertex>\n'+pos.replace('KAO','')).replace('#include <skinning_vertex>','#include <skinning_vertex>\n'+sway)};D.customProgramCacheKey=()=>'chef-'+key+'-depth';
    return patch(m,key,{...c,un,vp,vn:`{float s=smoothstep(-.9,.9,position.x);for(int l=0;l<${KN_};l++){float w=kw(l,s);if(w>.002)objectNormal+=kf(l,1).xyz*w;}}`,vb:'vA=ao;vPt=part*255.;vC=uv;'+pos.replace('KAO','vA+=d.w*w;'),vs:sway+bendN})}
  const mats={},meshes={},face=[],dense={};

  /* geometry */
  const geo=(m,k)=>{const g=new THREE.BufferGeometry(),q=get(m.P),n=q.length/3,p=new Float32Array(q.length);for(let i=0;i<q.length;i+=3){p[i]=q[i]*m.sc+m.lo[0];p[i+1]=q[i+1]*m.sc+m.lo[1];p[i+2]=q[i+2]*m.sc+m.lo[2]}
    g.setAttribute('position',new THREE.BufferAttribute(p,3));const nq=get(m.N),nn=new Float32Array(nq.length);for(let i=0;i<nq.length;i++)nn[i]=nq[i]/127;g.setAttribute('normal',new THREE.BufferAttribute(nn,3));g.setIndex(new THREE.BufferAttribute(get(m.I).slice(),1));
    if(m.si){g.setAttribute('skinIndex',new THREE.BufferAttribute(get(m.si).slice(),4));const w=get(m.sw),f=new Float32Array(w.length);for(let i=0;i<w.length;i++)f[i]=w[i]/255;g.setAttribute('skinWeight',new THREE.BufferAttribute(f,4))}
    if(m.uv){const u=get(m.uv),f=new Float32Array(u.length);for(let i=0;i<u.length;i+=2){f[i]=u[i]*m.us[0]+m.ul[0];f[i+1]=u[i+1]*m.us[1]+m.ul[1]}g.setAttribute('uv',new THREE.BufferAttribute(f,2))}
    for(const a of['ao','part','loose'])if(m[a])g.setAttribute(a,new THREE.BufferAttribute(get(m[a]).slice(),1,true));
    if(m.col){const c=get(m.col),f=new Float32Array(c.length);for(let i=0;i<c.length;i++)f[i]=(c[i]/255)**2.2;g.setAttribute('color',new THREE.BufferAttribute(f,3))}
    if(m.M){g.morphTargetsRelative=true;const P=[],N=[];for(const r of m.M){const dp=new Float32Array(n*3),dn=new Float32Array(n*3);if(r){const ix=get(r[0]),a=get(r[1]),b=get(r[2]);for(let i=0;i<ix.length;i++){const j=ix[i]*3,k=i*3;dp[j]=a[k]*m.ms;dp[j+1]=a[k+1]*m.ms;dp[j+2]=a[k+2]*m.ms;dn[j]=b[k]/64;dn[j+1]=b[k+1]/64;dn[j+2]=b[k+2]/64}}P.push(dp);N.push(dn)}
      g.morphAttributes.position=P.map(a=>new THREE.BufferAttribute(a,3));g.morphAttributes.normal=N.map(a=>new THREE.BufferAttribute(a,3));dense[k]={P,N}}
    return g};
  const skinned=(g,m,k)=>{const s=new THREE.SkinnedMesh(g,m);s.normalizeSkinWeights();s.castShadow=s.receiveShadow=true;s.frustumCulled=false;s.bind(skel,new THREE.Matrix4());s.name=k;group.add(s);meshes[k]=s;if(g.morphAttributes.position){s.updateMorphTargets();face.push(s)}return s};
  // pose shapes of the jacket in one float texture: position + occlusion, then normal
  const J=H.mesh.jacket,jn=J.P[1]/3,rows=Math.ceil(jn/256),kd=new Float32Array(256*rows*2*KN_*4);
  J.K.forEach((r,l)=>{const a=get(r[0]),b=get(r[1]),c=get(r[2]);for(let i=0;i<jn;i++){const o=(l*2*rows*256+i)*4,o2=((l*2+1)*rows*256+i)*4,j=i*3;kd[o]=a[j]*J.ks;kd[o+1]=a[j+1]*J.ks;kd[o+2]=a[j+2]*J.ks;kd[o+3]=c[i]/127;kd[o2]=b[j]/63;kd[o2+1]=b[j+1]/63;kd[o2+2]=b[j+2]/63}});
  const kT=new THREE.DataTexture(kd,256,rows*2*KN_,THREE.RGBAFormat,THREE.FloatType);kT.minFilter=kT.magFilter=THREE.NearestFilter;kT.needsUpdate=true;
  mats.head=skinMat('skinM',true);mats.arms=skinMat('skin',true);mats.chest=mats.arms;
  mats.jacket=garment(new THREE.MeshStandardMaterial({color:0xe6e1d6,roughness:.86,side:THREE.DoubleSide}),'jacket',jacketSeam,{weave:'6.0',crease:'.42',wk:'.13',ck:'.16'},{t:kT,rows});mats.cuffs=mats.collarL=mats.collarR=mats.jacket;
  mats.apron=garment(new THREE.MeshStandardMaterial({color:0x131a30,roughness:.82,side:THREE.DoubleSide}),'apron',`if(vPt>1.5){diffuseColor.rgb*=1.55;float f=abs(fract(p.x*1.+p.y*2.)-.5)*2.;gS+=vec2(.5,.5)*(f-.5);gA*=.7+.3*f;}else if(vPt>.5){diffuseColor.rgb*=1.12;}`,{weave:'4.0',crease:'.30',wk:'.26',ck:'.12'});mats.sash=mats.apron;
  mats.hat=garment(new THREE.MeshStandardMaterial({color:0xe9e5da,roughness:.86,side:THREE.DoubleSide}),'hat',`float d=p.y-.69;`,{weave:'6.0',crease:'.45',wk:'.11',ck:'.12'});
  mats.teeth=mats.mouth=patch(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.34,envMapIntensity:.5}),'mouth',{un:{hF:U.hF,mo:U.mo},vp:aoV+'attribute float part;varying float vG;',vb:'vA=ao;vG=part;',fp:'varying float vA,vG;uniform vec3 hF;uniform float mo;',fc:'gA=vA*mo;',
    // no light reaches the mouth from behind the head
    irr:'float mg=smoothstep(-.05,.75,dot(directLight.direction,normalize((viewMatrix*vec4(hF,0.)).xyz)))*gA;irradiance*=mg*vG;',
    direct:'{float d=clamp((dot(geometryNormal,directLight.direction)+.15)/1.32,0.,1.);reflectedLight.directDiffuse+=d*mg*directLight.color*BRDF_Lambert(material.diffuseColor);}',
    fl:'material.specularColor=vec3(.035);material.roughness=mix(.62,.26,vG);',fo:'reflectedLight.indirectDiffuse*=gA*gA;reflectedLight.indirectSpecular*=gA*gA*gA*.5;reflectedLight.directSpecular*=gA*gA*.6;'});
  mats.lash=new THREE.MeshBasicMaterial({color:0x070505,side:THREE.DoubleSide});
  for(const k in H.mesh){const m=H.mesh[k],g=geo(m,k);if(m.si){const s=skinned(g,mats[k],k);if(mats[k].customDepth)s.customDepthMaterial=mats[k].customDepth;if(k=='lash'||k=='mouth')s.castShadow=false}else meshes[k]=new THREE.Mesh(g,mats[k])}

  /* strands: short hair, brows; grown from (triangle, barycentric, direction) records on the head mesh */
  {const s=H.strand,t=get(s.t),b=get(s.b),d=get(s.d),l=get(s.l),w=get(s.w),kd_=get(s.k),sh=get(s.s),lf=get(s.f),hg=meshes.head.geometry,hp=hg.attributes.position.array,hn=hg.attributes.normal.array,ix=hg.index.array,sw=hg.attributes.skinWeight.array,si=hg.attributes.skinIndex.array,D=dense.head,nM=H.morphs.length;
   let nv=0,ni=0;for(let i=0;i<t.length;i++){const q=kd_[i]?5:3;nv+=q;ni+=kd_[i]?9:3}
   const P=new Float32Array(nv*3),N=new Float32Array(nv*3),C=new Float32Array(nv*3),I=new Uint16Array(ni),SI=new Uint8Array(nv*4),SW=new Float32Array(nv*4),MP=Array.from({length:nM},()=>new Float32Array(nv*3)),TA=new Float32Array(nv*3);let v=0,q=0;const n=V3(),r=V3(),dd=V3(),sd=V3(),p=V3();
   for(let i=0;i<t.length;i++){const a=ix[t[i]*3],b0=ix[t[i]*3+1],c0=ix[t[i]*3+2],u=b[i*2]/255,vv=b[i*2+1]/255,z=1-u-vv,at=(F,o)=>F[a*3+o]*u+F[b0*3+o]*vv+F[c0*3+o]*z;
     r.set(at(hp,0),at(hp,1),at(hp,2));n.set(at(hn,0),at(hn,1),at(hn,2)).normalize();dd.set(d[i*3]/127,d[i*3+1]/127,d[i*3+2]/127);sd.crossVectors(n,dd).normalize();const L=l[i]/255*.25,W=w[i]/255*.04,lift=lf[i]/255,g=(.55+sh[i]/255*.9)*(kd_[i]?2.1:1),j0=u>vv&&u>z?a:vv>z?b0:c0,v0=v;
     const put=(s,side,h)=>{p.copy(r).addScaledVector(dd,L*s).addScaledVector(n,.006+h*L).addScaledVector(sd,side*W*.5);P.set([p.x,p.y,p.z],v*3);const nx=n.x+sd.x*side*.35,ny=n.y+sd.y*side*.35,nz=n.z+sd.z*side*.35;N.set([nx,ny,nz],v*3);TA.set([dd.x,dd.y,dd.z],v*3);const k=g*(.75+.4*s);C.set([k,k,k],v*3);for(let k=0;k<4;k++){SI[v*4+k]=si[j0*4+k];SW[v*4+k]=sw[j0*4+k]}for(let m=0;m<nM;m++)for(let o=0;o<3;o++)MP[m][v*3+o]=at(D.P[m],o);v++};
     if(kd_[i]){put(0,-1,0);put(0,1,0);put(.5,-.8,lift*.8);put(.5,.8,lift*.8);put(1,0,lift*.7);I.set([v0,v0+1,v0+2,v0+1,v0+3,v0+2,v0+2,v0+3,v0+4],q);q+=9}else{put(0,-1,0);put(0,1,0);put(1,0,lift);I.set([v0,v0+1,v0+2],q);q+=3}}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));g.setAttribute('color',new THREE.BufferAttribute(C,3));g.setAttribute('tang',new THREE.BufferAttribute(TA,3));g.setIndex(new THREE.BufferAttribute(I,1));g.setAttribute('skinIndex',new THREE.BufferAttribute(SI,4));g.setAttribute('skinWeight',new THREE.BufferAttribute(SW,4));
   g.morphTargetsRelative=true;g.morphAttributes.position=MP.map(a=>new THREE.BufferAttribute(a,3));
   mats.hair=mats.brows=patch(new THREE.MeshStandardMaterial({color:0x0f0b0a,roughness:.55,vertexColors:true,side:THREE.DoubleSide}),'hair',{vp:'attribute vec3 tang;varying vec3 vT;',vs:'vT=normalize((viewMatrix*vec4(mat3(boneMatX)*tang,0.)).xyz);',fp:'varying vec3 vT;',
     fn:'normal=gN*faceDirection;',direct:'{vec3 h=normalize(directLight.direction+geometryViewDir);float th=dot(vT,h),sn=sqrt(max(0.,1.-th*th));reflectedLight.directDiffuse+=irradiance*BRDF_Lambert(material.diffuseColor)+clamp(dot(geometryNormal,directLight.direction)+.2,0.,1.)*directLight.color*(pow(sn,70.)*vec3(.030,.026,.024)+pow(sn,14.)*vec3(.010,.008,.007));}',irr:'irradiance*=.35;'});
   const s2=skinned(g,mats.hair,'hair');s2.castShadow=false;meshes.brows=s2}
  dense.head=null;{const k=get(H.strand.k);let n=0;for(let i=0;i<k.length;i++)n+=k[i];H.strand.nb=n;H.strand.ns=k.length-n}

  /* eyes */
  const eyes=[],eyeMats=[],EC=H.eye.c,ER=H.eye.r;
  {const g=new THREE.SphereGeometry(ER,30,22),p=g.attributes.position;g.rotateX(PI/2);for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),r=hypot(x,y),k=z>0?.020*exp(-((r/.072)**2)):0;p.setZ(i,z+k)}g.computeVertexNormals();
   for(const s of[1,-1]){const m=eyeMaterial();m.userData.un.uIr.value=ER*.445;m.userData.un.uPu.value=ER*.165;const e=new THREE.Mesh(g,m),o=new THREE.Group();o.position.set(s*EC[0],EC[1],EC[2]).sub(head.x);o.add(e);e.receiveShadow=true;head.b.add(o);eyes.push(o);eyeMats.push(m)}}
  const eyeMat=eyeMats[0],EZ0=eyes[0].position.z;

  /* hat: its own group on the head, top at local (0,1.33,0) */
  const hat=new THREE.Group(),hatM=meshes.hat;hatM.castShadow=hatM.receiveShadow=true;hatM.frustumCulled=false;hat.add(hatM);hat.position.set(...H.hat).sub(head.x);head.b.add(hat);group.userData.hat=hat;const hat0=hat.position.clone();

  /* lump */
  const lump=new THREE.Mesh(new THREE.SphereGeometry(.235,28,20),new THREE.MeshPhysicalMaterial({color:0xc9150f,roughness:.30,clearcoat:.8,clearcoatRoughness:.12,emissive:0x4a0302}));lump.position.set(.0,H.hat[1]-.20,EC[2]+.225).sub(head.x);lump.scale.setScalar(.001);lump.visible=false;lump.castShadow=true;head.b.add(lump);

  /* hair under the hat: a dome that follows the skull's own outline at the brim, seen when the hat hops */
  {const p=meshes.head.geometry.attributes.position,y0=H.hat[1]+.015,n=48,R=new Float32Array(n);let z0=9,z1=-9;
    for(let i=0;i<p.count;i++)if(abs(p.getY(i)-y0)<.12&&abs(p.getX(i))<1.1){z0=min(z0,p.getZ(i));z1=max(z1,p.getZ(i))}const cz=(z0+z1)/2;
    for(let i=0;i<p.count;i++)if(abs(p.getY(i)-y0)<.14){const x=p.getX(i),z=p.getZ(i)-cz,b=Math.round((Math.atan2(x,z)/(2*PI)+1)*n)%n;R[b]=max(R[b],hypot(x,z))}
    for(let k=0;k<12;k++)for(let b=0;b<n;b++)if(!R[b]){const l=R[(b+n-1)%n],r=R[(b+1)%n];if(l||r)R[b]=max(l,r)}
    const S=Float32Array.from(R,(v,b)=>{let m=0;for(let k=-2;k<=2;k++)m+=max(v,R[(b+k+n)%n])*(3-abs(k));return m/9*1.022}),at=a=>{const u=(a/(2*PI)+1)*n,b=floor(u),t=u-b;return S[b%n]*(1-t)+S[(b+1)%n]*t};
    if(R[0]>.3){const g=new THREE.SphereGeometry(1,64,18,0,PI*2,0,PI*.5),q=g.attributes.position;for(let i=0;i<q.count;i++){const x=q.getX(i),y=q.getY(i),z=q.getZ(i),a=Math.atan2(x,z),h=hypot(x,z),r=at(a)*(h>.999?1:Math.pow(max(h,0),.72))*(1+.010*sin(a*29+y*9)*(1-y));q.setXYZ(i,sin(a)*r*(h>1e-4?1:0),y*.50,cos(a)*r*(h>1e-4?1:0))}g.computeVertexNormals();
      const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0x0d0a09,roughness:.62}));m.position.set(0,y0,cz).sub(head.x);m.receiveShadow=true;head.b.add(m)}}

  /* arms and hands */
  /** how far the blade leans from square to the fist towards the knuckles, in radians */
  function grip(s,t){const A=arm[s];if(abs(A.tilt-t)<1e-4)return;A.tilt=t;A.kg.copy(A.k0).multiplyScalar(cos(t)).addScaledVector(A.f0,sin(t));const e=g1.copy(A.f0).multiplyScalar(cos(t)).addScaledVector(A.k0,-sin(t));A.ih.copy(frame(A.kg,A.f0,A.ih)).invert();A.knife.quaternion.setFromRotationMatrix(m4.makeBasis(A.kg,g2.copy(e).negate(),g3.crossVectors(A.kg,g2)))}
  const g1=V3(),g2=V3(),g3=V3(),arm={},GRIP=[[1.02,1.42,.86],[1.12,1.44,.82],[1.18,1.42,.80],[1.24,1.38,.78]],LOOSE=[[.30,.42,.26],[.38,.50,.32],[.45,.56,.36],[.52,.60,.38]],SPLAY=[[-.12,.12,.08],[-.05,.14,.08],[-.02,.16,.10],[.05,.20,.12]];
  for(const s of['L','R']){const g=n=>by[n+s],Sh=g('upperarm01').x,E=g('lowerarm01').x,W=g('wrist').x,sg=s=='L'?1:-1,f0=g('finger3-1').x.clone().sub(W).normalize(),k0=g('finger2-1').x.clone().sub(g('finger5-1').x).normalize();k0.addScaledVector(f0,-k0.dot(f0)).normalize();
    const tip=V3(0,0,0);for(const i of[2,3,4,5])tip.add(g(`finger${i}-3`).t.clone().sub(g(`finger${i}-1`).x).normalize());const palm=f0.clone().cross(k0).normalize();if(palm.dot(tip)<0)palm.negate();
    const A=arm[s]={sg,S:Sh,E,W,a:Sh.distanceTo(E),b:E.distanceTo(W),d0:E.clone().sub(Sh).normalize(),g0:W.clone().sub(E).normalize(),n0:E.clone().sub(Sh).cross(W.clone().sub(E)).normalize(),f0,k0,palm,axis:f0.clone().cross(palm).normalize(),
      c:g('clavicle').b,u:g('upperarm01').b,u2:g('upperarm02').b,l:g('lowerarm01').b,t:g('lowerarm02').b,h:g('wrist').b,f:[1,2,3,4,5].map(i=>[1,2,3].map(j=>g(`finger${i}-${j}`))),ud:V3(0,-1,0),el:V3(0,0,0),fd:V3(0,-1,0),sh:V3(0,0,0),wr:V3(0,0,0),lift:0,curl:-1};
    A.iq=frame(A.d0,A.n0,Q()).invert();A.ig=frame(A.g0,A.n0,Q()).invert();A.ih=Q();
    const td=A.f[0][1].x.clone().sub(A.f[0][0].x).normalize(),td2=A.f[0][2].x.clone().sub(A.f[0][1].x).normalize();
    // thumb: across the first two fingers when gripping
    const aim=(d,x,y,z)=>V3(0,0,0).addScaledVector(f0,x).addScaledVector(palm,y).addScaledVector(k0,z).normalize();
    const th=(a,b,c)=>{const q1=Q().setFromUnitVectors(td,a),q2=Q().setFromUnitVectors(td2.clone().applyQuaternion(q1),b),Q2=q1.clone().invert().multiply(q2).multiply(q1),d3=A.f[0][2].t.clone().sub(A.f[0][2].x).normalize().applyQuaternion(q2.clone().multiply(q1)),q3=Q().setFromUnitVectors(d3,c),R=q2.clone().multiply(q1);return[q1,Q2,R.clone().invert().multiply(q3).multiply(R)]};
    A.thumb=[th(aim(td,.80,.52,.42),aim(td,.62,.62,-.28),aim(td,.10,.62,-.70)),th(aim(td,.72,.42,.62),aim(td,.85,.28,.35),aim(td,.92,.28,.12)),th(aim(td,.42,.18,.95),aim(td,.60,.05,.85),aim(td,.70,.0,.70))];
const knife=buildKnife();A.knife=knife;A.hs=1;A.off=f0.clone().multiplyScalar(g('finger3-1').x.distanceTo(W)*.92).addScaledVector(palm,.285).addScaledVector(k0,-.02);knife.position.copy(A.off);A.h.add(knife);A.kg=k0.clone();A.tilt=9;grip(s,.3)}
  const qa=Q(),qb=Q();
  /** finger pose: 0 = closed round a handle, 1 = relaxed, 2 = splayed; fractions blend */
  function fingers(s,p){p=p>0?min(2,p):0;const A=arm[s];if(abs(A.curl-p)<1e-4)return;A.curl=p;const i0=min(1,floor(p)),f=p-i0,T=[GRIP,LOOSE,SPLAY];
    for(let i=0;i<4;i++)for(let j=0;j<3;j++){const a=T[i0][i][j]*(1-f)+T[i0+1][i][j]*f;qa.setFromAxisAngle(A.axis,a);if(j==0){qb.setFromAxisAngle(A.palm,(i-1.3)*-.085*A.sg*-1*clamp(p-.6,0,1.4));qa.premultiply(qb)}A.f[i+1][j].b.quaternion.copy(qa)}
    for(let j=0;j<3;j++)A.f[0][j].b.quaternion.slerpQuaternions(A.thumb[i0][j],A.thumb[i0+1][j],f)}

  /* world rotation and position of a bone inside the chef's own space */
  const chain=(b,q,p)=>{q.identity();p.set(0,0,0);const st=chain.s;let n=0,o=b;while(o!==group){st[n++]=o;o=o.parent}for(let i=n-1;i>=0;i--){v_.copy(st[i].position).applyQuaternion(q);p.add(v_);q.multiply(st[i].quaternion)}};chain.s=[];
  const v_=V3(),cq=Q(),cp=V3(),d_=V3(),u_=V3(),pl=V3(),E_=V3(),fd=V3(),nn=V3(),qu=Q(),qf=Q(),qh=Q(),lu=Q(),tw=Q(),t1=Q(),sw=Q(),rel=Q(),X_=V3(1,0,0),Y_=V3(0,1,0),Z_=V3(0,0,1),kk=V3(),ff=V3();
  /** wrist target T, knuckle direction f, blade direction k, elbow hint pole: all in chef space. shrug lifts the collarbone further. */
  function hand(s,T,f,k,pole,shrug=0){
    const A=arm[s],sg=A.sg;d_.copy(T).sub(A.S);{const e=Math.atan2(d_.y,hypot(d_.x,d_.z)),up=.40*smooth(-.55,1.15,e)-.05+shrug,fw=.34*smooth(.3,-2.6,d_.x*sg)*smooth(.2,2.2,d_.z);A.lift=up;A.c.quaternion.setFromAxisAngle(Y_,-sg*fw).multiply(q_.setFromAxisAngle(Z_,sg*up))}
    chain(A.c,cq,cp);const S=v2.copy(A.u.position).applyQuaternion(cq).add(cp);d_.copy(T).sub(S);let L=d_.length();const mx=(A.a+A.b)*.995;if(L>mx){d_.multiplyScalar(mx/L);L=mx}L=max(L,abs(A.a-A.b)*1.02+.4);
    u_.copy(d_).normalize();const ca=clamp((A.a*A.a+L*L-A.b*A.b)/(2*A.a*L),-1,1);if(pole)pl.copy(pole);else pl.set(sg*.9,-.5,-.75);pl.addScaledVector(u_,-pl.dot(u_));if(pl.lengthSq()<1e-5)pl.set(0,-1,0).addScaledVector(u_,u_.y);pl.normalize();
    E_.copy(S).addScaledVector(u_,A.a*ca).addScaledVector(pl,A.a*sqrt(max(0,1-ca*ca)));fd.copy(S).add(d_).sub(E_).normalize();u_.copy(E_).sub(S).normalize();nn.crossVectors(u_,fd);if(nn.lengthSq()<1e-6)nn.crossVectors(u_,pl);nn.normalize();A.ud.copy(u_);A.el.copy(E_);A.fd.copy(fd);A.sh.copy(S);A.wr.copy(E_).addScaledVector(fd,A.b);
    frame(u_,nn,qu).multiply(A.iq);frame(fd,nn,qf).multiply(A.ig);frame(k,f,qh).multiply(A.ih);
    lu.copy(cq).invert().multiply(qu);twist(lu,A.d0,tw);sw.copy(lu).multiply(q_.copy(tw).invert());t1.identity().slerp(tw,.35);A.u.quaternion.copy(sw).multiply(t1);A.u2.quaternion.copy(t1).invert().multiply(tw);A.l.quaternion.copy(qu).invert().multiply(qf);
    // hand against forearm: turning happens along the forearm, bending at the wrist and only as far as a wrist goes
    rel.copy(qf).invert().multiply(qh);twist(rel,A.g0,tw);const ta=2*Math.atan2(hypot(tw.x,tw.y,tw.z),tw.w);t1.identity().slerp(tw,ta>1.9?1.9/ta:1);sw.copy(rel).multiply(q_.copy(tw).invert());const sa=2*Math.acos(clamp(abs(sw.w),0,1)),ml=1.18;if(sa>ml)sw.slerp(qI,1-ml/sa);
    A.t.quaternion.identity().slerp(t1,.82);A.h.quaternion.copy(A.t.quaternion).invert().multiply(sw.multiply(t1));A.bend=sa;
  }
  /** wrist position that puts the middle of the grip at P */
  function wristFor(s,P,k,f,o){const A=arm[s];frame(k,f,q_).multiply(A.ih);return o.copy(A.off).applyQuaternion(q_).negate().add(P)}
  /** put the middle of the grip at P with the blade along k. The knuckles and the lean of the handle in the fist give way,
      so the wrist stays close to straight. front(x,y) is the smallest z that keeps clear of his own chest and belly. */
  const T_=V3(),F_=V3(),g_=V3(),P_=V3();
  function reach(s,P,k,f,pole,shrug,tilt,front){const A=arm[s];F_.copy(f);P_.copy(P);let t=tilt;const free=A.knife.visible?1:.55;
    for(let i=0;i<3;i++){grip(s,t);wristFor(s,P_,k,F_,T_);if(front){const m=max(front(T_.x,T_.y)-T_.z,front(P_.x,P_.y)-P_.z);if(m>0){P_.z+=m;T_.z+=m}}hand(s,T_,F_,k,pole,shrug);if(i==2)break;
      if(front){g_.copy(A.el).add(A.wr).multiplyScalar(.5);const m=front(g_.x,g_.y)-g_.z;if(m>0)P_.z+=m*1.3}
      const d=clamp(k.dot(A.fd),-1,1);t=clamp(Math.asin(d)*free+tilt*(1-free),-.52,.82);g_.copy(A.fd).addScaledVector(k,-d);const l=g_.length();if(l>.04)F_.copy(f).addScaledVector(k,-f.dot(k)).normalize().lerp(g_.multiplyScalar(1/l),.8*smooth(.06,.45,l)).normalize()}
  }
  const v2=V3(),E3=new THREE.Euler(),SP=['spine05','spine03','spine02','spine01'].map(n=>by[n].b),NK=[['neck01',.35],['neck03',.25],['head',.40]].map(([n,k])=>[by[n].b,k]);
  /** spine bend px (forward), twist py, side pz; head the same on top */
  function torso(px,py,pz,hx,hy,hz=0){for(let i=0;i<4;i++)SP[i].quaternion.setFromEuler(E3.set(px/4,py/4,pz/4,'YXZ'));for(const[b,k]of NK)b.quaternion.setFromEuler(E3.set(hx*k,hy*k,hz*k,'YXZ'))}
  const root=by.root.b,root0=root.position.clone();
  /** hips: offset and rotation */
  function hips(x,y,z,rx=0,ry=0,rz=0){root.position.set(root0.x+x,root0.y+y,root0.z+z);root.quaternion.setFromEuler(E3.set(rx,ry,rz,'YXZ'))}
  const mi={};H.morphs.forEach((m,i)=>mi[m]=i);const mv={};
  const morph=(n,v)=>{mv[n]=v;const i=mi[n];if(i!==undefined)for(const f of face)f.morphTargetInfluences[i]=v;U.mo.value=.03+.97*smooth(.02,.45,(mv.open||0)+(mv.ko||0)+(mv.oh||0)*.9+(mv.grit||0)*1.1+(mv.wince||0)*.8)};
  const lid=H.eye.lid;
  /** eye direction: x to his left, y down, vg = how much the eyes converge */
  function gaze(x,y,vg=0,bulge=0){eyes.forEach((e,i)=>{e.scale.setScalar(1+.10*bulge);e.position.z=EZ0+.030*bulge;const u=eyeMats[i].userData.un;u.uIr.value=ER*.445*(1-.30*bulge);u.uPu.value=ER*.165*(1-.48*bulge)});let t=lid[''][0],b=lid[''][1];for(const k in lid)if(k&&mv[k]){t+=(lid[k][0]-lid[''][0])*mv[k];b+=(lid[k][1]-lid[''][1])*mv[k]}eyes.forEach((e,i)=>{e.rotation.set(y,x+(i?vg:-vg),0);const u=eyeMats[i].userData.un;u.uGz.value.setFromMatrix4(m4.makeRotationFromEuler(e.rotation));u.uLid.value.set(t,b);if(i)eyeMats[i].emissiveIntensity=eyeMat.emissiveIntensity})}

  /** 2 full, 1 fewer hairs, 0 the head before subdivision and half the hairs */
  let lodQ=2,far=false;function lod(q){lodQ=q;const g=meshes.head.geometry,h=meshes.hair.geometry,hi=q&&!far;if(H.lite){for(const k in meshes){const n=H.mesh[k]?.far,g=meshes[k].geometry;if(n)g.setDrawRange(far?n:0,far?g.index.count-n:n)}h.setDrawRange(0,H.strand.nb*9+floor(H.strand.ns*(far?.7:1))*3)}else{g.setDrawRange(hi?0:nHead,hi?nHead:nHead/4);h.setDrawRange(0,H.strand.nb*9+floor(H.strand.ns*(far?.35:[.45,.75,1][q]))*3)}if(meshes.lash)meshes.lash.visible=!far}
  const detail=f=>{if(f!==far){far=f;lod(lodQ)}};
  const nHead=meshes.head.geometry.index.count,nTri=()=>{let n=0;group.traverse(o=>{if(o.isMesh){const g=o.geometry,c=g.index?g.index.count:g.attributes.position.count;n+=min(g.drawRange.count,c-g.drawRange.start)/3}});return n};
  if(H.lite)lod(2);else{const g=meshes.head.geometry,a=g.index.array,n=a.length/24,b=new Uint16Array(a.length+n*6);b.set(a);for(let i=0,o=a.length;i<n;i++){const j=i*24;b[o++]=a[j];b[o++]=a[j+6];b[o++]=a[j+12];b[o++]=a[j];b[o++]=a[j+12];b[o++]=a[j+18]}g.setIndex(new THREE.BufferAttribute(b,1));lod(2)}
  let sun=null;meshes.jacket.onBeforeRender=(r,scene)=>{if(!sun)scene.traverse(o=>{if(o.isDirectionalLight&&o.castShadow)sun=o});if(sun){const z=sun.shadow.mapSize.x,q=z>=2048?2:z>=1536?1:0;if(q!=lodQ)lod(q)}}; // follows the quality level the lights are set to

  /* pose shapes: weights from the direction of the upper arm, solved so each key pose is hit exactly */
  const K=['idle',...H.keys],dirs=K.map(k=>V3(...H.kdir[k]).normalize()),SG=.62,phi=(a,b)=>{const t=Math.acos(clamp(a.dot(b),-1,1));return exp(-((t/SG)**2))},KI=(()=>{const n=K.length,M=K.map((_,i)=>[...K.map((_,j)=>phi(dirs[i],dirs[j])),...K.map((_,j)=>i==j?1:0)]);for(let c=0;c<n;c++){let p=c;for(let r=c+1;r<n;r++)if(abs(M[r][c])>abs(M[p][c]))p=r;[M[c],M[p]]=[M[p],M[c]];const d=M[c][c];for(let j=0;j<2*n;j++)M[c][j]/=d;for(let r=0;r<n;r++)if(r!=c){const f=M[r][c];if(f)for(let j=0;j<2*n;j++)M[r][j]-=f*M[c][j]}}return M.map(r=>r.slice(n))})();
  const ph=new Float32Array(K.length),kw=new Float32Array(K.length),dd=V3();
  function shapes(){chain(by.spine01.b,cq,cp);cq.invert();for(const s of['R','L']){const A=arm[s];dd.copy(A.ud).applyQuaternion(cq);if(s=='L')dd.x=-dd.x;for(let i=0;i<K.length;i++)ph[i]=phi(dd,dirs[i]);let t=0;for(let i=0;i<K.length;i++){let w=0;for(let j=0;j<K.length;j++)w+=KI[i][j]*ph[j];kw[i]=clamp(w,0,1);t+=kw[i]}{const i=s=='L'?1:0;U.aS.value[i].copy(A.sh);U.aE.value[i].copy(A.el);U.aW.value[i].copy(A.wr)}const o=U['k'+s].value;for(let i=1;i<K.length;i++)o[i-1]=t>1e-3?kw[i]/max(t,1):0}
    U.hF.value.set(0,0,1).transformDirection(head.b.matrixWorld)}
  const chef={id,detail,finish(){if(!LITE.on||!hgt)return;tN.value=LITE.skin(hgt,msk);this.tex.push(tN.value.of)},tex:[map,hgt,msk,kT],group,by,lod,nTri,hand,reach,grip,wristFor,torso,neck:NK,hips,morph,gaze,fingers,shapes,lump,eyeMat,arm,meshes,H,mats,hat,hat0,sway:U,chain,hats:{r:V3(0,0,0),y:0},ec:V3(...EC).sub(head.x),face:mv};
  torso(0,0,0,0,0,0);for(const s of['R','L'])fingers(s,0);
  hand('R',V3(-3.9,H.waist+.2,1.35),V3(-.08,-.8,.6),V3(.35,.72,.55));hand('L',V3(3.9,H.waist+.2,1.35),V3(.08,-.8,.6),V3(-.35,.72,.55));group.updateMatrixWorld(true);gaze(0,0);shapes();
  return chef;
}
