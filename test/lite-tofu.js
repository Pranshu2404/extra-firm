// The tofu for phones: the same silken curd as in tofu-look.js. Everything that changes slowly over the block (how thin it is, the light that bleeds down its
// sides, the lamps standing around, the glow of passing slashes) is worked out at its corners; the pixels keep the skin, the beads of water and the big lamp.
import * as THREE from 'three';
import {LITE,LOOK_GL,LAMPS_GL,SUN_GL} from './lite.js';
const VERT=(jel,wob,curd)=>`varying vec3 vW,vN,vGu,vGv,vLd,vLr,vD,vSl,vSh;varying vec4 vK;varying vec2 vTu;uniform mat4 uShM;uniform vec4 uSA[4];uniform vec3 uSC[4];uniform float uLum;
${LAMPS_GL}${curd?'#define iSeed iS\n':'attribute vec4 tk;'}${jel}
vec3 slash(vec4 a,vec3 c,vec3 P,vec3 n){if(a.w<=0.)return vec3(0.);vec3 D=vec3(sin(a.y),cos(a.y),0.),O=vec3(a.x,0.,a.z),v=O+D*clamp(dot(P-O,D),0.,7.)-P;float d=length(v),w=clamp(dot(n,v/max(d,1e-3))*.55+.45,0.,1.);return c*(a.w*(w*w+.35*exp(-d*3.5))/(.10+d*d*1.1+d*.5));}
void main(){${curd?`vec3 p=lump(normalize(position),iS),n=lumpN;mat4 M=modelMatrix*instanceMatrix;vec4 K=vec4(.10,.25,0.,2.);float cut=1.;vK.w=smoothstep(-.34,.10,vCr);`:`vec3 p=position,n=normal;mat4 M=modelMatrix;${wob?`{vec3 a=normalize(abs(n.y)<.9?cross(n,vec3(0.,1.,0.)):cross(n,vec3(1.,0.,0.))),b=cross(n,a);const float e=.03;p=jel(position,n);vec3 x=jel(position+a*e,n)-p,y=jel(position+b*e,n)-p,c=cross(x,y);n=c/max(length(c),1e-9);}`:''}vec4 K=tk.w>1.5?tk:vec4(.3,.6,0.,2.);float cut=smoothstep(.015,.10,abs(normal.x*normal.y));vK.w=1.;`}
  vec4 w=M*vec4(p,1.);vW=w.xyz;mat3 R=mat3(M);vN=normalize(R*n);vTu=${curd?'vec2(0.)':'uv'};bool face=abs(normal.z)>.99;vGu=.6*(R*(face?vec3(1.,0.,0.):vec3(-normal.y,normal.x,0.)));vGv=.6*(R*(face?vec3(0.,1.,0.):vec3(0.,0.,1.)));
  vK.x=K.x;vK.y=K.y;vK.z=cut;lamps(vW,vN,vLd,vLr,vD);vD+=mix(uHg,uHs,vN.y*.5+.5);
  vD=vD*.31831+uLum*(vec3(.150,.128,.098)*(.80+.45*exp(-K.y*1.3))+vec3(.085,.050,.024)*exp(-max(vW.y,0.)*2.4)*clamp(.7-vN.y,0.,1.)+vec3(.075,.056,.034)*exp(-K.x*9.));
  vSl=slash(uSA[0],uSC[0],vW,vN)+slash(uSA[1],uSC[1],vW,vN)+slash(uSA[2],uSC[2],vW,vN)+slash(uSA[3],uSC[3],vW,vN);
  vSh=(uShM*(w+vec4(vN*.03,0.))).xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const FRAG=(curd,bump)=>`precision mediump float;varying highp vec3 vW,vSh;varying vec3 vN,vGu,vGv,vLd,vLr,vD,vSl;varying vec4 vK;varying highp vec2 vTu;uniform mediump sampler2D tSkin,tBead;uniform mediump samplerCube uCub;uniform float uEI,uWet,fogDensity;uniform vec3 fogColor,uKd,uKc;
${LOOK_GL}${SUN_GL}
float hot(vec3 l,vec3 v,vec3 n,float r){vec3 h=normalize(l+v);float a=r*r,nh=clamp(dot(n,h),0.,1.),lh=dot(l,h),d=nh*nh*(a*a-1.)+1.;return .31831*a*a/(d*d*max(.1,lh*lh)*(a*4.+2.)+1e-3);}
void main(){highp vec3 e=cameraPosition-vW;highp float dist=length(e);vec3 V=e/dist,n0=normalize(vN);${curd?'vec4 tS=vec4(.5,.5,.5,0.),tB=vec4(0.);':'vec4 tS=texture2D(tSkin,vTu),tB=texture2D(tBead,vTu*1.31+.37);tB.b*=uWet;'}float cut=vK.z;
  vec3 alb=vec3(.9216,.8714,.7605)*mix(vec3(.955,.935,.895),vec3(1.),smoothstep(.30,.68,tS.b))*(1.-.05*tS.a*(1.-cut))*mix(vec3(1.),vec3(1.022,1.018,1.01),cut)${curd?'*mix(vec3(.80,.72,.60),vec3(1.),vK.w)':''};
  float rough=mix(.5+(tS.b-.5)*.22,.34,cut*.6),bead=tB.b;vec2 g=(tS.rg-.498)*2.;
  vec3 G=vGu*g.x+vGv*g.y,Nc=normalize(n0-G*(${(bump*.62*.45).toFixed(4)}*(1.-bead))-(vGu*(tB.r-.498)+vGv*(tB.g-.498))*(5.*uWet)),N=normalize(mix(normalize(n0-G*(${(bump*.62).toFixed(4)}*mix(1.,.30,cut))),Nc,bead*.55));
  float wet=clamp(smoothstep(.62,.40,tS.b)*.65+cut*.55,0.,1.),cc=clamp(mix(.46*(.55+.6*wet),1.,bead),0.,1.)*(1.-.6*tS.a*(1.-bead)),cr=mix(.30-.10*wet,.075,bead),f9=mix(.9,.34,bead);
  float sh=sunShadow(vSh),nv=clamp(dot(N,V),0.,1.),nk=clamp(dot(Nc,V),0.,1.);
  // curd hands light on: it goes round corners, bleeds down from the top and comes out again where the block is thin
  const vec3 w=vec3(.72,.60,.46),wi=1./((1.+w)*(1.+w));float thin=exp(-vK.x*6.),up=1.-.8*clamp(N.y,0.,1.);vec3 bl=exp(-vK.y*vec3(.80,1.05,1.45))*(.30*up),th=vec3(1.,.80,.52)*thin;
  float nl=dot(N,uKd),s=mix(1.,sh,smoothstep(-.10,.34,nl)),b1=clamp(dot(V,-uKd)*.6+.4,0.,1.);vec3 D=uKc*((clamp((nl+w)*wi,0.,1.)+bl*max(uKd.y,0.))*s+th*((.10+.55*b1*b1*b1)*mix(1.,sh,.5)));
  float fl=max(length(vLd),1e-3);vec3 L=vLd/fl,C=vLr*fl;float nf=dot(N,L),b2=clamp(dot(V,-L)*.6+.4,0.,1.);D+=C*(clamp((nf+w)*wi,0.,1.)+bl*max(L.y,0.)+th*(.10+.55*b2*b2*b2));
  vec3 S=uKc*(sh*max(nl,0.)*.032*hot(uKd,V,N,rough))+C*(max(nf,0.)*.032*hot(L,V,N,rough)),Sc=uKc*(sh*max(dot(Nc,uKd),0.)*.04*hot(uKd,V,Nc,cr))+C*(max(dot(Nc,L),0.)*.04*hot(L,V,Nc,cr));
  vec3 irr=textureLod(uCub,N,5.).rgb*uEI;vec3 T=alb*(D*.31831+irr*.95+vD+vec3(.13,.10,.066)*pow(1.-nv,2.5)+vSl*.30);
  // the eye gets used to the brightest thing in the room
  float oc=1.-tS.a*(1.-cut)*.16;T*=pow(max(dot(T,vec3(.2126,.7152,.0722)),.02)*1.18,-.40)*oc;
  vec3 rd=reflect(-V,Nc);float fz=.04+(f9-.04)*pow(1.-nk,5.);Sc+=textureLod(uCub,rd,cr*5.).rgb*(uEI*fz*.9)+vec3(.02,.019,.017)*vSl*bead;
  {highp vec3 A=vec3(0.,14.35,-28.),Q=vec3(0.,0.,27.),r=vW-A;highp float b=rd.z*27.,d=dot(vec3(rd),r),e2=27.*r.z,s0=clamp((e2-b*d)/max(729.-b*b,1e-3),0.,1.),q=max(dot(A+Q*s0-vW,vec3(rd)),0.);float x=length(vW+rd*q-A-Q*s0),w0=.35+min(q,60.)*cr*.55;Sc+=vec3(4.6,4.2,3.5)*(fz*exp(-min(x*x/(w0*w0),20.))*(.42/w0)*step(0.,rd.y));}
  vec3 c=(T${curd?'*(.62+.38*vK.w)':''}+S+irr*.02)*(1.-cc*fz)+Sc*cc;float f=fogDensity*dist;gl_FragColor=vec4(look(mix(fogColor,c,exp(-f*f))),1.);}`;
/** parts: the pieces of tofu-look.js that are the same here: how it wobbles, the lumps, the shared uniforms */
export function liteTofu({jel='',wob=false,curd=false,bump=1,un}){const m=new THREE.ShaderMaterial({name:curd?'curd':wob?'tofu':'tofu piece',uniforms:{...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),...LITE.u,...un},vertexShader:VERT(jel,wob,curd),fragmentShader:FRAG(curd,bump),fog:true});m.userData.looks=1;return m}
