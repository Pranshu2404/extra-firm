// The surfaces of the kitchen for phones: the same room as in room-mat.js, thought out again with a fifth of the work per pixel.
//   - the baked light of the props is put together at the corners of the triangles
//   - one look into the noise picture instead of three, chosen by what the thing is made of
//   - the wall of tiles is painted once into a picture when the game starts (bakeRoom), and so are the lit hood and the lamps under it
// Positions stay exact (highp), everything about colour and light is calculated in half precision, which these chips do twice as fast.
import * as THREE from 'three';
import D from './room-data.js';
import {PLANES,PLATES,HOODBARS} from './room-set.js';
import {LITE,LOOK_GL,SUN_GL} from './lite.js';
const f=x=>(+x).toFixed(5),top=D.top;

/* ---------- corners ---------- */
const plateUV=k=>{const p=PLATES[k],d=v=>v[0]*v[0]+v[1]*v[1]+v[2]*v[2],r=D.plates[k],i=v=>v.map(x=>f(x/d(v)));return`vL=vec2(${f(r[0])},${f(r[1])})+vec2(dot(vO-vec3(${p.o.map(f)}),vec3(${i(p.u)})),dot(vO-vec3(${p.o.map(f)}),vec3(${i(p.v)})))*vec2(${f(r[2])},${f(r[3])});`};
// what each kind of stuff is like: how the noise changes its colour (x+y*noise) and its roughness (z+w*noise); how bumpy it is and which noise it takes
const KINDS=[[1,0,.75,.6, .035,0],[1,0,.8,.5, .06,1],[.62,.8,.8,.45, .09,1],[1,0,1,0, .03,3],[.94,.05,1,0, .16,0],[.7,.7,.8,.4, .13,2],[1,0,.55,1.1, .05,0],[1.05,0,1,0, .03,0],[1,0,1,0, 0,8],[.86,.32,1,0, .10,2],[1.05,0,1,0, 0,0]];
const VERT=(plate='')=>`attribute vec4 col,mt;uniform mat4 uSh[16];
#ifdef USE_INSTANCING
attribute float ib,ish;
#endif
varying vec3 vW,vN,vO;varying vec2 vU;varying vec4 vC;varying float vS;
${plate?'varying vec2 vL;uniform mat4 uShM;varying vec3 vSh;':`attribute float bi;uniform sampler2D uLB;uniform vec3 uLK,uLT,uLH,uLF,uLS,uLU,uAmb;varying vec3 vE,vI;varying vec4 vP,vK;
uniform vec4 uKA[11];uniform vec2 uKB[11];`}
void main(){vec4 w=vec4(position,1.);vec3 n=normal,c=col.rgb;c*=c*(c*.305306+.682171)+.012523;float sh=mt.b*255.;
#ifdef USE_INSTANCING
w=instanceMatrix*w;n=mat3(instanceMatrix)*n;sh=ish;
#ifdef USE_INSTANCING_COLOR
c*=instanceColor;
#endif
#endif
vO=w.xyz;vU=uv;
${plate||`float ix=bi;
#ifdef USE_INSTANCING
ix+=ib;
#endif
int i=int(ix+.5);ivec2 q=ivec2(i&1023,i>>10);vec3 a=texelFetch(uLB,q,0).rgb,b=texelFetch(uLB,q+ivec2(0,${D.lite.rows}),0).rgb;a*=a*vec3(${top.slice(0,3).map(f)});b*=b*vec3(${top.slice(3).map(f)});
float hot=smoothstep(0.,.05,a.y);vec3 E=uLK*a.x+uLT*a.y*mix(vec3(1.,.86,.72),vec3(1.),hot)+uLH*a.z+uLF*b.x+mix(uLU,uLS,smoothstep(-9.6,-10.8,vO.x))*b.y*(1.+5.*step(11.4,vO.x)*step(-19.,vO.z))+uAmb*b.z;
int k=min(int(mt.g*255.+.5),10);float metal=mt.r,sat=metal*smoothstep(.10,.55,col.a)*.72,lit=clamp(dot(E,vec3(.2126,.7152,.0722))*2.4+.05,0.,1.35);
vE=E*(1.-metal)*.31831;vI=E*(.541*sat);vP=uKA[k];vK=vec4(uKB[k],(b.z*.88+.12)*(lit*.82+.18)*(1.-sat),metal);
if(k==2)vU=vec2(uv.x*.55,uv.y*.045);else if(k==1)vU=vec2(uv.y*.8,uv.x*.035);else if(k!=3)vU=uv*.37;`}
if(sh>12.5&&sh<13.5&&uSh[13][3].y==0.)sh=255.;vS=sh;if(sh<15.5){mat4 S=uSh[int(sh+.5)];w=S*w;n=mat3(S)*n;}
vW=w.xyz;vN=n;vC=vec4(c,col.a);${plate?'vSh=(uShM*(w+vec4(n*.03,0.))).xyz;':''}gl_Position=projectionMatrix*viewMatrix*w;}`;

/* ---------- pixels: what they all share ---------- */
const HEAD=`precision mediump float;varying highp vec3 vW;varying vec3 vN,vO;varying highp vec2 vU;varying vec4 vC;varying float vS;
uniform mediump sampler2D uDet;uniform mediump samplerCube uCub;uniform float uShat,uHeat,fogDensity;uniform vec3 fogColor;
${LOOK_GL}
vec2 dfg(float r,float nv){vec4 c=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a=min(c.x*c.x,exp2(-9.28*nv))*c.x+c.y;return vec2(-1.04,1.04)*a+c.zw;}
// what the walls of the room look like in that direction, seen from this very place
vec3 probe(vec3 P,vec3 R,float r){vec3 q=clamp(P,vec3(-13.6,-3.,-42.4),vec3(11.6,16.,9.)),i=1./(R+vec3(1e-3)),m=max((vec3(11.7,16.5,12.)-q)*i,(vec3(-14.,-9.,-42.6)-q)*i);return textureLod(uCub,q+R*min(min(m.x,m.y),m.z)-vec3(0.,4.2,-12.),r*5.).rgb;}
const vec3 PL[5]=vec3[5](${PLANES.map(([a,b,d])=>`vec3(${f(a)},${f(b)},${f(d)})`)});
// red light leaking round the shards, white-hot edges right after the cut
vec3 wound(vec3 alb){float d=1e3;for(int i=0;i<5;i++)d=min(d,abs(dot(vO.xy,PL[i].xy)-PL[i].z));return vec3(1.9,.20,.07)*exp(-d*42.)*(uHeat*2.6+.055)+alb*vec3(.85,.014,.010)*exp(-d*3.4)*uShat*(.16+uHeat*.7);}
void done(vec3 c,float dist){float g=fogDensity*dist;gl_FragColor=vec4(look(mix(fogColor,c,exp(-g*g))),1.);}
`;
const LM=k=>{const r=D.plates[k],h=[.5/D.atlas[0],.5/D.atlas[1]];return`varying highp vec2 vL;varying highp vec3 vSh;uniform mediump sampler2D uLM;uniform vec3 uLK,uLT,uLH,uLF,uLS,uLU,uAmb;
void baked(out vec3 a,out vec3 b){highp vec2 u=clamp(vL,vec2(${f(r[0]+h[0])},${f(r[1]+h[1])}),vec2(${f(r[0]+r[2]-h[0])},${f(r[1]+r[3]-h[1])}))*vec2(1.,.5);a=texture2D(uLM,u).rgb;b=texture2D(uLM,u+vec2(0.,.5)).rgb;a*=a*vec3(${top.slice(0,3).map(f)});b*=b*vec3(${top.slice(3).map(f)});}
vec3 irr(vec3 a,vec3 b,float sh){return uLK*(a.x*sh)+uLT*a.y*mix(vec3(1.,.86,.72),vec3(1.),smoothstep(0.,.05,a.y))+uLH*a.z+uLF*b.x+uLU*b.y+uAmb*b.z;}
${SUN_GL}
#define keyShadow() sunShadow(vSh)
`};
// what a flat, shiny thing sees: the tube on the ceiling, the lit wall with the hood over it, the chef in front of that
const MIRROR=`uniform vec3 uTubeR;uniform vec4 uChef;uniform float uCardI;uniform mediump sampler2D uCrd;
float win(float x,float a,float b,float w){return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));}
vec3 mirror(highp vec3 P,vec3 R,float k){vec3 c=vec3(.006,.005,.004)+vec3(.010,.008,.006)*smoothstep(.5,-.1,R.y);
  if(R.y>.004){highp float t=(14.28-P.y)/R.y;highp vec2 q=P.xz+R.xz*t;float w=k*t+.03;c+=uTubeR*(win(q.x,-.27,.27,w)*min(1.,.54/(w*1.1+.27))*win(q.y,-28.,-1.,w*1.6)*(1.-smoothstep(60.,140.,t)));}
  if(R.z<-.002){highp float t=(-39.-P.z)/R.z;highp vec2 q=P.xy+R.xy*t;float w=k*t;vec2 u=vec2((q.x+15.)/28.,(q.y+1.)/14.);float a=win(u.x,0.,1.,.02+w*.03)*win(u.y,0.,1.,.02+w*.05);
    if(a>.001){vec3 e=textureLod(uCrd,vec2(u.x,1.-u.y),clamp(log2(w*18.+1.),0.,7.)).rgb;e=e*e*8.*uCardI;highp float s=(-33.2-P.z)/R.z;vec2 g=P.xy+R.xy*s;g.x-=uChef.x;float b=k*s*1.2+.10;
      vec2 y=abs(vec2(g.x,g.y-4.7))-vec2(1.75+.5*smoothstep(3.,6.3,g.y),2.9),h=abs(vec2(g.x,g.y-9.9))-vec2(.80,1.75);float body=1.-smoothstep(-b,b,max(y.x,y.y)),head=1.-smoothstep(-b,b,max(h.x,h.y));vec3 ch=vec3(.42,.36,.29);
      e=mix(e,mix(vec3(.012,.012,.018),ch,smoothstep(1.6-b,1.6+b,g.y)),body*uChef.y);e=mix(e,mix(vec3(.20,.09,.05),ch,smoothstep(9.5-b,9.6+b,g.y)),head*uChef.y);c=mix(c,e,a);}}
  return c;}
`;

/* ---------- everything that stands and hangs in the kitchen ---------- */
const SOLID=HEAD+`varying vec3 vE,vI;varying vec4 vP,vK;uniform mediump sampler2D uLab;
void main(){highp vec3 e=cameraPosition-vW;highp float dist=length(e);vec3 V=e/dist,N=normalize(vN);if(!gl_FrontFacing&&dot(N,V)<0.)N=-N;
  vec3 alb=vC.rgb;vec4 d=texture2D(uDet,vU);float rough=vC.a,n=vK.y<.5?d.r:vK.y<1.5?d.g:d.b;
  if(vK.y>2.5&&vK.y<3.5)alb=texture2D(uLab,vU).rgb;else{alb*=vP.x+vP.y*n;rough=clamp(rough*(vP.z+vP.w*n),.07,1.);}
  N=normalize(N+(d.agr-.5)*vK.x);float nv=clamp(dot(N,V),.02,1.);vec3 R=normalize(mix(reflect(-V,N),N,rough*rough*.8));
  vec3 pr=probe(vW,R,rough)*vK.z+vI,f0=mix(vec3(.04),alb,vK.w);vec2 ab=dfg(rough,nv);vec3 c=alb*vE+pr*(f0*ab.x+ab.y);
  if(uShat>0.){if(vK.y>7.5){ // the raw inside of a cut wall
      float l=fract(vO.z*1.6+.1*d.r);alb=mix(vec3(.10,.075,.055),vec3(.26,.22,.18),smoothstep(.3,.7,d.g));alb*=mix(.55,1.,smoothstep(.02,.08,l)*smoothstep(1.,.9,l))*.42;float g=smoothstep(.35,.85,d.r),lip=exp(-abs(vO.z+42.9)*9.);
      c=alb*vE+(vec3(1.7,.16,.05)*uHeat*(g*.28+lip*1.1)+vec3(.030,.0008,.0006)*uShat*(.3+g+lip*1.5))*smoothstep(.85,.45,abs(N.z));}
    else if(vS<15.5)c+=wound(alb);}
  done(c,dist);}`;

/* ---------- brushed steel ---------- */
const PANEL=HEAD+MIRROR+`varying vec3 vE,vI;varying vec4 vP,vK;
void main(){highp vec3 e=cameraPosition-vW;highp float dist=length(e);vec3 V=e/dist,N=normalize(vN);if(!gl_FrontFacing&&dot(N,V)<0.)N=-N;
  float s=texture2D(uDet,vU*vec2(1.6875,.571)).g-.5,s2=texture2D(uDet,vU*vec2(.2875,.314)+vec2(.3,0.)).g-.5,nz=smoothstep(30.,8.,dist),rough=clamp(vC.a+.05*s*nz+.05*s2,.12,.8);N=normalize(N+vec3(0.,s*.012*nz+s2*.030,0.));
  vec3 alb=vC.rgb*(1.+.05*s*nz+.05*s2);float nv=clamp(dot(N,V),.02,1.);vec3 R=normalize(mix(reflect(-V,N),N,rough*rough*.8));
  vec3 pr=mix(probe(vW,R,min(1.,rough+.12)),mirror(vW,R,rough*rough*.75+.05),.62)*vK.z+vI;vec2 ab=dfg(rough,nv);vec3 c=alb*vE+pr*(alb*ab.x+ab.y);if(uShat>0.&&vS<15.5)c+=wound(alb);done(c,dist);}`;

/* ---------- glazed tiles: their colours and slopes come out of two pictures painted by bakeRoom ---------- */
const PER=[32*.30,4*1.16];
const TILE=k=>HEAD+LM(k)+`uniform mediump sampler2D uTa,uTb;varying highp vec2 vT;
void main(){highp vec3 e=cameraPosition-vW;highp float dist=length(e);vec3 V=e/dist,N=normalize(vN),a,b;baked(a,b);vec3 alb=texture2D(uTa,vT).rgb;alb*=alb*vC.rgb*2.2;vec4 t=texture2D(uTb,vT);float gr=t.a,rough=t.b;
  vec3 Nn=normalize(N+${k=='wall'?'vec3(1.,0.,0.)':'vec3(0.,0.,-1.)'}*((t.r-.5)*1.3)+vec3(0.,(t.g-.5)*.6,0.));float nv=clamp(dot(Nn,V),.02,1.);vec3 E=irr(a,b,1.);float ao=b.z,lit=clamp(dot(E,vec3(.2126,.7152,.0722))*2.2+.04,0.,1.3);
  vec3 pr=probe(vW,reflect(-V,Nn),rough)*((.25+.75*ao)*(lit*.88+.12)),Lh=normalize(vec3(0.,9.9-vO.y,3.2)),H=normalize(Lh+V);float gl=exp2(130.*(dot(Nn,H)-1.))*.88*gr;vec2 ab=dfg(rough,nv);
  vec3 c=alb*E*.31831+pr*(.045*ab.x+ab.y)+uLH*(a.z*gl);if(uShat>0.)c+=wound(alb);done(c,dist);}`;

/* ---------- pale stone ---------- */
const STONE=k=>HEAD+LM(k)+MIRROR+`
void main(){highp vec3 e=cameraPosition-vW;highp float dist=length(e);vec3 V=e/dist,N=normalize(vN),va,vb;baked(va,vb);highp vec2 p=vO.xz;vec4 a=texture2D(uDet,p*.11),b=texture2D(uDet,p*.53+.3),g=texture2D(uDet,p*1.9);
  vec3 alb=vC.rgb*(.90+.16*a.r+.07*(b.r-.5));alb=mix(alb,vec3(.33,.27,.20),smoothstep(.30,.22,g.b)*.18);alb=mix(alb,vec3(.86,.82,.75),smoothstep(.70,.80,g.b)*.17);alb*=mix(vec3(1.),vec3(.93,.885,.82),smoothstep(.52,.72,a.a));
  float rough=.26+.20*b.r;N=normalize(N+vec3(a.a-.5,0.,b.r-.5)*.02);vec3 E=irr(va,vb,N.y>.3?keyShadow():1.);float nv=clamp(dot(N,V),.02,1.);vec3 R=reflect(-V,N);R.y=abs(R.y);
  vec2 ab=dfg(rough,nv);done(alb*E*.31831+mirror(vW,R,rough*rough*1.15+.012)*(vb.z*vb.z*(.04*ab.x+ab.y)),dist);}`;

/* ---------- the cutting board ---------- */
const GLINT=`float glint(highp vec3 P,vec3 R,float w){if(R.y<.03)return 0.;highp vec2 q=P.xz+R.xz*((13.-P.y)/R.y);float z=mod(q.y+4.,12.)-6.;return win(q.x,-10.,-1.7,w)*win(z,-3.4,3.4,w)*(1.-smoothstep(38.,70.,-q.y));}
`;
// dry wood mirrors the room so softly that it is enough to know it at the corners of a grid (vPr, and vGl the window lights); only the wet patches look it up at every pixel
const BOARD_V=v=>v.replace('void main(){',MIRROR.replace('uniform mediump sampler2D uCrd','uniform mediump sampler2D uCrd;varying vec4 vPr').replace(/uniform (vec|float)/g,'uniform mediump $1')+GLINT+'void main(){').replace(/}$/,`{vec3 V=normalize(cameraPosition-vW),R=reflect(-V,vec3(0.,1.,0.));R.y=abs(R.y);vPr=vec4(mirror(vW,R,.182),glint(vW,R,1.5));}}`);
const BOARD=HEAD+LM('board')+MIRROR+GLINT+`uniform mediump sampler2D uBd,uWt;uniform highp vec4 uTof;uniform vec3 uTofS;varying highp vec2 vT;varying vec4 vPr;
float block(vec3 R,float k){highp float s=(uTof.z+uTofS.z-vW.z)/R.z;if(uTof.w<.5||R.z>-.01||s<0.)return 0.;highp vec3 h=vW+R*s-uTof.xyz;float w=k*s*.9+.02;return win(h.x,-uTofS.x,uTofS.x,w)*(1.-smoothstep(uTofS.y-w,uTofS.y+w,h.y));}
void main(){highp vec3 e=cameraPosition-vW;highp float dist=length(e);vec3 V=e/dist,N=normalize(vN),va,vb;baked(va,vb);
  vec3 col=texture2D(uBd,vT).rgb;vec4 m=texture2D(uWt,vT),d=texture2D(uDet,vec2(vO.x*2.6,vO.z*.10)),d2=texture2D(uDet,vO.xz*.42);float up=smoothstep(.75,.98,N.y),wet=smoothstep(.40,.62,m.r)*up,damp=m.g*up;
  vec3 alb=col*((1.+(d.g-.5)*.10)*(.72+.28*smoothstep(0.,.10,2.6-abs(vO.x))))*(1.-vec3(.03,.048,.066)*damp)*(1.-vec3(.03,.055,.08)*wet);
  float rough=mix(.43+.13*(d.g-.5)+.16*(m.b-.5)+.10*(d2.r-.5),.17,smoothstep(.12,.7,damp));
  vec3 Nd=normalize(N+vec3((.5-d.g)*.05,0.,(m.b-.5)*.03)*up),R=reflect(-V,Nd);R.y=abs(R.y);
  float sh=keyShadow(),nv=clamp(dot(Nd,V),.02,1.),ts=block(R,rough*rough*.95+.006);vec3 E=irr(va,vb,sh);
  // the soft shade where the block stands
  vec2 q=abs(vW.xz-uTof.xz)-uTofS.xz;float con=uTof.w*exp(-max(length(max(q,vec2(0.)))+min(max(q.x,q.y),0.),0.)*3.6)*.55,on=1.-.45*con,win_=(.25+.75*sh)*smoothstep(0.,.35,va.x);
  vec2 ab=dfg(rough,nv);const vec3 GL=vec3(1.,.91,.79);vec3 g=mix(vPr.rgb,vec3(.62,.52,.40),ts)*((.04*ab.x+ab.y)*on)+GL*((win_*vPr.w)*((1.-ts)*(.018+.030*damp)*up));
  // a film of water is a mirror of its own; where there is one, it is the one that counts
  if(wet>.004){vec3 Nw=normalize(N+vec3((d2.a-.5)*.030,0.,(d2.r-.5)*.030)*up),W=reflect(-V,Nw);W.y=abs(W.y);float tw=block(W,.02),F=1.-clamp(dot(Nw,V),.02,1.);F=.02+.98*F*F*F*F*F;
    g=mix(g,mix(mirror(vW,W,.02),vec3(.62,.52,.40),tw)*(F*.9*on)+GL*(win_*(1.-tw)*glint(vW,W,.40)*(.150+F*.6)),wet);}
  done(alb*E*(.31831*(1.-con)*(1.-.035*wet))+g,dist);}`;

/* ---------- water: rings and foam are worked out on a fine net of corners, which also say which two of the blocks are near ---------- */
const NB=9,WATER_V=`uniform vec4 uRip[8],uBlk[${NB}];uniform float uT;varying vec3 vW,vR;flat varying vec4 vA,vB;
void ring(vec4 r,vec2 p){float a=uT-r.z;if(r.w<=0.||a<=0.||a>=3.2)return;vec2 q=p-r.xy;float d=length(q),w=d-a*2.5,e=r.w*exp(-w*w*2.6-a*1.25)*1.1/(1.+d*.6);vR.xy+=q/max(d,.05)*(e*(8.*cos(w*8.)-5.2*w*sin(w*8.)));
  if(a<1.8&&r.w>.3){float k=.28+a*.75,f=(d-k)*5.;vR.z+=(exp(-f*f)+.8*exp(-d*d*7.)*exp(-a*2.))*exp(-a*1.7)*r.w*1.5;}}
void near(vec4 b,float z,inout vec2 q){float d=abs(b.y-z);if(d<q.x){q=vec2(d,q.x);vB=vA;vA=b;}else if(d<q.y){q.y=d;vB=b;}}
void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vR=vec3(0.);vA=vB=vec4(0.,99.,0.,0.);vec2 q=vec2(1e3);${Array.from({length:8},(_,i)=>`ring(uRip[${i}],w.xz);`).join('')}${Array.from({length:NB},(_,i)=>`near(uBlk[${i}],w.z,q);`).join('')}gl_Position=projectionMatrix*viewMatrix*w;}`;
const WATER=HEAD.replace('varying vec3 vN,vO;varying highp vec2 vU;varying vec4 vC;varying float vS;','varying vec3 vR;flat varying highp vec4 vA,vB;').replace(/const vec3 PL[\s\S]*?(?=void done)/,'')+`uniform mediump sampler2D uSlp;uniform highp float uT;uniform vec3 uLK;
const vec3 HB=vec3(.475,.40,.625);
float box(vec3 o,vec3 d,vec4 b,out vec3 n){float c=cos(b.z),s=sin(b.z);mat2 M=mat2(c,s,-s,c);vec3 p=o-b.xwy;p.xz=M*p.xz;vec3 r=d;r.xz=M*r.xz;r+=vec3(1e-3);vec3 m=1./r,k=abs(m)*HB,a=-m*p-k,e=-m*p+k;float tn=max(max(a.x,a.y),a.z),tf=min(min(e.x,e.y),e.z);if(tn>tf||tf<0.||tn<.001)return 1e3;n=-sign(r)*step(a.yzx,a.xyz)*step(a.zxy,a.xyz);n.xz=n.xz*M;return tn;}
float sun(float z){return smoothstep(5.,-9.,z)*.75+.25;}
void main(){highp vec3 e=cameraPosition-vW;highp float dist=length(e);vec3 I=-e/dist;highp vec2 p=vW.xz;
  vec4 s1=texture2D(uSlp,p*vec2(.21,.125)+vec2(uT*.020,uT*.068))-.5,s2=texture2D(uSlp,p*vec2(.26,.17)+vec2(-uT*.019,uT*.047)+.37)-.5;float amp=.030*smoothstep(60.,8.,dist)+.012;
  vec3 N=normalize(vec3((s1.xy*vec2(.21,.125)*8.5+s2.zw*vec2(.26,.17)*3.)*amp*3.-vR.xy*amp,1.).xzy);
  vec3 T=refract(I,N,.752),R=reflect(I,N);R.y=abs(R.y);
  // through the surface: the floor of the trough, its wall, or one of the blocks
  float t=2.37/max(-T.y,.02),k=0.,tx=(T.x>0.?-2.97-vW.x:-5.79-vW.x)/(abs(T.x)<1e-3?1e-3:T.x);vec3 n=vec3(0.,1.,0.),bn;if(tx<t){t=tx;n=vec3(-sign(T.x),0.,0.);k=1.;}
  float q=box(vW,T,vA,bn);if(q<t){t=q;n=bn;k=2.;}q=box(vW,T,vB,bn);if(q<t){t=q;n=bn;k=2.;}
  vec3 b=vW+T*t;float dp=max(0.,-.78-b.y);vec2 ca=abs(b.xz+vec2(-.22,.40)*(b.y+3.15)*-.4-vA.xy),cb=abs(b.xz+vec2(-.22,.40)*(b.y+3.15)*-.4-vB.xy);float occ=k<1.5?1.-.55*max(smoothstep(1.15,.35,length(ca*vec2(1.05,.85))),smoothstep(1.15,.35,length(cb*vec2(1.05,.85)))):1.;
  vec4 st=texture2D(uDet,b.xz*.23);vec3 alb=k<.5?vec3(.115,.105,.085)*(.75+.5*st.a)*(.8+.4*st.r):k<1.5?vec3(.16,.15,.125)*(.75+.5*st.r):vec3(.56,.53,.46);
  float nl=k<.5?1.:k<1.5?.34:max(.18,dot(n,vec3(-.1886,.8487,.3395)));vec3 E=(uLK*.95*nl+vec3(.16,.13,.10))*(sun(b.z)*occ);if(k<1.5)E*=smoothstep(-.02,.30,min(b.x+5.80,-2.95-b.x)+(k>.5?.35:0.))*.7+.3;
  vec3 c=alb*E*(.31831*1.35)*exp(-(t+dp)*vec3(.30,.17,.21))+vec3(.0045,.0062,.0048)*(1.-exp(-t*.5));
  float nv=clamp(-dot(I,N),0.,1.),F=1.-nv;F=(.02+.98*F*F*F*F*F)*1.1;c=mix(c,min(probe(vW,R,.06),vec3(1.1,.95,.75)),clamp(F,0.,1.));
  // a bright lip where water climbs the blocks and the wall, foam where something fell in
  vec2 a=abs(p-vA.xy)-vec2(.5,.62),d=abs(p-vB.xy)-vec2(.5,.62);float near=min(length(max(a,vec2(0.))),length(max(d,vec2(0.))));c+=vec3(.10,.088,.070)*((exp(-near*16.)*.30+exp(-min(vW.x+5.80,-2.96-vW.x)*18.)*.22)*sun(vW.z));
  if(vR.z>.004)c=mix(c,vec3(.50,.45,.36),clamp(smoothstep(.40,.62,texture2D(uDet,p*1.7+uT*.1).b)*vR.z,0.,.85));done(c,dist);}`;

/* ---------- put together ---------- */
const own={uKA:{value:KINDS.map(k=>new THREE.Vector4(...k.slice(0,4)))},uKB:{value:KINDS.map(k=>new THREE.Vector2(...k.slice(4)))},uSlp:{value:null},uTa:{value:null},uTb:{value:null},uCrd:{value:null}};
/** U: the uniforms every surface of the kitchen shares (room-mat.js) */
export const liteRoom=U=>{const make=(name,vs,fs)=>{const m=new THREE.ShaderMaterial({name,uniforms:{...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),...U,...own},vertexShader:vs,fragmentShader:fs,fog:true});m.userData.looks=1;return m},tile=(k,uv)=>make('tiles-'+k,VERT(plateUV(k)+`vT=${uv}/vec2(${PER.map(f)});`).replace('varying vec2 vL;','varying vec2 vL,vT;'),TILE(k));
  return{solid:()=>make('solid',VERT(),SOLID),panel:()=>make('panel',VERT().replace('if(k==2)','vU=vec2(uv.y*.8,uv.x*.035);if(k==2)').replace('else if(k!=3)','else if(k==77)'),PANEL),
    tiles:k=>k=='wall'?tile(k,'vec2(vO.x,vO.y+.34)'):tile(k,'vec2(-vO.z,vO.y+.2)'),stone:k=>make('stone-'+k,VERT(plateUV(k)),STONE(k)),
    water:un=>{const m=make('water',WATER_V,WATER);Object.assign(m.uniforms,un);return m},
    board:()=>make('board',BOARD_V(VERT(plateUV('board')+'vT=vec2((vO.x+2.6)/5.2,(4.-vO.z)/34.);').replace('varying vec2 vL;','varying vec2 vL,vT;')),BOARD)}};

/** paints the tiles and the lit wall with its lamps, once. tex: the pictures of room-mat.js, det: the noise */
export function bakeRoom(R,tex,det,key){const paint=(w,h,fs,un,wrap,an=1)=>LITE.paint(R,w,h,fs,un,{wrap,an});
  const T=o=>`uniform sampler2D uDet;float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  void main(){vec2 p=u*vec2(${PER.map(f)}),sz=vec2(.30,1.16),q=p/sz,id=floor(q),g=(fract(q)-.5)*sz;float r1=h21(id+3.),r2=h21(id+17.3),r3=h21(id+41.7);vec2 e=sz*.5-abs(g);float ed=min(e.x,e.y),gr=smoothstep(.001,.024,ed);
    vec2 bv=vec2(smoothstep(.075,.012,e.x)*sign(g.x),smoothstep(.075,.012,e.y)*sign(g.y));vec4 d=texture2D(uDet,(g+sz*.5)*.21+r1*3.),w=texture2D(uDet,(g+sz*.5)*vec2(.9,.33)+r2*5.);${o}}`;
  own.uTa.value=paint(1024,512,T(`vec3 a=mix(vec3(.66,.70,.62),vec3(1.38,1.30,1.12),r1*.65+.35*d.r);a=mix(a,vec3(1.1,.72,.55),.42*smoothstep(.72,.98,r2));a*=mix(1.,.62,smoothstep(.10,.0,ed));a=mix(vec3(.25,.22,.26),a,gr);gl_FragColor=vec4(sqrt(a/2.2),1.);`),{uDet:{value:det}},THREE.RepeatWrapping,2);
  own.uTb.value=paint(1024,512,T(`float x=((r2-.5)*.055+bv.x*.55+(w.r-.5)*.10)*gr,y=((r3-.5)*.06+bv.y*.20+(w.a-.5)*.10)*gr;gl_FragColor=vec4(x/1.3+.5,y/.6+.5,mix(.75,.13+.14*d.r,gr),gr);`),{uDet:{value:det}},THREE.RepeatWrapping,2);
  // how steep the noise is: .xy of the clouds, .zw of the cells
  own.uSlp.value=paint(256,256,`uniform sampler2D t;void main(){float e=1./256.;vec4 a=texture2D(t,u),x=texture2D(t,u+vec2(e,0.)),y=texture2D(t,u+vec2(0.,e));gl_FragColor=clamp(vec4(a.r-x.r,a.r-y.r,a.a-x.a,a.a-y.a)*7.5+.5,0.,1.);}`,{t:{value:det}},THREE.RepeatWrapping,2);
  own.uCrd.value=paint(512,256,`uniform sampler2D t;float win(float x,float a,float b,float w){return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));}void main(){vec3 e=texture2D(t,vec2(u.x,u.y)).rgb;e=e*e*8.;float x=u.x*28.-15.,y=(1.-u.y)*14.-1.,b=0.;${HOODBARS.map(([a,b])=>`b+=win(x,${f(a)},${f(b)},.12);`).join('')}
    e+=vec3(2.9,2.35,1.7)/1.5*b*win(y,9.25,10.55,.10)*(1.-smoothstep(0.,1.,abs(y-9.9))*.35);gl_FragColor=vec4(sqrt(min(e/8.,vec3(1.))),1.);}`,{t:{value:tex.card}},THREE.ClampToEdgeWrapping);
  key.updateMatrixWorld();key.target.updateMatrixWorld();key.shadow.updateMatrices(key)}
