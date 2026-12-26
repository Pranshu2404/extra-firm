// Julien's shrine, how it looks: one mesh whose light was worked out beforehand (room-shrine-set.js), a burning sky, a wheel of sixteen knives behind the
// giant's head, eyes that follow the block, and a handful of flames. It costs less than the wall it stands in for.
import * as THREE from 'three';
import {rng} from './room-kit.js';
import {GOD} from './room-shrine-set.js';
import {U} from './room-mat.js';
const {PI,sin,cos,min,max}=Math;

/* ---------- how it is drawn ---------- */
const HEAD=`uniform float uT,uLit,uWake,uFire,uBeat,uBolt,uQ;uniform sampler2D uDet;
float fb(vec2 p){float v=.55*texture2D(uDet,p).r+.30*texture2D(uDet,p*2.13+.17).r;return uQ>.5?v+.15*texture2D(uDet,p*4.7+.41).a:v+.075;}
vec3 sky(){return mix(vec3(.085,.010,.008),vec3(2.1,.46,.085),uFire)*(1.+.25*uBeat);}
const vec3 EM=vec3(.10,1.25,.60);
`;
const VS=`attribute vec4 c,m;attribute vec3 e;varying vec3 vW,vN,vE,vO;varying vec4 vC,vM;varying vec2 vU;
void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vO=position;vN=mat3(modelMatrix)*normal;vC=c;vM=m;vE=e;vU=uv;gl_Position=projectionMatrix*viewMatrix*w;}`;
const FS=HEAD+`varying vec3 vW,vN,vE,vO;varying vec4 vC,vM;varying vec2 vU;uniform float uFar;uniform vec3 uEye;
void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);float k=floor(vM.y*255.+.5),rough=vC.a,metal=vM.x,wet=0.,thr=0.;vec3 a=vC.rgb*vC.rgb;
  vec2 q=abs(N.z)>.6?vW.xy:abs(N.y)>.6?vW.xz:vW.zy;vec4 d=texture2D(uDet,q*.047),g=texture2D(uDet,vU*vec2(.55,.035));
  if(k==2.)a*=.45+1.1*g.g;else if(k==5.)a*=(.55+.9*d.r)*mix(1.,.16,step(vW.y,-8.05)*step(.9,N.y));else if(k==4.)a*=.45+1.1*texture2D(uDet,vU*vec2(.3,1.9)).g;else if(k==9.){float l=fract(dot(vU,vec2(.0,1.4))+g.r*.6);a*=.45+.9*l*texture2D(uDet,vU*vec2(.9,.12)).r;}else if(k==0.)a*=.75+.5*d.r;
  else if(k==8.)thr=1.;
  else if(k==11.){float n=fb(vO.xy*.11+vO.z*.05),v=smoothstep(.035,.0,abs(texture2D(uDet,vO.xy*vec2(.10,.045)+.3).r-.5));a*=(.42+.95*n)*mix(vec3(1.),vec3(.45,.40,.42),v*.55);a*=mix(1.,.55,smoothstep(.62,.40,n));}
  else if(k==18.){float n=fb(vO.xy*vec2(.05,.028)+3.);a*=.30+.75*n;float st=smoothstep(.10,-.02,vM.w-.30*fb(vec2(vO.x*.10,.3))-.05*sin(vO.x*3.));a=mix(a,vec3(.13,.006,.005),st*.92);}
  else if(k==19.)a*=.5+.8*fb(vO.xy*.09);
  else if(k==12.)a*=.30+.9*texture2D(uDet,vU*vec2(.22,.05)).r;
  else if(k==13.){a*=.55+.9*d.r;float wx=vW.x+3.2*(texture2D(uDet,vec2(.2,vW.z*.016)).r-.5)+1.2*(texture2D(uDet,vec2(vW.x*.05,vW.z*.05)).r-.5),w=texture2D(uDet,vec2(wx*.042,.35)).r*.7+texture2D(uDet,vec2(wx*.10,vW.z*.020+.1)).r*.3;wet=smoothstep(.40,.47,w+.20*(1.-abs(wx)/9.5));}
  else if(k==14.){float y=vM.w,x=vU.x;float i=smoothstep(.54,.60,texture2D(uDet,vec2(vU.x*.31+floor(vC.r*9.),vU.y*.24)).g)*step(.12,y)*step(y,.9);a=mix(a*(.6+.6*d.r),vec3(.28,.010,.008),i*.95);thr=.5;}
  float slow=vE.y>=0.?smoothstep(vE.y-.30,vE.y+.18,uLit):smoothstep(vE.y+.985,vE.y+1.015,uLit),fl=.86+.14*sin(uT*9.+vW.x*3.)*sin(uT*13.7+vW.z);
  if(k==15.||k==16.){float h=k==15.?vM.w:(1.-vM.w)*.34;float e=.22+.62*fb(vec2(vO.x*.030,.2))+.42*max(0.,texture2D(uDet,vec2(vO.x*.17,.6)).r-.5);wet=smoothstep(.03,-.015,h-e+.16);}
  if(k==17.)wet=1.;
  if(wet>0.){vec3 r=vec3(.30,.0075,.006)*(.45+1.0*d.r);a=mix(a,r,wet);rough=mix(rough,.10,wet);if(k<17.&&k>14.)metal=mix(metal,0.,wet);float w=texture2D(uDet,vW.xy*vec2(.12,.035)+vec2(0.,uT*.030)).r-.5;N=normalize(N+vec3(w*.45,.0,0.)*wet);}
  float back=clamp(-N.z*.75+.25,0.,1.),up=N.y*.5+.5,nv=min(1.,abs(dot(N,V))),rim=pow(1.-nv,3.);vec3 S=sky()+vec3(1.7,1.5,2.0)*uBolt*(.3+.7*back),gr=EM*(.55+.45*uFire+.5*uBeat)*slow*fl;
  if(k==13.||k==3.)gr*=.40;vec3 L=S*(.030+.10*up*up+.42*back)+S*rim*.30+vec3(2.2,.55,.10)*vE.z*uFire*.34*(.9+.1*sin(uT*7.+vW.x))+gr*vE.x*.85+vec3(.012,.010,.014);L+=(S*.34+gr*vE.x*.5)*thr;
  if(k==11.)L+=vec3(.150,.185,.170)*(.35+.65*uFire)*(.45+.55*up);vec3 c=a*(1.-.8*metal)*L;
  if(metal>.5||k==0.||wet>0.){vec3 R=reflect(-V,N);float h=R.y,b=smoothstep(-.35,.10,h)*smoothstep(1.,.10,h),away=smoothstep(.25,-.65,R.z);
    vec3 en=S*b*(.05+1.15*away)+gr*(.05+.30*smoothstep(.1,-.5,h))*vE.x+S*min(vE.z,1.2)*.022*smoothstep(.3,-.5,h);
    if(k==1.||k>14.){float l=smoothstep(-.9,.9,R.x*.8+h*.9+.25*(texture2D(uDet,vec2(vU.y*.05,vU.x*.012)).r-.5)),y=smoothstep(13.,-7.,vW.y);en+=mix(vec3(.008,.011,.016),vec3(.120,.138,.172),l*l)*(.6+.5*uFire*step(14.,k))*(1.-.6*y)+vec3(1.0,.15,.02)*uFire*.10*y*y*y*(.25+.75*l);if(k>14.)en+=vec3(.9,.17,.03)*uFire*.20*smoothstep(.2,-.6,h)+vec3(.05,.055,.07)*uFire*l;}
    float F=metal>.5?1.:.045+.6*pow(1.-nv,4.);if(k==1.)c=vec3(0.);c+=mix(vec3(1.),a*1.15,metal)*en*F*(1.15-rough);
    if(wet>0.){c+=vec3(.16,.0035,.003)*wet*(.15+.85*uFire)*(.4+.6*up);float sp=pow(max(0.,1.-abs(R.y-.12)*2.2),14.)*.8+pow(max(0.,1.-abs(R.x*.7+R.y)*1.6),20.);c+=(S*.10+gr*.05+vec3(.05))*sp*wet;}}
  if(k==15.){vec2 o=vO.xy-vec2(${(-18.5+4.6).toFixed(2)},${(GOD.edge+4.9*.60).toFixed(2)});float r=length(o),b=max(abs(o.x),abs(o.y)),m=max(smoothstep(.16,.08,abs(r-1.25)),smoothstep(.50,.42,b)),h2=max(smoothstep(.16,.08,abs(length(o+vec2(.05,.07))-1.25)),smoothstep(.50,.42,max(abs(o.x+.05),abs(o.y+.07))));c=mix(c,vec3(.006,.004,.004),m*.85)+S*.22*max(0.,h2-m)*(.3+.7*uFire);}
  if(k==7.||k==16.){float e=clamp(vM.w,0.,1.),dry=1.-.75*wet;c*=.16+.34*e+wet*.5;c+=mix(vec3(.02,.42,.22)*slow,vec3(4.2,1.45,.36),uFire)*(pow(e,7.)*1.5+.10*e)*(.55+.45*texture2D(uDet,vec2(vU.x*.05-uT*.03,.3)).r)*(1.+1.3*uBeat)*dry;}
  if(k==6.){float w=.62+.38*fb(vW.xy*.035+vec2(0.,-uT*.05)),z=vM.w;c=mix(vec3(.004,.010,.007),mix(vec3(.05,.95,.45),vec3(.55,2.1,1.05),z*w),slow)*w*(.75+.55*uFire+.8*uBeat)*fl*mix(1.,z*z*1.5,step(.99,z));}
  if(k==19.){vec3 F=vec3(0.);for(int i=0;i<2;i++){vec3 l=vec3(i==0?-2.35:2.35,uEye.y,uEye.z+1.6)-vec3(vO.x,vO.y,vO.z);float d2=dot(l,l);F+=EM*max(0.,dot(N,normalize(l))*.8+.2)/(1.+d2*.55);}c=a*(F*uWake*1.1*(1.+uBeat)*2.3+S*(.012+.05*rim+.05*up*up)+vec3(1.3,.26,.04)*uFire*.05*clamp(-N.y+.4,0.,1.));}
  if(k==10.){ // nothing but a shape: black, with the fire behind it eating at its edge
    float n=fb(vW.xy*.021+vec2(uT*.004,-uT*.012)),r=pow(1.-nv,1.7);c=vec3(.0045,.0018,.0022)*(1.+2.*uFire)+S*r*r*(.10+.55*n)*(.25+.75*uFire)+S*.030*n*uFire*smoothstep(-.2,.9,N.y)+vec3(.02,.30,.15)*uLit*.05*r;}
  // smoke between here and there: far things take the colour of the sky
  float D=length(vW-cameraPosition),f=1.-exp(-max(D-36.,0.)*uFar);f*=.62+.38*smoothstep(26.,2.,vW.y);f*=mix(1.,.35,step(vW.y,-8.05));float s2=fb(vW.xy*.012+vec2(uT*.006,-uT*.018));if(k==10.||k==19.)f*=.14;if(k==18.)f*=.40;c=mix(c,S*(.10+.50*s2*s2),clamp(f*(.45+.9*s2),0.,.9));
  gl_FragColor=vec4(c,1.);}`;
/** the halo: the same knife many times; how many are there grows with the knives he sends out */
const WHEEL=`attribute vec4 c,m;attribute float k;varying vec3 vW,vN,vE,vO;varying vec4 vC,vM;varying vec2 vU;uniform float uN,uTurn,uR;uniform vec3 uC;
void main(){float a=(k+.5/16.)*6.2831853+uTurn,on=clamp(uN*16.-k*16.,0.,1.),s=on*on*(3.-2.*on);vec3 p=position;p.x+=uR+5.6+(1.-s)*10.;p.y-=1.65;mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));vec3 q=vec3(R*p.xy,p.z);q*=step(.001,on);vW=q+uC;vO=position;vN=vec3(R*normal.xy,normal.z);vC=c;vM=m;vE=vec3(.10,.2,.45);vU=uv;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;
const SKY=HEAD+`varying vec3 w;uniform vec3 uC;uniform float uR,uTurn;
void main(){vec2 p=w.xy*.0046;float t=uT;vec2 q=vec2(fb(p*.9+vec2(t*.003,-t*.007)),fb(p.yx*.8+vec2(.3-t*.004,t*.003)))-.5;
  float n=fb(p*1.05+q*.26+vec2(t*.002,-t*.014)),n2=fb(w.xy*vec2(.0125,.0042)+q*.10+vec2(0.,-t*.034)),m=fb(p*vec2(.46,.66)+q*.34+vec2(t*.005,-t*.019)+.5),m2=fb(p*vec2(1.7,1.3)+q*.2+vec2(t*.008,-t*.030)+.2),y=(w.y+12.)/118.;
  float e=.98-y*1.05+(n-.48)*1.5+(n2-.48)*1.15*(1.-.6*y)-.20*smoothstep(30.,140.,abs(w.x));
  vec3 c=mix(vec3(.010,.003,.004),vec3(.16,.012,.008),smoothstep(-.10,.36,e));c=mix(c,vec3(.95,.135,.020),smoothstep(.30,.88,e));c=mix(c,vec3(2.4,.74,.13),smoothstep(.84,1.34,e));
  float s=smoothstep(.42,.66,m*.80+m2*.20);c*=1.-.88*s;c+=vec3(.42,.055,.010)*s*(1.-s)*1.5*smoothstep(1.1,.1,y);c+=vec3(.55,.50,.75)*uBolt*(.25+1.3*pow(1.-abs(m-.5)*2.,3.));
  c*=mix(.055,1.,uFire)*(1.+.30*uBeat);
  // the halo behind its head: a burning disc with a green rim, brightest round the hat
  vec2 o=w.xy-uC.xy;float r=length(o)/uR,an=atan(o.y,o.x),pw=.30*uLit+.85*uFire;
  float cor=exp(-max(r-1.,0.)*4.2)*(.55+1.8*pow(fb(vec2(an*.55+uT*.01,r*.35-uT*.03)),2.));c+=(vec3(.10,.95,.50)*.50+vec3(1.2,.36,.07)*.7*uFire)*cor*pw*smoothstep(.96,1.03,r)*(1.+uBeat);
  float disc=smoothstep(1.02,.985,r),z=fb(o*.013+vec2(0.,-uT*.012));vec3 sun=mix(vec3(.010,.050,.030)*uLit,vec3(2.1,.52,.075)*(.35+1.1*z*z*2.)*(.55+.45*r),uFire)*(1.+.5*uBeat);c=mix(c,sun,disc*min(1.,uLit*2.+uFire)*.95);
  float line=exp(-pow((r-1.)*56.,2.));c+=vec3(.55,2.7,1.45)*line*pw*(1.1+1.6*uBeat);
  gl_FragColor=vec4(c,1.);}`;
const FLAME=HEAD+`varying vec2 vU;varying float vS;
void main(){vec2 p=vU;float t=uT*.55+vS*7.,y=p.y;float a=texture2D(uDet,vec2(p.x*.10+vS,y*.16-t*.34)).r-.5,b=texture2D(uDet,vec2(p.x*.26-vS,y*.42-t*.72)).r-.5,c2=texture2D(uDet,vec2(p.x*.6+vS,y*.9-t*1.3)).a-.5;
  float x=p.x+(a*1.9+b*1.0)*y*1.15+c2*.22*y;float w=(1.-y)*(.55+.45*smoothstep(0.,.25,y))*(.75+.5*b);float f=smoothstep(w,w*.05,abs(x))*smoothstep(1.,.55,y+b*.5)*smoothstep(0.,.06,y);f*=.7+1.1*max(0.,b+c2*.6+.35);
  vec3 c=mix(vec3(.55,.034,.005),vec3(1.7,.31,.032),smoothstep(.10,.70,f));c=mix(c,vec3(3.0,1.20,.25),smoothstep(.80,1.35,f*(1.25-y*.9)));
  gl_FragColor=vec4(c*f*uFire*(1.+.5*uBeat),0.);}`;
/** eyes in the dark: almonds of light that open one pair after the other, blink, and never let go of the block */
const EYEV=`attribute vec4 a;attribute vec2 b;varying vec2 u;varying float k,q;void main(){u=position.xy;k=a.w;q=b.x;vec3 p=a.xyz+vec3(position.xy*b.y*vec2(1.,.72),0.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const EYE=HEAD+`varying vec2 u;varying float k,q;uniform vec2 uLook;uniform float uBig;
void main(){float on=uBig>.5?uWake:uBig>0.?smoothstep(.3,1.,uWake):smoothstep(k-.01,k+.05,uLit),bl=smoothstep(.0,.05,abs(fract(uT*(.11+.09*q)+q*7.)-.5)-.008)*on;if(uBig>0.)bl=on;vec2 p=u;if(uBig>.5)p.y+=.30*p.x-.05; // the corners at the nose hang low
  float lid=(1.-p.x*p.x)*bl,top=lid*(uBig>.5?.62:.86),bot=lid*(uBig>.5?.70:.80),v=p.y>0.?top-p.y:bot+p.y;if(v<.0||bl<.02)discard;
  vec2 o=u-uLook*vec2(.36,.20);float r=length(o),R=uBig>.5?.60:.56,iris=smoothstep(R,R-.05,r),s=max(abs(o.x),abs(o.y)*1.02),pu=smoothstep(.225,.175,s);
  float rays=.45+1.1*texture2D(uDet,vec2(atan(o.y,o.x)*.9,r*.12+q)).r,vein=smoothstep(.03,.0,abs(texture2D(uDet,u*vec2(.16,.24)+q).r-.5));
  vec3 white=mix(vec3(.07,.22,.13),vec3(.34,.018,.012),.35+.65*uFire)*(.30+.70*lid)*(1.+1.2*vein),ir=mix(vec3(.10,1.9,.85),vec3(1.5,3.6,1.5),smoothstep(R,.18,r))*rays;ir*=1.-.75*smoothstep(R-.12,R-.02,r);
  vec3 c=mix(white,ir,iris)*(1.-pu*.99);c*=smoothstep(0.,.13,v)*(1.+.9*uBeat)*(.8+.5*uFire)*mix(1.,1.7,step(.5,uBig));gl_FragColor=vec4(c,1.);}`;

const geo=g=>{const o=new THREE.BufferGeometry(),A=(n,a,s,z)=>o.setAttribute(n,new THREE.BufferAttribute(a,s,z));A('position',g.p,3);A('normal',g.n,3,true);A('uv',g.u,2);A('c',g.c,4,true);A('m',g.m,4,true);if(g.e)A('e',g.e,3);o.setIndex(new THREE.BufferAttribute(g.i,1));return o};
const card=()=>{const g=new THREE.InstancedBufferGeometry();g.setIndex([0,1,2,0,2,3]);g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));return g};
/** S: from shapes() in room-shrine-set.js. set(): lit 0..1 how many lanterns burn, wake 0..1 how far its eyes are open, fire 0..1 the sky, beat, bolt 0..1 lightning, low: how far the giant has leant down, look: where the block is, -1..1 */
export function buildShrine(S){const g=new THREE.Group(),u={uT:U.uT,uDet:U.uDet,uQ:U.uQ,uLit:{value:0},uWake:{value:0},uFire:{value:0},uBeat:{value:0},uBolt:{value:0},uFar:{value:.0105},uEye:{value:new THREE.Vector3(GOD.x,GOD.y-.1,GOD.z+5.6)},uC:{value:new THREE.Vector3(0,45,-132)},uR:{value:27},uTurn:{value:0},uN:{value:0},uLook:{value:new THREE.Vector2()},uBig:{value:0}};
  const mk=(name,vs,fs,p={},x={})=>new THREE.ShaderMaterial({name,uniforms:{...u,...x},vertexShader:vs,fragmentShader:fs,...p}),stuff=mk('shrine',VS,FS);
  const main=new THREE.Mesh(geo(S.main),stuff),god=new THREE.Group(),body=new THREE.Mesh(geo(S.body),stuff),hands=new THREE.Mesh(geo(S.hands),stuff),far=new THREE.Mesh(new THREE.PlaneGeometry(420,230),mk('shrine sky','varying vec3 w;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',SKY,{depthWrite:false}));far.position.set(0,46,-134);
  const wg=geo(S.blade),ig=new THREE.InstancedBufferGeometry();ig.index=wg.index;for(const k in wg.attributes)ig.setAttribute(k,wg.attributes[k]);ig.setAttribute('k',new THREE.InstancedBufferAttribute(Float32Array.from({length:16},(_,i)=>i/16),1));ig.instanceCount=16;const wheel=new THREE.Mesh(ig,mk('shrine wheel',WHEEL,FS));
  const Q=[],r=rng(9);for(const s of[-1,1]){for(const[x,y,z,w,h]of[[25,-8,-64,9,17],[32,-8,-67,12,23],[40,-8,-70,14,26],[22,-8,-74,9,18],[49,-8,-76,17,32],[38,-4,-98,20,42],[21,2,-102,16,38]])Q.push([s*x,y,z,w*(.9+.2*r()),h*(.9+.2*r()),r()])}
  const inst=(n,a,k)=>new THREE.InstancedBufferAttribute(new Float32Array(a),k),fg=card();fg.setAttribute('a',inst(0,Q.flatMap(q=>[q[0],q[1],q[2],q[5]]),4));fg.setAttribute('b',inst(0,Q.flatMap(q=>[q[3],q[4]]),2));fg.instanceCount=Q.length;
  const add={transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor},fire=new THREE.Mesh(fg,mk('shrine fire','attribute vec4 a;attribute vec2 b;varying vec2 vU;varying float vS;void main(){vU=vec2(position.x,position.y*.5+.5);vS=a.w;gl_Position=projectionMatrix*viewMatrix*vec4(a.xyz+vec3(position.x*b.x,vU.y*b.y,0.),1.);}',FLAME,add));
  // the last blow is seen from the side: the same sky and the same fires stand there as well, for as long as that takes
  const side=new THREE.Group(),sky2=new THREE.Mesh(new THREE.PlaneGeometry(230,170),mk('shrine side sky','varying vec3 w;void main(){vec4 q=modelMatrix*vec4(position,1.);w=vec3(q.z+112.,q.y-6.,0.);gl_Position=projectionMatrix*viewMatrix*q;}',SKY,{depthWrite:false}));sky2.position.set(-88,40,-22);sky2.rotation.y=PI/2;
  const Q2=[];for(let i=0;i<9;i++)Q2.push([-30-9*(i%3)-4*r(),-10,12-i*8.5+4*(r()-.5),13+7*r(),20+16*r()+(i%3)*5,r()]);const sg=card();sg.setAttribute('a',inst(0,Q2.flatMap(q=>[q[0],q[1],q[2],q[5]]),4));sg.setAttribute('b',inst(0,Q2.flatMap(q=>[q[3],q[4]]),2));sg.instanceCount=Q2.length;
  const fire2=new THREE.Mesh(sg,mk('shrine side fire','attribute vec4 a;attribute vec2 b;varying vec2 vU;varying float vS;void main(){vU=vec2(position.x,position.y*.5+.5);vS=a.w;gl_Position=projectionMatrix*viewMatrix*vec4(a.xyz+vec3(0.,vU.y*b.y,position.x*b.x),1.);}',FLAME,{...add,side:THREE.DoubleSide}));side.add(sky2,fire2);side.visible=false;
  const E=S.eyes,ne=E.length/6,eg=card();eg.setAttribute('a',inst(0,Array.from({length:ne},(_,i)=>[E[i*6],E[i*6+1],E[i*6+2],E[i*6+4]]).flat(),4));eg.setAttribute('b',inst(0,Array.from({length:ne},(_,i)=>[E[i*6+5],E[i*6+3]]).flat(),2));eg.instanceCount=ne;const eyes=new THREE.Mesh(eg,mk('shrine eyes',EYEV,EYE,{side:THREE.DoubleSide}));
  // its own two, under the brim
  const bg=card();bg.setAttribute('a',inst(0,[-2.35,0,6.1,.78,2.35,0,6.1,.78],4));bg.setAttribute('b',inst(0,[.2,1.62,.2,1.62],2));bg.instanceCount=2;const big=new THREE.Mesh(bg,mk('shrine eyes big',EYEV.replace('viewMatrix*vec4(p,1.)','viewMatrix*modelMatrix*vec4(p,1.)').replace('u=position.xy;','u=position.xy*vec2(-sign(a.x),1.);'),EYE,{side:THREE.DoubleSide},{uBig:{value:1}}));big.position.set(GOD.x,GOD.y-.1,GOD.z);
  const lamp=[0,1].map(i=>{const n=14,q=new THREE.PlaneGeometry(2,2,n,6),m=new THREE.Mesh(q,mk('shrine eyes lamp',`varying vec2 u;varying float k,q;uniform float uQ;void main(){u=position.xy;k=.80;q=uQ;float a=u.x*.68,y=u.y*.62,r=1.375-.075*y*y*2.2;gl_Position=projectionMatrix*modelViewMatrix*vec4(sin(a)*r,y,cos(a)*r,1.);}`,EYE,{side:THREE.DoubleSide},{uBig:{value:.2},uQ:{value:.31+.46*i}}));m.frustumCulled=false;m.renderOrder=3;m.name='shrine eyes lamp';m.visible=false;return m});
  god.add(body,hands,big);
  for(const[m,o]of[[main,-2],[body,-2],[hands,-2],[wheel,-2],[eyes,-2],[big,-2],[far,-1],[fire,3],[sky2,-1],[fire2,3]]){m.frustumCulled=false;m.renderOrder=o;m.name=m.material.name;if(!m.parent)g.add(m)}g.add(god,side);g.visible=false;
  return{group:g,u,god,lamp,/** everything there is to draw */meshes:[main,body,hands,wheel,eyes,big,far,fire,sky2,fire2,...lamp],hide(){g.visible=false;for(const m of lamp)m.visible=false},/** the two paper lanterns over the board get an eye each */hang(L){L.forEach((l,i)=>l.children[0].add(lamp[i]))},set({lit=1,wake=1,fire=0,beat=0,turn=0,bolt=0,low=0,look=[0,0],across=false}={}){g.visible=true;side.visible=across&&fire>0;for(const m of lamp)m.visible=wake>.3;u.uWake.value=wake;u.uLit.value=lit;u.uN.value=lit;u.uFire.value=fire;u.uBeat.value=beat;u.uTurn.value=turn;u.uBolt.value=bolt;u.uLook.value.set(...look);god.position.set(.5*sin(u.uT.value*.31),-low+.35*sin(u.uT.value*.47)-(1-min(1,lit*1.4))*22,low*.6)}}}
