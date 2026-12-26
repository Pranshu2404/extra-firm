// Materials for the cast: patterned cloth, leather, hair cards, accessories, cast iron with fire under the skin, flames.
import * as THREE from 'three';
const {PI,sin,cos,abs,min,max,sqrt,floor,hypot}=Math, lin=h=>new THREE.Color(h);
export const TIME={value:0},HEAT={value:1};
export const GL_NOISE=`float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}`;
let S_=null; // streaks: fine across, long along
export function streaks(){if(S_)return S_;const W=512,H=128,d=new Uint8Array(W*H*4);let seed=7;const R=()=>(seed=(seed*16807)%2147483647)/2147483647,mk=(nx,ny)=>{const g=Float32Array.from({length:nx*ny},R);return(u,v)=>{u*=nx;v*=ny;const X=floor(u),Y=floor(v),a=u-X,b=v-Y,t=b*b*(3-2*b),q=(x,y)=>g[((y%ny)+ny)%ny*nx+((x%nx)+nx)%nx];return(q(X,Y)*(1-a)+q(X+1,Y)*a)*(1-t)+(q(X,Y+1)*(1-a)+q(X+1,Y+1)*a)*t}},a=mk(256,5),b=mk(90,4),c=mk(30,3),e=mk(256,3);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const u=x/W,v=y/H,i=(y*W+x)*4;d[i]=255*(.45*a(u,v)+.35*b(u,v)+.20*c(u,v));d[i+1]=255*(.6*e(u+.3,v)+.4*b(u+.5,v));d[i+2]=255*c(u,v);d[i+3]=255}
  const t=new THREE.DataTexture(d,W,H);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return S_=t}
let N3=null; // tiling 3D noise: r distance to the nearest cell wall, g soft noise, b fine noise, a a second wall field
export function noise3(){if(N3)return N3;const n=64,d=new Uint8Array(n*n*n*4);let seed=11;const R=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const field=c=>{const P=[];for(let i=0;i<c*c*c;i++)P.push(R(),R(),R());return(x,y,z)=>{x*=c;y*=c;z*=c;const X=floor(x),Y=floor(y),Z=floor(z);let a=9,b=9;for(let k=-1;k<2;k++)for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const q=(((Z+k+c)%c)*c+(Y+j+c)%c)*c+(X+i+c)%c,dx=X+i+P[q*3]-x,dy=Y+j+P[q*3+1]-y,dz=Z+k+P[q*3+2]-z,r=dx*dx+dy*dy+dz*dz;if(r<a){b=a;a=r}else if(r<b)b=r}return sqrt(b)-sqrt(a)}};
  const val=c=>{const g=Float32Array.from({length:c*c*c},R),q=(x,y,z)=>g[((z%c)*c+(y%c))*c+(x%c)];return(x,y,z)=>{x*=c;y*=c;z*=c;const X=floor(x),Y=floor(y),Z=floor(z);let a=x-X,b=y-Y,e=z-Z;a=a*a*(3-2*a);b=b*b*(3-2*b);e=e*e*(3-2*e);const l=(z)=>(q(X,Y,z)*(1-a)+q(X+1,Y,z)*a)*(1-b)+(q(X,Y+1,z)*(1-a)+q(X+1,Y+1,z)*a)*b;return l(Z)*(1-e)+l(Z+1)*e}};
  const f1=field(5),f2=field(9),v1=val(4),v2=val(9),v3=val(20),v4=val(32);let i=0;
  for(let z=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){const a=x/n,b=y/n,c=z/n;d[i++]=255*min(1,f1(a,b,c)*1.6);d[i++]=255*(.55*v1(a,b,c)+.3*v2(a,b,c)+.15*v3(a,b,c));d[i++]=255*(.5*v3(a,b,c)+.5*v4(a,b,c));d[i++]=255*min(1,f2(a,b,c)*1.6)}
  const t=new THREE.Data3DTexture(d,n,n,n);t.format=THREE.RGBAFormat;t.wrapS=t.wrapT=t.wrapR=THREE.RepeatWrapping;t.minFilter=t.magFilter=THREE.LinearFilter;t.unpackAlignment=1;t.needsUpdate=true;return N3=t}

/* ---------- cloth: pattern and construction, drawn in the flat cut of the garment ---------- */
const C17=cos(17*PI/180).toFixed(5),S17=sin(17*PI/180).toFixed(5);
const PAT=['',
  // stripes: across the body, round the sleeves
  `float t=(ah>0.?sl+.06:-p.y+.02)/.40,aa=clamp(fwidth(t),.0005,.5),f=fract(t),k=smoothstep(.0-aa,aa,f)*smoothstep(.40+aa,.40-aa,f);k=max(k,smoothstep(1.-aa,1.,f));c=mix(uC[0],uC[1],k);`,
  // sashiko: running stitches in a lattice over the shoulders and the sleeve ends, worn indigo elsewhere
  `float wr=texture2D(tC,p*.23).a,wf=texture2D(tC,p*.9+.3).a;c=uC[0]*(.80+.55*wr*wr+.25*wf);vec2 g=ah>0.?vec2(sl,dot(r,vec2(X.y,-X.x))):p;float zone=max(smoothstep(-2.02,-1.98,p.y)*step(ah,0.),ah>0.?smoothstep(1.02,1.06,sl-uLS+2.4):0.);
   vec2 u=vec2(g.x+g.y,g.x-g.y)/.40;vec2 f=abs(fract(u)-.5);float ww=.030,aa=max(fw*1.6,.004);float e1=(.5-f.x)*.2828,e2=(.5-f.y)*.2828;float st1=smoothstep(ww*.5+aa,ww*.5-aa*.3,e1)*smoothstep(.30,.38,abs(fract(u.y*3.)-.5)*2.),st2=smoothstep(ww*.5+aa,ww*.5-aa*.3,e2)*smoothstep(.30,.38,abs(fract(u.x*3.)-.5)*2.);
   vec2 q2=(fract(u)-.5)*.2828;float cr=smoothstep(ww*.5+aa,ww*.5-aa*.3,min(max(abs(q2.x)-.050,abs(q2.y)),max(abs(q2.y)-.050,abs(q2.x))));float s=clamp(max(max(st1,st2),cr*.95),0.,1.)*zone;
   float eg=ah>0.?abs(sl-uLS+1.36):abs(p.y+2.0);s=max(s,smoothstep(ww*.6+aa,ww*.6-aa*.3,eg)*smoothstep(.25,.35,abs(fract((ah>0.?g.y:p.x)*7.)-.5)*2.));c=mix(c,uC[1],s*.92);gH+=s*.8;`,
  // small blossoms scattered on plum, over a faint tone-on-tone wave
  `float wv=sin(p.x*9.+sin(p.y*7.)*1.2)*sin(p.y*11.+p.x*2.);c=uC[0]*(.92+.16*smoothstep(-.2,.6,wv));for(int k=0;k<2;k++){float cs=k==0?.74:.52;vec2 g=p/cs+float(k)*7.3,id=floor(g);float h=h21(id+float(k)*3.1);if(h<(k==0?.62:.42)){vec2 o=(vec2(h21(id+1.7),h21(id+4.9))-.5)*.42,d=(fract(g)-.5-o)*cs;float a=atan(d.y,d.x)+h*40.,l=length(d),R=(k==0?.155:.085)*(.8+.4*h21(id+9.)),pe=abs(cos(a*2.5)),e=R*(.50+.50*pow(pe,.55))*(1.-.10*smoothstep(.93,1.,pe)),aa=max(fw,.003),m=smoothstep(e+aa,e-aa,l);
     vec3 pc=mix(uC[1],vec3(.98,.92,.90),smoothstep(R*.25,R,l)*.55);pc=mix(pc,uC[1]*.62,smoothstep(.06,.0,abs(cos(a*2.5+1.5708)))*smoothstep(R*.75,R*.1,l)*.0);pc=mix(pc,vec3(.80,.52,.14),smoothstep(R*.24+aa,R*.24-aa,l));c=mix(c,pc,m*(k==0?1.:.85));}}`,
  // butcher's check, twill woven
  `vec2 g=(ah>0.?vec2(sl,dot(r,vec2(X.y,-X.x))):p)/.86+.25;vec2 aa=clamp(fwidth(g),.0005,.5),f=fract(g),k=smoothstep(-aa,aa,f)*smoothstep(.5+aa,.5-aa,f)+smoothstep(1.-aa,vec2(1.),f);k=min(k,1.);float tw=smoothstep(.3,.7,abs(fract((p.x+p.y)*15.)-.5)*2.);tw=mix(tw,.5,clamp(fw*30.,0.,1.));float m=k.x*k.y,o=k.x+k.y-2.*m;c=mix(uC[0],uC[1],m);c=mix(c,mix(uC[0],uC[1],.30+.55*tw),o);c*=.9+.2*texture2D(tC,p*.6).a;`,
  `vec2 g=ah>0.?vec2(sl,dot(r,vec2(X.y,-X.x))):p;float dm=0.;for(int k=0;k<3;k++){float an=k==0?.95:k==1?-.70:1.25,cs=k==0?.62:k==1?.85:.48;vec2 u=mat2(cos(an),-sin(an),sin(an),cos(an))*g/cs+float(k)*3.7,id=floor(u);float h=h21(id+float(k)*5.3);vec2 q3=(fract(u)-.5-vec2(0.,(h-.5)*.5))*cs;float L=cs*(.20+.26*h21(id+2.2)),w3=.011*(1.-min(1.,q3.x*q3.x/(L*L))),aa=max(fw*1.2,.002);dm=max(dm,step(.30,h)*smoothstep(w3+aa,w3-aa*.5,abs(q3.y))*step(abs(q3.x),L));}c=mix(uC[0],uC[1],dm);cR=.60-.26*dm;c*=.92+.16*texture2D(tC,p*.4).a;
   float ex=ah>0.?9.:p.x-(1.28-.55*exp(-(p.y+.1)*(p.y+.1)/1.1)*step(-.1,p.y+9.));float pe=gv(ex,.014)*step(p.y,.25);gA*=1.-.30*gv(ex-.05,.05)*step(p.y,.25);c=mix(c,vec3(.72,.46,.13),clamp(pe*1.15,0.,1.));cM=clamp(pe,0.,1.)*.9;cR=mix(cR,.32,pe);gS+=vec2(1.,0.)*(ex/.014)*pe*.5;`];
export function clothSeam(L){const pat=PAT[L.pat]||'c=uC[0];';return`{int pt=int(vPt+.5);vec3 c=uC[0];float gH=0.;vec2 q=vec2(abs(p.x),p.y),r=q-vec2(.82,.34),X=vec2(${C17},-${S17});float s0=sign(p.x),sl=dot(r,X),ah=q.x-2.62-.035*(q.y+1.2)*(q.y+1.2);
    if(pt<=1){${pat}
      float d=uLS-sl-.24,w=.010;float e=gv(d,w);gS-=vec2(X.x*s0,X.y)*(d/w)*e*.55;gA*=1.-.30*e;float d2=ah;if(q.y>-3.1){float f=gv(d2,.013);gS+=vec2(s0,0.)*(d2/.013)*f*.55;gA*=1.-.30*f;gS+=vec2(s0,0.)*.10*gv(d2-.035,.03);}}
    else if(pt==2){c=uC[2];${L.pat==1||L.pat==4||L.pat==5?`float rb=p.x*34.;gS+=vec2(cos(rb)*.35,0.)*clamp(1.3-fw*60.,0.,1.);gA*=.82+.18*sin(rb+1.5);`:`float t=p.y;for(int i=0;i<2;i++){float d=i==0?t-.042:t-.428,f=gv(d,.008);gS+=vec2(0.,1.)*(d/.008)*f*.35;gA*=1.-.16*f;float st=mix(.5,smoothstep(.35,.65,abs(fract(p.x*22.)-.5)*2.),clamp(1.4-fw*44.,0.,1.))*f;c=mix(c,uC[${L.pat==2?1:0}]*1.3,.5*st);}`}}
    else if(pt==3){c=uC[3];${L.pat==4?`vec2 g=vec2(p.y,p.x)/.86+.1;vec2 k=step(fract(g),vec2(.5));float m=k.x*k.y,o=k.x+k.y-2.*m;c=mix(mix(uC[0],uC[1],m),uC[1]*.6+uC[0]*.4,o);`:L.pat==3?'c=uC[0]*.9;':L.pat==5?'cR=.36;c*=.85+.35*texture2D(tC,p*.8).a;float e1=gv(p.y-.60,.018);c=mix(c,vec3(.72,.46,.13),clamp(e1*1.1,0.,1.));cM=e1*.9;':''}}
    else if(pt==5){c=uC[5];${L.pat==5?'cR=.36;c*=.85+.35*texture2D(tC,p*.8).a;':''}}else if(pt==8){c=uC[0];cR=.55;float t1=p.y,ed=gv(t1-.80,.020);c=mix(c,vec3(.72,.46,.13),clamp(ed*1.1,0.,1.));cM=ed*.9;} else if(pt==7){c=uC[7];float f=abs(fract(p.x*4.+p.y*6.)-.5)*2.;gS+=vec2(.6,.6)*(f-.5);gA*=.65+.35*f;}
    else if(pt==4){c=uC[4];float x=p.x,y=p.y,hw=${L.hw||'1.'},X_=x*hw,ed=min((1.-abs(x))*hw,${L.bib==2?'-1.75':'-1.95'}-y);
      ${L.bib==2?`float n1=texture2D(tC,vec2(X_,y)*.37).a,n2=texture2D(tC,vec2(X_,y)*1.7+.4).a;c*=.62+.75*n1;c=mix(c,vec3(.33,.17,.085),smoothstep(.60,.85,n2)*.35);c*=.72+.28*smoothstep(.0,.10,ed);cR=.40+.28*n2;gS+=(texture2D(tC,vec2(X_,y)*2.3).xy*2.-1.)*.45;`:`c*=.90+.18*texture2D(tC,vec2(X_,y)*.6).a;`}
      float de=ed-${L.bib==2?'.115':'.10'},f=gv(de,.010);gS+=vec2(-sign(x),0.)*(de/.010)*f*.4;gA*=1.-.22*f;float st=smoothstep(.35,.55,abs(fract((abs(x)>.9||ed>.12?y:X_)*${L.bib==2?'9.':'13.'})-.5)*2.)*gv(de+.028,${L.bib==2?'.013':'.009'});c=mix(c,${L.bib==2?'vec3(.62,.47,.27)':'vec3(.93,.80,.52)'},st*.85);
      ${L.bib==1?`{vec2 k=abs(vec2(X_,y+4.05))-vec2(.78,.62);float pd=max(k.x,k.y);pd=max(pd,(abs(X_)-.78)*.7+(-(y+4.05)-.62)*.7+.10);float g1=gv(pd,.012);gA*=1.-.45*g1*step(-.02,pd);gS+=vec2(0.,1.)*g1*.4*sign(y+4.05);float in_=smoothstep(.004,-.004,pd);c*=1.+.06*in_;float s2=smoothstep(.35,.55,abs(fract((k.x>k.y?y:X_)*13.)-.5)*2.)*gv(pd+.045,.009);c=mix(c,vec3(.93,.80,.52),s2*.85);float s3=smoothstep(.35,.55,abs(fract(X_*13.)-.5)*2.)*gv(y+4.05-.50,.009)*in_;c=mix(c,vec3(.93,.80,.52),s3*.85);float m1=gv(abs(X_)-.004,.010)*in_;gA*=1.-.18*m1;}`:''}}
    else if(pt==6){c=uC[6];float w=${L.bib==2?'.20':'.13'},de=w-abs(p.y);${L.bib==2?`float n1=texture2D(tC,p*.9).a;c*=.65+.7*n1;cR=.42+.2*n1;gS+=(texture2D(tC,p*2.3).xy*2.-1.)*.4;`:''}float st=smoothstep(.35,.55,abs(fract(p.x*${L.bib==2?'9.':'13.'})-.5)*2.)*gv(de-.045,.010);c=mix(c,${L.bib==2?'vec3(.62,.47,.27)':'vec3(.93,.80,.52)'},st*.8);gA*=1.-.2*gv(de-.02,.02);}
    diffuseColor.rgb=c;gS+=vec2(dFdx(gH),dFdy(gH))*0.;}`}
export const apronSeam=[ // canvas, leather, starched white, scorched leather (its hem is still burning)
  `{int pt=int(vPt+.5);vec3 c=uC[min(pt,3)];if(pt==0){c*=.90+.18*texture2D(tC,p*.5).a;float s=smoothstep(.35,.55,abs(fract(p.y*13.)-.5)*2.)*gv(abs(p.x-6.)-1.9,.012);c=mix(c,vec3(.93,.80,.52),s*.7);}else if(pt==3){cM=1.;cR=.28;}diffuseColor.rgb=c;}`,
  `{int pt=int(vPt+.5);vec3 c=uC[min(pt,3)];if(pt<=1){vec2 g=p*vec2(1.,1.);float n1=texture2D(tC,g*.31).a,n2=texture2D(tC,g*1.6+.4).a;c*=.55+.85*n1;c=mix(c,vec3(.34,.18,.09),smoothstep(.60,.85,n2)*.35);cR=.38+.30*n2;gS+=(texture2D(tC,g*2.1).xy*2.-1.)*.45;}else if(pt==2){float f=abs(fract(p.x*1.+p.y*2.)-.5)*2.;gS+=vec2(.5,.5)*(f-.5);gA*=.7+.3*f;}else{cM=1.;cR=.30;c*=.8+.4*texture2D(tC,p*1.3).a;}diffuseColor.rgb=c;}`,
  `{int pt=int(vPt+.5);vec3 c=uC[min(pt,3)];if(pt==0)c*=.95+.08*texture2D(tC,p*.5).a;else if(pt==1){float a=p.x*2.6,b=p.y*5.2;vec2 g=vec2(a,b),f=fract(g+vec2(.5*mod(floor(g.y),2.),0.))-.5;float l=abs(length(f*vec2(1.,1.1)+vec2(0.,.5))-.55),k=smoothstep(.10,.05,l);k=max(k,smoothstep(.09,.05,abs(length(f+vec2(0.,.5))-.28)));c=mix(c,vec3(.42,.055,.05),k*.65);cR=.55;}else if(pt==2){float f=abs(fract(p.x*1.+p.y*2.)-.5)*2.;gS+=vec2(.5,.5)*(f-.5);gA*=.7+.3*f;}diffuseColor.rgb=c;}`,
  `{int pt=int(vPt+.5);vec3 c=uC[min(pt,3)];if(pt==0){float n1=texture2D(tC,p*vec2(.5,.31)).a,n2=texture2D(tC,p*vec2(1.5,1.3)+.4).a,h=-p.y-(1.55+.9*vn(p*vec2(1.7,0.)+3.)+.35*vn(p*vec2(6.,0.))+.18*n2);if(h>0.)discard;float e=smoothstep(-.30,-.0,h);c*=.5+.8*n1;c=mix(c,vec3(.012),smoothstep(-.9,-.1,h));cR=.7;gE=e*e*(.35+.9*vn(p*vec2(9.,7.)+vec2(0.,-uT*.6)));gS+=(texture2D(tC,p*1.7).xy*2.-1.)*.5;}else{cM=.75;cR=.55;c*=.7+.7*texture2D(tC,p*1.1).a;}diffuseColor.rgb=c;}`,
  `{int pt=int(vPt+.5);vec3 c=uC[min(pt,3)];if(pt==0){c*=.9+.2*texture2D(tC,p*.5).a;cR=.62;}else if(pt==1){float pl=sin(p.y*46.+.8*sin(p.x*1.6)+.5*sin(p.x*3.7));gS+=vec2(0.,cos(p.y*46.+.8*sin(p.x*1.6)+.5*sin(p.x*3.7))*.55);gA*=.72+.28*smoothstep(-1.,.4,pl);cR=.34;c*=.85+.3*texture2D(tC,p*vec2(.7,2.)).a;}else{cM=1.;cR=.24;}diffuseColor.rgb=c;}`];
export const cols=a=>({value:Array.from({length:8},(_,i)=>a[i]||'#000').map(h=>{const c=lin(h);return new THREE.Vector3(c.r,c.g,c.b)})});

/* ---------- cast iron with fire behind it. p is the rest position, so nothing swims when he moves ---------- */
export const IRON=`uniform highp sampler3D t3;uniform vec4 uH[8];uniform float uT,uHt;
  float hot(vec3 p){float h=0.;for(int i=0;i<8;i++){vec3 d=p-uH[i].xyz;h+=exp(-dot(d,d)/(uH[i].w*uH[i].w));}return min(h,1.2);}
  vec3 ember(float k){k=max(k,0.);return vec3(1.,.17,.016)*k*1.5+vec3(1.,.50,.09)*k*k*1.5+vec3(1.,.82,.45)*k*k*k*.8;}
  vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
  float wall(vec3 x){vec3 i=floor(x),f=x-i;float a=9.,b=9.;for(int k=-1;k<2;k++)for(int j=-1;j<2;j++)for(int l=-1;l<2;l++){vec3 g=vec3(float(l),float(j),float(k)),o=g+h33(i+g)-f;float d=dot(o,o);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}
  float bump(vec3 p){return texture(t3,p*.23).g*.9+texture(t3,p*.61+.3).g*.55+texture(t3,p*1.35).b*.22;}
  vec4 ironAt(vec3 p,out float crk,out float glow,float ht){vec4 n=texture(t3,p*.23),m=texture(t3,p*.61+.3);crk=0.;glow=0.;float k=ht+.55*(n.g-.5);
    if(ht>.04){vec3 w=p+(vec3(n.g,m.g,texture(t3,p*.23+.5).g)-.5)*vec3(.62,.55,.62);float e=wall(w*vec3(1.15,.82,1.15)),wd=.075*smoothstep(.02,.95,k)*(.55+.9*m.g);crk=smoothstep(wd+.014,wd*.30,e)*smoothstep(.02,.16,k);
      float c2=smoothstep(.17,.03,texture(t3,w*.30+.2).a)*smoothstep(.40,.95,k);crk=max(crk,c2*.8);float ha=smoothstep(.42,.0,e)*smoothstep(.20,.95,k);glow=crk*(.16+.70*smoothstep(.10,.95,k))+ha*ha*.10;}
    return vec4(n.g,m.g,m.b,n.b);}`;
export function heatSpots(H){const s=H.spots||{},o=[],p=(v,w)=>o.push(new THREE.Vector4(v[0],v[1],v[2],w));const by={};H.bones.forEach(b=>by[b.n]=b);if(s.door)p([s.door[0],s.door[1],s.door[2]-.3],1.85);p([0,H.eye.c[1]-.02,H.eye.c[2]+.22],.50);p([0,H.eye.c[1]-.98,H.eye.c[2]+.3],.44);for(const S of['L','R']){p(by['finger3-1'+S].t,1.15);p(by['upperarm01'+S].x,1.0)}if(s.door)p([0,s.door[1]-2.4,s.door[2]-.4],1.0);while(o.length<8)o.push(new THREE.Vector4(0,-99,0,.1));return{value:o.slice(0,8)}}

/* ---------- fire: noise that climbs ---------- */
export function flameMat(){return new THREE.ShaderMaterial({uniforms:{uT:TIME,uHt:HEAT,uS:{value:streaks()}},transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,
  vertexShader:`attribute vec4 cd;varying vec2 vU;varying vec4 vD;uniform float uT;
    #include <common>
    #include <skinning_pars_vertex>
    void main(){vU=uv;vD=cd;vec3 transformed=position;float k=uv.y*uv.y;transformed.x+=k*(.20*sin(uT*5.1+cd.x*40.+uv.y*3.)+.10*sin(uT*9.7+cd.x*70.));transformed.z+=k*.14*sin(uT*6.3+cd.x*55.+uv.y*2.);transformed.y+=k*.12*sin(uT*7.7+cd.x*33.);
    #include <skinbase_vertex>
    #include <skinning_vertex>
    gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.);}`,
  fragmentShader:`varying vec2 vU;varying vec4 vD;uniform float uT,uHt;${GL_NOISE}
    void main(){float x=vU.x*2.-1.,y=vU.y,id=vD.x*37.;vec2 q=vec2(vU.x*2.2+id,y*2.6-uT*(1.9+vD.y));float n=vn(q)*.55+vn(q*2.1+3.)*.30+vn(q*4.3)*.15;float w=(1.-y*.82)*(.55+.75*n),b=smoothstep(w,w*.25,abs(x)),e=smoothstep(.02,.42,b*(1.18-y)-(1.-n)*(.18+.85*y));e*=smoothstep(0.,.30,y);
    vec3 c=vec3(1.,.13,.010)*e*1.25+vec3(1.,.40,.05)*e*e*1.1+vec3(1.,.75,.30)*e*e*e*.8*(1.-y);gl_FragColor=vec4(c*.27*uHt,0.);}`})}
