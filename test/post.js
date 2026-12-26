// Render pipeline.
//   scene (HDR, MSAA) -> half-res prefilter: colour + circle of confusion -> bloom pyramid -> bokeh gather + tent
//   -> [high] ambient occlusion -> [while something shimmers] refraction layer -> final: film LUT, grain -> [low] edge smoothing
// Quality comes from `samples` and `dof`, as set by game.js: 0 samples = low, 2 = medium, 4 = high.
//
// Cost at 540x960 (texture reads per output pixel, all passes added up): low 12 in 12 passes, medium 12 in 14, high 26 in 18.
// play-ready.js has all of it built before it is needed: a hitch in the middle of a run gets the player cut.
import * as THREE from 'three';
import {heat,view} from './fx-heat.js';
const VS='varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const num=x=>x.toFixed(6);

/* ---------- the film look, baked into a 3D table (linear HDR in, display colour out) ---------- */
export const LOOK={
  wb:[.955,1,1.13],     // the lamps are very warm; pull them half way back to neutral
  expo:1.12,            // overall exposure
  cross:.03,            // a little of each channel leaks into the others: bright colours roll off to white instead of clipping
  n:1.40,mid:.18,out:.112,white:10,black:.0022, // contrast, where middle grey lands, white point, how early black is black
  sat:.94,satLow:1.06,  // saturation of lights and of shadows
  cool:[.975,1,1.035],warm:[1.012,1,.985]};     // split tone: shadows, lights
const LN=33,LE=.004,LM=24,L0=Math.log2(LE),L1=Math.log2(LM+LE);
export function film(r,g,b,k=LOOK){
  const ss=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)},c=[r*k.wb[0]*k.expo,g*k.expo*k.wb[1],b*k.wb[2]*k.expo];let l=c[0]*.2126+c[1]*.7152+c[2]*.0722;
  const s=k.mid**k.n*(1/k.out-1),f=x=>{const p=x**k.n;return p/(p+s)},w=f(k.white),y=c.map(v=>{v+=(l-v)*k.cross;v=Math.max(0,v-k.black*Math.exp(-v/.02));return Math.min(1,f(v)/w)});
  l=y[0]*.2126+y[1]*.7152+y[2]*.0722;const t=ss(0,.35,l),S=k.satLow+(k.sat-k.satLow)*t;
  return y.map((v,i)=>{v=(l+(v-l)*S)*(k.cool[i]*(1-t)+k.warm[i]*t);v=Math.min(1,Math.max(0,v));return v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055})}
function lut(){
  const d=new Uint16Array(LN**3*4),H=THREE.DataUtils.toHalfFloat,v=i=>Math.max(0,2**(L0+(L1-L0)*i/(LN-1))-LE);let q=0;
  for(let b=0;b<LN;b++)for(let g=0;g<LN;g++)for(let r=0;r<LN;r++){const c=film(v(r),v(g),v(b));d[q++]=H(c[0]);d[q++]=H(c[1]);d[q++]=H(c[2]);d[q++]=H(1)}
  const t=new THREE.Data3DTexture(d,LN,LN,LN);t.format=THREE.RGBAFormat;t.type=THREE.HalfFloatType;t.minFilter=t.magFilter=THREE.LinearFilter;t.wrapS=t.wrapT=t.wrapR=THREE.ClampToEdgeWrapping;t.unpackAlignment=8;t.needsUpdate=true;return t}

/* ---------- shader pieces ---------- */
// signed circle of confusion, -1 (near) .. 1 (far); same optics as before, so focus() in game.js keeps its meaning
const COC=`uniform highp sampler2D d;uniform float nr,fr,foc,rng,amt;
float vz(vec2 p){return nr*fr/max(fr-texture2D(d,p).x*(fr-nr),1e-5);}
float coc(vec2 p){float x=vz(p),k=clamp((abs(1.-foc/x)-rng)*amt,0.,1.);return x<foc?-k:k;}
`;
const CLEAN='vec3 ok(vec3 c){return (c.r+c.g+c.b)<1e5?max(c,vec3(0.)):vec3(0.);}\n'; // drops NaN and infinity before they spread
const PRE=COC+CLEAN+`uniform sampler2D t;uniform vec2 px;void main(){
  vec4 a=texture2D(t,u+px*vec2(-.5,-.5)),b=texture2D(t,u+px*vec2(.5,-.5)),c=texture2D(t,u+px*vec2(-.5,.5)),e=texture2D(t,u+px*vec2(.5,.5));
  a.rgb=min(ok(a.rgb),vec3(20.));b.rgb=min(ok(b.rgb),vec3(20.));c.rgb=min(ok(c.rgb),vec3(20.));e.rgb=min(ok(e.rgb),vec3(20.));
  vec4 w=1./(1.+vec4(max(a.r,max(a.g,a.b)),max(b.r,max(b.g,b.b)),max(c.r,max(c.g,c.b)),max(e.r,max(e.g,e.b))));
  vec4 z=vec4(coc(u+px*vec2(-.5,-.5)),coc(u+px*vec2(.5,-.5)),coc(u+px*vec2(-.5,.5)),coc(u+px*vec2(.5,.5)))*(1.-clamp(vec4(a.a,b.a,c.a,e.a)-1.,0.,1.));
  float lo=min(min(z.x,z.y),min(z.z,z.w)),hi=max(max(z.x,z.y),max(z.z,z.w));
  gl_FragColor=vec4((a.rgb*w.x+b.rgb*w.y+c.rgb*w.z+e.rgb*w.w)/dot(w,vec4(1.)),-lo>hi?lo:hi);}`;
const DOWN=CLEAN+`uniform sampler2D t;uniform vec2 px;
vec3 g(vec2 p){vec3 c=ok(texture2D(t,p).rgb);
#ifdef FIRST
  c=min(c,vec3(12.));float l=mix(max(c.r,max(c.g,c.b)),dot(c,vec3(.2126,.7152,.0722)),.72),s=clamp(l-TH+KN,0.,2.*KN);c*=max(s*s/(4.*KN),l-TH)/max(l,1e-3);c/=1.+max(c.r,max(c.g,c.b))*.10;
#endif
  return c;}
void main(){gl_FragColor=vec4((g(u)*4.+g(u+px)+g(u-px)+g(u+px*vec2(1,-1))+g(u-px*vec2(1,-1)))/8.,1.);}`;
const UP=`uniform sampler2D t;uniform vec2 px;uniform float w;void main(){
  vec3 c=texture2D(t,u+px*vec2(-2,0)).rgb+texture2D(t,u+px*vec2(2,0)).rgb+texture2D(t,u+px*vec2(0,2)).rgb+texture2D(t,u+px*vec2(0,-2)).rgb;
  c+=2.*(texture2D(t,u+px).rgb+texture2D(t,u-px).rgb+texture2D(t,u+px*vec2(1,-1)).rgb+texture2D(t,u+px*vec2(-1,1)).rgb);gl_FragColor=vec4(c/12.*w,1.);}`;
// one gather for both fields: a far sample only spreads if it is itself out of focus (no halo round the tofu or the hat),
// a near sample spreads over what is in focus (soft edge on the foreground)
const GATHER=`uniform sampler2D t;uniform vec2 px;uniform float rad;void main(){
  vec4 s=texture2D(t,u);vec4 B=vec4(s.rgb,1.)*step(0.,s.a),F=vec4(0.);float m=1.;vec2 k;mat2 G=mat2(-.737369,.675490,-.675490,-.737369);
  float hs=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853;k=vec2(cos(hs),sin(hs));
  for(int i=0;i<TAPS;i++){k=G*k;float r=pow((float(i)+.5)/float(TAPS),.62)*rad;vec4 c=texture2D(t,u+k*r*px);
    float b=max(min(s.a,c.a),0.)*rad,f=-c.a*rad,wb=clamp((b-r+m)/m,0.,1.),wf=clamp((f-r+m)/m,0.,1.)*step(.04,-c.a);
    B+=vec4(c.rgb,1.)*wb;F+=vec4(c.rgb,1.)*wf;}
  float a=clamp(F.a*2.2/float(TAPS),0.,1.);vec3 far=B.rgb/max(B.a,1e-3),near=F.rgb/max(F.a,1e-3);
  if(s.a<0.)a=max(a,smoothstep(.0,.25,-s.a));if(B.a<.5)far=s.rgb;if(F.a<.01)near=s.rgb;
  gl_FragColor=vec4(mix(far,near,a),a);}`;
const TENT=`uniform sampler2D t;uniform vec2 px;void main(){gl_FragColor=.25*(texture2D(t,u+px*vec2(-.75,-.75))+texture2D(t,u+px*vec2(.75,-.75))+texture2D(t,u+px*vec2(-.75,.75))+texture2D(t,u+px*vec2(.75,.75)));}`;
// ambient occlusion from depth, about 9 cm wide, plus a thin contact term
const AO=`uniform highp sampler2D d;uniform float nr,fr;uniform vec2 px;uniform vec4 pj;
float vz(vec2 p){return nr*fr/max(fr-texture2D(d,p).x*(fr-nr),1e-5);}
vec3 P(vec2 p){vec2 q=px*.5;p=(floor(p/q+.25)+.5)*q;float z=vz(p); // always the same corner of the 2x2 block
  return vec3((p*2.-1.+pj.zw)*pj.xy*z,-z);}
void main(){vec3 c=P(u),l=P(u-vec2(px.x,0.)),r=P(u+vec2(px.x,0.)),b=P(u-vec2(0.,px.y)),a=P(u+vec2(0.,px.y));
  vec3 X=abs(l.z-c.z)<abs(r.z-c.z)?c-l:r-c,Y=abs(b.z-c.z)<abs(a.z-c.z)?c-b:a-c;vec3 N=cross(X,Y);N/=max(length(N),1e-9);
  float hs=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853,s=0.,R=.9;vec2 k=vec2(cos(hs),sin(hs));mat2 G=mat2(-.737369,.675490,-.675490,-.737369);
  float sr=clamp(R/(-c.z)/pj.y*.5,px.y*2.,.12);
  for(int i=0;i<10;i++){k=G*k;float q=(float(i)+.6)/10.;vec3 v=P(u+k*q*sr*vec2(px.x/px.y,1.))-c;float vv=dot(v,v),vn=dot(v,N)-.012*(-c.z)*.12;float f=max(R*R-vv,0.)/(R*R);s+=f*f*max(vn,0.)/(vv+.012);}
  float o=clamp(1.-s*.30,0.,1.);gl_FragColor=vec4(o,-c.z,0.,1.);}`;
const AOB=`uniform sampler2D t;uniform vec2 px;void main(){vec2 c=texture2D(t,u).xy;float s=c.x,w=1.;
  for(int i=0;i<8;i++){vec2 o=i<4?vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.)*1.5:(i<6?vec2(float(i&1)*2.-1.,0.):vec2(0.,float(i&1)*2.-1.))*2.6;vec2 q=texture2D(t,u+o*px).xy;float k=exp(-abs(q.y-c.y)*(6./max(c.y,1.))*4.);s+=q.x*k;w+=k;}gl_FragColor=vec4(s/w,0.,0.,1.);}`;
const FINAL=`uniform sampler2D t,b,f,o,ht;uniform highp sampler3D lut;uniform float ti,ca,vig,red,sat,expo,blm,maxr,asp,htk,aok;uniform vec3 fl;
#if Q>0
${COC}
#endif
${CLEAN}
vec4 rd(vec2 p){vec4 s=texture2D(t,p);s.a=clamp(s.a-1.,0.,1.);
#if Q>0
  float c=max(coc(p),0.)*(1.-s.a);vec4 q=texture2D(f,p);float m=smoothstep(.7,3.6,c*maxr);s.rgb=mix(s.rgb,q.rgb,m+q.a-m*q.a);
#endif
  return s;}
float h(uvec2 p){uint n=p.x*1597334677u^p.y*3812015801u;n=(n^(n>>15u))*2246822519u;n^=n>>13u;return float(n>>8u)/16777216.;}
void main(){vec2 c=u-.5,p=u;float r=dot(c,c);
  float lens=0.;if(htk>0.){vec3 e=texture2D(ht,u).xyz;if(dot(e,e)>1e-9){ // bend the room, never a slash or the block: the player reads those to the pixel
    float own=clamp(texture2D(t,u).a-1.,0.,1.);p+=e.xy*vec2(1./asp,1.)*htk*(1.-own);lens=e.z*htk*(1.-own);if(clamp(texture2D(t,p).a-1.,0.,1.)>own+.05)p=u;}}
  vec4 s;float A=clamp(ca-.018,0.,.095);  // game.js rests at .018: no fringes at all then, a prism smear only at impacts
  if(A>.0006){vec3 k=vec3(0.),w=vec3(0.);float x=0.;vec2 o=c*A*.62;
    for(int i=0;i<7;i++){float q=float(i)/6.;vec3 e=vec3(smoothstep(.35,1.,q),1.-smoothstep(.0,.5,abs(q-.5)),smoothstep(.65,0.,q))+.02;vec4 v=rd(p-o*(q-.35));k+=ok(v.rgb)*e;w+=e;x=max(x,v.a);}s=vec4(k/w,x);}
  else{s=rd(p);s.rgb=ok(s.rgb);}
  vec3 k=s.rgb*(1.+lens);
#if Q>1
  {float a=texture2D(o,p).r,l=dot(k,vec3(.2126,.7152,.0722));a=mix(1.,a,aok*(1.-s.a)*(1.-smoothstep(.9,2.6,l)));k*=mix(vec3(a),vec3(1.),vec3(.16,.06,.02)*(1.-a));}
#endif
  k+=ok(texture2D(b,u).rgb)*blm;
  float F=dot(fl,vec3(.3333));k*=1.+F*.75;k+=F*F*vec3(.05,.047,.042);
  // last phase: the edges of the picture turn red and dark, his face and the block stay neutral, black stays black
  {float rp=min(red*1.82,1.);k*=mix(vec3(1.),vec3(1.02,.72,.70),red*smoothstep(.10,.45,r))*(1.-.17*rp);k*=k/(k+.0075*rp+1e-5);}
  k*=(1.-vig*smoothstep(.10,.80,r))*expo;
  vec3 x=clamp((log2(k+${num(LE)})+${num(-L0)})*${num(1/(L1-L0))},0.,1.);k=texture(lut,x*${num((LN-1)/LN)}+${num(.5/LN)}).rgb;
  float l=dot(k,vec3(.2126,.7152,.0722));k=max(mix(vec3(l),k,sat),0.);
  uint z=uint(ti*60.);float g=h(uvec2(gl_FragCoord.xy)+uvec2(z*37u,z*17u)),g2=h(uvec2(gl_FragCoord.yx)+uvec2(z*53u,z*29u));
  k+=(g+g2-1.)*(.010+.026*sqrt(max(l,0.))*(1.-l*.75))*GR;k+=(g-.5)/255.;
  gl_FragColor=vec4(k,1.);}`;
// low quality has no MSAA: smooth the edges of the finished picture along their direction
const EDGE=`uniform sampler2D t;uniform vec2 px;float L(vec3 c){return dot(c,vec3(.299,.587,.114));}void main(){
  vec3 m=texture2D(t,u).rgb;float a=L(texture2D(t,u+px*vec2(-1,-1)).rgb),b=L(texture2D(t,u+px*vec2(1,-1)).rgb),c=L(texture2D(t,u+px*vec2(-1,1)).rgb),d=L(texture2D(t,u+px*vec2(1,1)).rgb),e=L(m);
  float lo=min(e,min(min(a,b),min(c,d))),hi=max(e,max(max(a,b),max(c,d)));if(hi-lo<max(.05,hi*.13)){gl_FragColor=vec4(m,1.);return;}
  vec2 v=vec2((c+d)-(a+b),(a+c)-(b+d));float q=max((a+b+c+d)*.03,.0078);v=clamp(v/(min(abs(v.x),abs(v.y))+q),-6.,6.)*px;
  vec3 A=.5*(texture2D(t,u-v*.1667).rgb+texture2D(t,u+v*.1667).rgb),B=A*.5+.25*(texture2D(t,u-v*.5).rgb+texture2D(t,u+v*.5).rgb);float l=L(B);gl_FragColor=vec4(l<lo||l>hi?A:B,1.);}`;

export class Post{
  constructor(r){this.r=r;this.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);this.q=new THREE.Mesh(new THREE.PlaneGeometry(2,2));this.q.frustumCulled=false;this.s=new THREE.Scene();this.s.add(this.q);this.dof=true;this.samples=4;
    const V=v=>({value:v}),v2=()=>V(new THREE.Vector2()),m=(f,uniforms,defines={})=>new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:'varying vec2 u;\n'+f,uniforms,defines,depthTest:false,depthWrite:false,blending:THREE.NoBlending});
    const L={d:V(null),nr:V(.1),fr:V(140),foc:V(8),rng:V(.1),amt:V(1)};this.L=L; // the lens, shared by every pass that needs it
    this.pre=m(PRE,{...L,t:V(null),px:v2()});
    this.d0=m(DOWN,{t:V(null),px:v2()},{FIRST:1,TH:'1.05',KN:'.45'});this.dn=m(DOWN,{t:V(null),px:v2()});
    this.up=m(UP,{t:V(null),px:v2(),w:V(.8)});this.up.blending=THREE.AdditiveBlending;this.up.transparent=true;
    const G={...L,t:V(null),px:v2(),rad:V(6)};this.G=[14,30].map(n=>m(GATHER,G,{TAPS:n}));this.tn=m(TENT,{t:V(null),px:v2()});
    this.ao=m(AO,{d:L.d,nr:L.nr,fr:L.fr,px:v2(),pj:V(new THREE.Vector4())});this.ab=m(AOB,{t:V(null),px:v2()});
    const F={...L,t:V(null),b:V(null),f:V(null),o:V(null),ht:V(null),lut:V(lut()),ti:V(0),ca:V(.018),vig:V(.34),red:V(0),sat:V(1),expo:V(1),fl:V(new THREE.Vector3()),blm:V(.16),maxr:V(12),asp:V(1),htk:V(0),aok:V(.85)};
    this.F=[0,1,2].map(q=>m(FINAL,F,{Q:q,GR:'1.'}));this.eg=m(EDGE,{t:V(null),px:v2()});
    this.fin=this.F[2];this.df=this.G[1];this.level=2;this.none=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1);this.none.needsUpdate=true}
  size(w,h){this.free();const o={type:THREE.HalfFloatType,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false},T=(a,b,x)=>new THREE.WebGLRenderTarget(Math.max(1,Math.round(a)),Math.max(1,Math.round(b)),{...o,...x});
    const q=this.level=view.level=this.samples>=4?2:this.samples>=1?1:0,dof=this.dof&&q>0;this.fin=this.F[q];this.df=this.G[q>1?1:0];
    this.a=T(w,h,{depthBuffer:true,samples:this.samples});this.a.depthTexture=new THREE.DepthTexture(w,h,THREE.UnsignedIntType);
    this.h=q?T(w/2,h/2):null;this.f=dof?T(w/2,h/2):null;this.g=dof?T(w/2,h/2):null;
    this.m=[];let k=q>1?2:4;for(let i=0;i<(q>1?7:6)&&w/k>5&&h/k>5;i++){this.m.push(T(w/k,h/k));k*=2}
    this.o=q>1?[T(w/2,h/2),T(w/2,h/2)]:null;this.w=T(w/(q>1?2:3),h/(q>1?2:3));this.e=q?null:T(w,h,{type:THREE.UnsignedByteType});this.W=w;this.H=h}
  free(){this.a?.depthTexture?.dispose();for(const t of[this.a,this.h,this.f,this.g,this.w,this.e,...(this.m||[]),...(this.o||[])])t?.dispose()}
  pass(m,to,keep){this.q.material=m;this.r.setRenderTarget(to);const ac=this.r.autoClear;this.r.autoClear=!keep;this.r.render(this.s,this.cam);this.r.autoClear=ac}
  run(m,from,to,keep){const n=m.uniforms;n.t.value=from.texture;n.px.value.set(1/from.width,1/from.height);this.pass(m,to,keep)}
  /** the passes of one quality level as things to draw: [into pictures in between, onto the screen] */
  mats(q){const a=[this.d0,this.dn,this.up],b=[q?this.F[q]:this.eg];if(q)a.push(this.pre,this.G[q>1?1:0],this.tn);else a.push(this.F[0]);if(q>1)a.push(this.ao,this.ab);return[a,b].map(l=>l.map(m=>new THREE.Mesh(this.q.geometry,m)))}
  /** run each of them once, into the few pixels of px and into one corner of the screen */
  touch(q,px){const[a,b]=this.mats(q),r=this.r;for(const m of a)this.pass(m.material,px);r.setRenderTarget(null);r.setScissor(0,0,1,1);r.setScissorTest(true);for(const m of b)this.pass(m.material,null);r.setScissorTest(false)}
  render(sc,cam,t){const r=this.r,L=this.L,F=this.fin.uniforms,w=this.W,h=this.H,q=this.level;
    r.setRenderTarget(this.a);r.render(sc,cam);L.d.value=this.a.depthTexture;L.nr.value=cam.near;L.fr.value=cam.far;
    if(this.h)this.run(this.pre,this.a,this.h);
    // bloom: tight core from the first levels, wide soft halo from the last
    let src=this.h||this.a;this.m.forEach((m,i)=>{this.run(i?this.dn:this.d0,src,m);src=m});for(let i=this.m.length-1;i>0;i--)this.run(this.up,this.m[i],this.m[i-1],true);
    if(this.f){const n=this.df.uniforms;n.rad.value=h/78/2;this.run(this.df,this.h,this.f);this.run(this.tn,this.f,this.g);F.f.value=this.g.texture;F.maxr.value=h/78}else{F.f.value=this.none;F.maxr.value=0}
    if(this.o){const p=cam.projectionMatrix.elements,n=this.ao.uniforms;n.px.value.set(2/w,2/h);n.pj.value.set(1/p[0],1/p[5],p[8],p[9]);this.pass(this.ao,this.o[0]);this.run(this.ab,this.o[0],this.o[1]);F.o.value=this.o[1].texture}
    // refraction, only while something shimmers
    F.htk.value=0;if(heat.on>0){const n=heat.uniforms;n.tD.value=this.a.depthTexture;n.nf.value.set(cam.near,cam.far);n.res.value.set(1/this.w.width,1/this.w.height);r.setRenderTarget(this.w);const c=r.getClearColor(this.cc??=new THREE.Color()),a=r.getClearAlpha();r.setClearColor(0,0);r.render(heat.scene,cam);r.setClearColor(c,a);F.ht.value=this.w.texture;F.htk.value=1}else F.ht.value=this.none;
    F.t.value=this.a.texture;F.b.value=this.m[0].texture;F.ti.value=t%10;F.asp.value=w/h;
    if(this.e){this.pass(this.fin,this.e);this.run(this.eg,this.e,null)}else this.pass(this.fin,null)}
  /** passes and texture reads per output pixel at the current quality, for the notes */
  reads(){const n=this.m.length,k=(i)=>(this.m[i].width*this.m[i].height)/(this.W*this.H);let r=0,p=1;if(this.h){r+=8/4;p++}for(let i=0;i<n;i++){r+=5*k(i);p++;if(i){r+=8*k(i-1);p++}}if(this.f){r+=(this.level>1?31:15)/4+1;p+=2}if(this.o){r+=(15+9)/4+1;p+=2}r+=this.level?4:2;p++;if(this.e){r+=9;p++}return{passes:p,reads:+r.toFixed(1)}}
}
