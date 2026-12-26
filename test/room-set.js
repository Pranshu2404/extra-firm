// The set: every prop in the kitchen, where it stands, where the chef's cuts run and where the light comes from.
// Runs unchanged in the browser and in Node (room-export.mjs), so the baked light always fits the vertices.
import {rng,noise,sst,M,mul,at,join,paint,xf,fil,curve,lathe,rev,cyl,box,tube,ring,sheet,extr,displace,thin,Bag,KIND as K} from './room-kit.js';
const {PI,sin,cos,abs,floor,max,min,hypot,sqrt,atan2}=Math, TAU=PI*2;
export const END=-30, TOP=-.7;         // far end of the board, height of the side counters
const WALL=-42.9;                      // tiled wall

/* ---------- where the kitchen comes apart ---------- */
const nrm=([a,b,d])=>{const l=hypot(a,b);return[a/l,b/l,d/l]}, thru=(x,y,u,v)=>{const a=v-y,b=x-u;return nrm([a,b,a*x+b*y])};
export const PLANES=[thru(4.1,-6,7.9,16),thru(-8.2,-6,-3.7,17),thru(-15,7.4,14,11.9),thru(-15,3.9,14,-2.2),thru(-12.5,16,15.5,1.7)];
export const SHARDS=[];
{const clip=(P,[a,b,d],s)=>{const o=[];for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length],x=(p[0]*a+p[1]*b-d)*s,y=(q[0]*a+q[1]*b-d)*s;if(x>=0)o.push(p);if(x*y<0){const t=x/(x-y);o.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t])}}return o};
  for(let bits=0;bits<32;bits++){let P=[[-16,-11],[16,-11],[16,19],[-16,19]];PLANES.forEach((pl,k)=>{if(P.length)P=clip(P,pl,bits>>k&1?1:-1)});if(P.length<3)continue;let A=0,x=0,y=0;for(let i=0;i<P.length;i++){const[p,q]=P[i],[r,s]=P[(i+1)%P.length],c=p*s-r*q;A+=c;x+=(p+r)*c;y+=(q+s)*c}if(abs(A)<.02)continue;SHARDS.push({bits,poly:P,area:abs(A)/2,x:x/(3*A),y:y/(3*A)})}}
const idOf=new Map(SHARDS.map((s,i)=>[s.bits,i]));
const ids=b=>idOf.get(b)??0;

/* ---------- light sources for the baker: g 1 tube, 2 hood, 3 flames, 4 accents ---------- */
export const BURN=[[-11.7,1.25],[-7.7,1.5],[-3.4,1.05],[3.3,1.0],[7.5,1.45],[11.0,1.2]]; // stove burners: x, pot radius
export const HOODBARS=[[-13.6,-9.6],[-7.4,-3.0],[-1.0,3.4],[5.6,10.0]], LANT=[[-8.4,9.7,-24.5],[8.9,9.7,-24.5]], SHELFY=[1.5,4.7,7.9];
export const LIGHTS=[{g:1,o:[-.26,14.25,-28],u:[.52,0,0],v:[0,0,27],n:[0,-1,0],e:1}];
for(const[a,b]of HOODBARS)LIGHTS.push({g:2,o:[a,10.02,-37.62],u:[b-a,0,0],v:[0,0,.2],n:[0,-1,0],e:1});
LIGHTS.push({g:2,o:[-13.4,9.62,-41.6],u:[25,0,0],v:[0,.12,.12],n:[0,-.75,-.66],e:.045});
LIGHTS.push({g:2,o:[-13.2,9.6,-41.4],u:[24.6,0,0],v:[0,0,3.0],n:[0,-1,0],e:.055});
for(const[x,r]of BURN)for(let k=0;k<8;k++)LIGHTS.push({g:3,s:[x+cos(k*PI/4)*r*.78,.2,-39.7+sin(k*PI/4)*r*.78],r:.07,e:1});
for(const y of SHELFY)LIGHTS.push({g:4,o:[-12.1,y-.16,-38.2],u:[0,0,28.4],v:[-.07,0,0],n:[-.25,-.97,0],e:1});
for(const[x,y,z]of LANT)LIGHTS.push({g:4,s:[x,y,z],r:1.15,e:.012});
LIGHTS.push({g:4,o:[12.9,12.0,-18.9],u:[0,0,6.4],v:[-.3,0,0],n:[0,-1,0],e:.55});
LIGHTS.push({g:4,o:[2.66,-.30,-29.6],u:[0,0,31],v:[0,-.10,0],n:[.94,-.34,0],e:.75});

/* ---------- light-mapped planes: origin, u and v spans, texels per unit ---------- */
export const PLATES={
  board:{o:[-2.6,0,4],u:[5.2,0,0],v:[0,0,-34],n:[0,1,0],d:9},
  right:{o:[2.7,TOP,6],u:[7.3,0,0],v:[0,0,-37],n:[0,1,0],d:9},
  left:{o:[-10.6,TOP,6],u:[4.7,0,0],v:[0,0,-37],n:[0,1,0],d:9},
  wall:{o:[-14.6,-.3,WALL],u:[26.6,0,0],v:[0,11.3,0],n:[0,0,1],d:9},
  back:{o:[-14.1,-3,-8.6],u:[0,0,-34.3],v:[0,15,0],n:[1,0,0],d:6},
};

/* ---------- colours (sRGB) ---------- */
const C={steel:'#b4afa6',dsteel:'#2b2a29',black:'#171514',walnut:'#4b2d1b',hinoki:'#d8ae80',bamboo:'#a98650',white:'#e8e0d1',cream:'#d9ccb2',cobalt:'#1b243c',celadon:'#8f9182',tenmoku:'#2c1a11',raku:'#15120f',oribe:'#2b2f24',rust:'#6d3420',copper:'#b9633b',iron:'#1b1b1c',enamel:'#7d140c',bisque:'#a98a66',indigo:'#1c2233',linen:'#c9bda5',straw:'#b18f4f'};
const mix=(o,c,t)=>{o.r+=(c[0]-o.r)*t;o.g+=(c[1]-o.g)*t;o.b+=(c[2]-o.b)*t}, H=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));

/* ---------- label atlas cells: col,row of an 8 x 4 grid (room-labels.webp) ---------- */
/** a label wrapped round a cylinder of radius r, height h, spanning ang radians, facing +z after ry */
function label(r,y,h,ang,cell,ry=0,taper=0){const n=r<.5?7:12,P=sheet(n,1,(u,v)=>{const a=PI/2+(.5-u)*ang;const q=r-taper*(v-.5);return[q*cos(a),y+(v-.5)*h,q*sin(a)]});const cx=cell%8,cy=cell>>3;for(let i=0;i<P.nv;i++){P.u[i*2]=(cx+.015+P.u[i*2]*.97)/8;P.u[i*2+1]=1-(cy+.015+(1-P.u[i*2+1])*.97)/4}paint(P,'#ffffff',.72,0,K.label);return ry?xf(P,M(0,0,0,0,ry)):P}
function card(w,h,cell,bend=0){const P=sheet(4,4,(u,v)=>[(u-.5)*w,(v-.5)*h,bend*(v-.5)*(v-.5)*4-bend*.5+.04*sin(u*7+cell)*bend]);const cx=cell%8,cy=cell>>3;for(let i=0;i<P.nv;i++){P.u[i*2]=(cx+.015+P.u[i*2]*.97)/8;P.u[i*2+1]=1-(cy+.015+(1-P.u[i*2+1])*.97)/4}return paint(P,'#ffffff',.85,0,K.label)}

/* ---------- ceramics ---------- */
const radial=(x,z,nx,nz)=>(x*nx+z*nz)/(hypot(x,z)+1e-6);
/** glaze: outside colour, inside colour, brown rim, bare foot, optional rings of blue */
const glaze=(out,inn,{rim='#7a4a28',foot=C.bisque,band,h=1,rough=.2,footY=.1,drip}={})=>{const I=H(inn),R=H(rim),F=H(foot),B=band&&H(band.c),D=drip&&H(drip.c);return(o,x,y,z,nx,ny,nz)=>{const q=radial(x,z,nx,nz),in_=q<-.05||(ny>.35&&y<h*.93);if(in_)mix(o,I,1);else if(D){const e=drip.y+drip.a*(noise(atan2(z,x)*drip.f+9,1.3,2)-.5);mix(o,D,sst(e-.03,e+.03,y))}
    if(B)for(const[a,b]of band.y)if(y>a&&y<b&&(band.in?in_:!in_))mix(o,B,.92);mix(o,R,.8*sst(h-.045,h-.01,y));if(!in_&&y<footY){mix(o,F,1);o.q=.85}else o.q=rough;const k=.94+.1*noise(x*3,y*3,z*3);o.r*=k;o.g*=k;o.b*=k}};
function bowl({r=1,h=.72,out=C.white,inn=out,seg=36,band,rim,rough=.18,shell=0}={}){const f=.12*h/.72;const o=curve([[r*.47,f],[r*.7,f+h*.1],[r*.91,h*.5],[r,h]],4),i=shell?[[r-.045,h-.012],[r*.93,h*.72]]:curve([[r-.045,h-.012],[r*.87,h*.52],[r*.64,f+h*.13],[r*.3,f+.05],[0,f+.045]],4);
  return paint(lathe(fil([[0,f*.7],[r*.38,f*.7],[r*.4,0,.015],[r*.47,0,.015],...o,...i],.02,2,.6),seg),out,.2,0,K.ceramic,glaze(out,inn,{h,band,rim,rough,footY:f*.8}))}
function plate({r=1.3,out=C.white,band,seg=40}={}){return paint(lathe(fil([[0,.035],[r*.5,.035],[r*.52,0,.012],[r*.58,0,.012],[r*.6,.045,.03],[r*.8,.07,.1],[r,.2,.012],[r-.03,.225,.012],[r*.79,.115,.1],[r*.5,.085,.05],[0,.08]],.02,2,.6),seg),out,.2,0,K.ceramic,(o,x,y,z,nx,ny)=>{const d=hypot(x,z)/r;if(band&&ny>0)for(const[a,b]of band.d)if(d>a&&d<b)mix(o,H(band.c),.9);mix(o,H('#8d6238'),.7*sst(.975,.995,d));o.q=.17})}
function cup({r=.5,h=1.25,out=C.cobalt,inn=C.white,seg=30,facet=0,drip}={}){let P=lathe(fil([[0,.04],[r*.72,.04],[r*.76,0,.01],[r*.86,0,.01],[r*.9,.06,.04],...curve([[r*.97,.2],[r,h*.45],[r*.96,h*.75],[r*.99,h-.02]],4),[r*.97,h+.01,.02],[r*.9,h-.02,.02],...curve([[r*.88,h*.7],[r*.9,h*.4],[r*.84,.22],[0,.16]],4)],.02,2,.5),seg);
  if(facet)P=displace(P,(x,y,z,nx,ny,nz)=>radial(x,z,nx,nz)>.3?-.035*abs(sin(atan2(z,x)*facet/2+y*1.2))*sst(.05,.25,y)*sst(h,h-.2,y):0);return paint(P,out,.16,0,K.ceramic,glaze(out,inn,{h:h+.01,rim:'#54341f',footY:.07,rough:.14,drip}))}
function teapot({r=.86,h=1.0,col=C.raku,rough=.32,kind=K.ceramic,handle='arch',knob=col}={}){const body=rev([[0,.03],[r*.5,.03],[r*.52,0,.01],[r*.6,0,.01],...curve([[r*.66,.05],[r*.96,h*.3],[r,h*.52],[r*.8,h*.86],[r*.46,h]],5),[r*.42,h+.05,.02],[r*.38,h],[0,h]],36,.03,.5);
  const lid=at(rev([[0,0],[r*.44,0],[r*.44,.04,.02],...curve([[r*.36,.09],[r*.16,.15],[.07,.17]],4),[.06,.22],[.12,.29,.05],[.1,.38,.05],[0,.4]],28),0,h+.03,0);
  const sp=tube(curve([[r*.8,h*.42,0],[r*1.12,h*.5,0],[r*1.32,h*.8,0],[r*1.52,h*.98,0]],5),t=>.2-.11*t,12,{cap:1});const L=[body,lid,sp];
  if(handle=='arch'){const q=[];for(let i=0;i<=16;i++){const a=PI*(i/16);q.push([-cos(a)*r*.86,h*.72+sin(a)*r*1.12,0])}L.push(tube(q,.055,8,{e:1.5}))}else L.push(tube(curve([[-r*.86,h*.72,0],[-r*1.35,h*.78,0],[-r*1.42,h*.45,0],[-r*.95,h*.28,0]],5),.07,8));
  return join(L.map(q=>paint(q,col,rough,0,kind,(o,x,y,z)=>{const k=.85+.35*noise(x*5,y*5,z*5);o.r*=k;o.g*=k;o.b*=k;o.q=rough*(.8+.5*noise(x*9+4,y*9,z*9))})))}
function eggs(){const e=lathe(curve([[0,-.29],[.13,-.265],[.225,-.13],[.235,.02],[.17,.21],[.08,.31],[0,.335]],2).map((q,i,a)=>{const p=a[max(0,i-1)],n=a[min(a.length-1,i+1)],x=n[0]-p[0],y=n[1]-p[1],l=hypot(x,y)||1;return[q[0],q[1],y/l,-x/l,i%2==0?1:0]}),20);return paint(e,'#ffffff',.42,0,K.food)}
function jarC({r=.42,h=1.0,col=C.tenmoku,drip,lid=C.walnut,cell,ry=0,seg=22}={}){const b=paint(rev([[0,0],[r*.82,0,.03],...curve([[r*.92,.08],[r,h*.35],[r*.96,h*.7],[r*.7,h*.9]],3),[r*.68,h,.02],[0,h]],seg,.03,.4,2),col,.22,0,K.ceramic,glaze(col,col,{rim:col,foot:C.bisque,footY:.05,rough:.2,drip,h:9}));
  const l=paint(at(rev([[0,0],[r*.76,0,.02],[r*.76,.1,.03],[0,.13]],seg,.02,1e9,2),0,h-.01,0),lid,.6,0,K.wood);const k=paint(at(rev([[0,0],[.07,0],[.09,.08,.03],[0,.11]],10,.02,1e9,1),0,h+.1,0),lid,.6,0,K.wood);return join(b,l,k,cell!=null?label(r*1.012,h*.44,h*.42,1.7,cell,ry,.0):null)}
/** glass storage jar with something in it, seen as one glossy solid */
function jarG({r=.42,h=1.1,fill='#8a5a2c',lid=C.steel,cell,ry=0,seg=22,lv=.72}={}){const F=H(fill);const b=paint(rev([[0,0],[r*.94,0,.04],[r,.06],[r,h*.8,.12],[r*.8,h*.93,.05],[r*.8,h,.01],[0,h]],seg,.03,.22,2),'#2a2d28',.07,0,K.ceramic,(o,x,y,z)=>{const n=noise(x*17,y*17,z*17);if(y<h*lv){mix(o,F,1);const k=.55+.8*n;o.r*=k;o.g*=k;o.b*=k}o.q=.06});
  return join(b,paint(at(rev([[0,0],[r*.86,0,.02],[r*.86,.17,.03],[0,.18]],seg,.02,1e9,2),0,h-.02,0),lid,.35,lid==C.steel||lid==C.copper?1:0,lid==C.steel?K.metal:lid==C.copper?K.copper:K.wood),cell!=null?label(r*1.012,h*.42,h*.42,1.75,cell,ry):null)}
function tin({r=.4,h=1,col='#24402c',cell,ry=0}={}){return join(paint(rev([[0,0],[r,0,.03],[r,h*.72,.0],[r*1.03,h*.72,.01],[r*1.03,h,.05],[0,h+.02]],24,.03,1e9,2),col,.34,.25,K.ceramic),label(r*1.05,h*.4,h*.5,2.2,cell??5,ry))}

/* ---------- metal ware ---------- */
const met=(P,c=C.steel,q=.3,k=K.metal,f)=>paint(P,c,q,1,k,f), cop=(P,q=.26)=>paint(P,C.copper,q,1,K.copper,(o,x,y,z,nx,ny)=>{const n=noise(x*1.7+3,y*1.7,z*1.7);const t=.82+.35*n-.25*sst(.35,0,y)*(ny<.5?1:0);o.r*=t;o.g*=t*(.94+.1*n);o.b*=t;o.q=q*(.75+.6*noise(x*4,y*4,z*4))});
function potB(r,h,lidOn,mat,{seg=36,knob='#1a1413',loop=true}={}){const L=[mat(rev([[0,0],[r*.95,0,.07],[r,.06,.05],[r,h-.06],[r*1.035,h-.03,.02],[r*1.035,h+.02,.02],[r*.965,h+.02,.015],[r*.955,h-.08],[r*.945,.1,.08],[0,.08]],seg,.03,.7,2))];
  if(lidOn){L.push(at(mat(rev([[0,0],[r*1.05,0,.015],[r*1.05,.05,.02],...curve([[r*.96,.1],[r*.5,.27],[.18,.33]],3),[0,.34]],seg,.02,.8,2)),0,h+.03,0),at(paint(rev([[0,0],[.08,0],[.07,.1,.03],[.17,.17,.05],[.16,.28,.05],[0,.31]],14,.03,1e9,2),knob,.35,.4,K.iron),0,h+.35,0))}
  if(loop)for(const s of[-1,1]){const q=[];for(let i=0;i<=12;i++){const a=PI*i/12;q.push([s*(r-.02+sin(a)*.3),0,-cos(a)*.3])}L.push(at(mat(tube(q,.05,6,{e:1.3,cap:1})),0,h*.8,0));for(const z of[-.3,.3])L.push(at(mat(cyl(.075,.05,8,.0)),s*(r+.0),h*.8,z,0,0,-s*PI/2))}return join(L)}
function pan({r=1,deep=.26,col='iron'}={}){const mt=col=='dull'?(P,q=.42)=>paint(P,'#5b4a3e',q,.9,K.iron,(o,x,y,z)=>{const n=.8+.4*noise(x*3,y*3,z*3);o.r*=n;o.g*=n;o.b*=n}):col=='iron'?(P,q=.5)=>paint(P,C.iron,q,.65,K.iron,(o,x,y,z,nx,ny)=>{if(ny>.6&&hypot(x,z)<r*.85){const n=noise(x*2.5,1,z*2.5);mix(o,[74,62,54],.45+.4*n);o.q=.36+.2*n}}):P=>cop(P);
  const b=mt(rev([[0,0],[r*.8,0,.06],[r,deep,.02],[r*.965,deep+.015,.015],[r*.78,.06,.08],[0,.05]],34,.02,.6,2));const h=mt(tube([[0,deep*.7,r*.9],[0,deep*1.1,r*1.15],[0,deep*1.35,r*1.6],[0,deep*1.4,r*2.25]],t=>.075-.02*sin(t*PI),8,{e:1.9,up:[0,1,0]}));return join(b,h,at(mt(ring(.08,.025,14,6)),0,deep*1.4,r*2.33))}
function ladle({L=1.7,r=.3,q=.2}={}){const bowlP=rev([...curve([[0,-r],[r*.55,-r*.83],[r*.92,-r*.4],[r,0]],3),[r*.95,.012,.01],...curve([[r*.88,-r*.38],[r*.52,-r*.77],[0,-r*.93]],3)],20,.01,1e9,1);
  return join(met(xf(bowlP,M(0,-L,.16,.25)),C.steel,.14),met(tube([[0,.0,.0],[0,-.5,.0],[0,-L*.8,-.02],[0,-L+.1,-.1],[0,-L,-.12]],t=>.042+.02*sin(t*3),6,{e:2.0,up:[1,0,0]}),C.steel,.26),met(tube(curve([[0,-.02,0],[0,.12,.01],[0,.2,-.07],[0,.13,-.15],[0,.04,-.14]],3),.024,6),C.steel,.26))}
function skimmer({L=1.7,r=.42}={}){const d=paint(lathe(fil([[0,-.07],[r*.6,-.055],[r,0],[r*.99,.02],[r*.6,-.035],[0,-.05]],.02,2,.12),26),C.steel,.3,1,K.metal,(o,x,y,z)=>{const g=hypot(x,z)/r;if(g>.22&&g<.9&&cos(13*atan2(z,x)+PI*floor(g*5))>.3){o.r*=.18;o.g*=.18;o.b*=.17;o.m=.2}});return join(xf(d,M(0,-L,.12,PI/2+.15)),met(tube([[0,0,0],[0,-L*.7,0],[0,-L+r*.9,.08]],.04,6,{e:1.8,up:[1,0,0]}),C.steel,.28),met(tube(curve([[0,-.02,0],[0,.12,.01],[0,.2,-.07],[0,.13,-.15]],3),.024,6),C.steel,.26))}
function whisk(){const L=[paint(tube([[0,0,0],[0,-.7,0]],.07,10),C.steel,.3,1,K.metal)];for(let k=0;k<6;k++){const a=k*PI/6,q=[];for(let i=0;i<=10;i++){const t=i/10*TAU*.5;q.push([sin(t)*.26*cos(a),-.7-.95*(1-cos(t))/2*1.0,sin(t)*.26*sin(a)])}for(let i=9;i>=0;i--){const t=i/10*TAU*.5;q.push([-sin(t)*.26*cos(a),-.7-.95*(1-cos(t))/2,-sin(t)*.26*sin(a)])}L.push(met(tube(q,.013,3,{cap:0}),C.steel,.2))}return join(L)}
function knife({L=2.4,w=.42,hc='#5a3420',tip=.55,sp=.03}={}){const bl=extr([[0,-w],[L-tip,-w],[L-.12,-w*.35],[L,0],[0,.02]],sp*2,.012,[L*.45,-w*.45]);const n=met(bl,'#c2c4c6',.2,K.metal,(o,x,y,z)=>{if(y<-w*.62){o.q=.1;o.r=214;o.g=216;o.b=218}else o.q=.24});
  const h=paint(at(box(1.15,.24,.17,.075,{s:3,nx:2}),-.62,-.08,0),hc,.45,0,K.wood),f=paint(at(box(.2,.27,.2,.08,{s:2}),-.1,-.08,0),'#141210',.25,0,K.ceramic);return join(n,h,f)}

/** drawn on medium and high only */
let all=false; // on phones too: there the simple shapes are all there is
const bare=P=>{if(all)return P;P=P.clone();P.l=[];return P};
/** thin shells inside each other: with fewer corners they would cut through one another */
const round=P=>{if(all){P=P.clone();P.l=null}return P};
/* ---------- wood, bamboo, cloth ---------- */
const wd=(P,c,q=.5,j=.16)=>paint(P,c,q,0,K.wood,(o,x,y,z,nx,ny,nz,u,v)=>{const k=1-j*.5+j*noise(x*1.3+7,y*1.3,z*1.3);o.r*=k;o.g*=k;o.b*=k});
function steamer(n=2,r=1.15,h=.62){const L=[],bm=(P,c=C.bamboo)=>paint(P,c,.55,0,K.bamboo,(o,x,y,z)=>{const k=.85+.25*noise(atan2(z,x)*9,y*3,1);o.r*=k;o.g*=k;o.b*=k});for(let i=0;i<n;i++)L.push(at(join(bm(rev([[r*.93,.03],[r*.95,0,.01],[r,0,.02],[r,h-.05,.02],[r*.95,h-.03,.01],[r*.93,h-.1]],32,.02,.4,1)),bm(rev([[r,.06],[r*1.03,.06,.01],[r*1.03,.2,.01],[r,.2]],32,.01,1e9,1),'#9a7436')),0,i*h,0));
  const lid=bm(rev([[r*.98,0],[r*1.045,0,.02],[r*1.045,.2,.03],...curve([[r*.98,.25],[r*.55,.36],[0,.4]],3)],32,.02,.5,2),'#b3925a');L.push(at(lid,0,n*h-.06,0));const q=[];for(let i=0;i<=8;i++){const a=PI*i/8;q.push([-cos(a)*.2,.33+sin(a)*.12,0])}L.push(at(bm(tube(q,.035,6),'#80602c'),0,n*h-.03,0));return join(L)}
const hoop=P=>paint(P,'#6a5136',.38,1,K.copper);
function tub(r=1.05,h=.95){const n=22;const P=paint(rev([[0,.1],[r*.88,.1],[r*.89,0,.02],[r*.97,0,.02],[r,h,.025],[r*.93,h,.025],[r*.885,.2,.02],[0,.18]],44,.02,.5,1),C.hinoki,.6,0,K.wood,(o,x,y,z,nx,ny)=>{const a=(atan2(z,x)/TAU+.5)*n,i=floor(a),f=a-i,k=(.86+.2*noise(i*7.3,3.1,0))*(1-.45*(1-sst(0,.06,f)*sst(1,.94,f))*(abs(ny)<.7?1:0));o.r*=k;o.g*=k;o.b*=k});
  return join(P,hoop(at(rev([[r*.975,0],[r*1.0,0,.01],[r*1.01,.1,.01],[r*.985,.1]],44,.01,1e9,1),0,.14,0)),hoop(at(rev([[r*.99,0],[r*1.015,0,.01],[r*1.025,.1,.01],[r*1.0,.1]],44,.01,1e9,1),0,h-.3,0)))}
function basket(r=1.0,h=.42){return paint(displace(lathe(fil([[0,0],[r*.7,0,.12],[r,h,.03],[r*.95,h+.01,.03],[r*.68,.07,.12],[0,.06]],.03,2,.12),56),(x,y,z)=>.022*sin(atan2(z,x)*28)*sin((y+hypot(x,z))*42)),C.bamboo,.65,0,K.bamboo,(o,x,y,z)=>{const s=sin(atan2(z,x)*28)*sin((y+hypot(x,z))*42),k=.72+.3*s;o.r*=k;o.g*=k;o.b*=k})}
function barrel(r=1.25,h=2.1,cell=6){const b=paint(rev([[0,0],[r*.86,0,.08],...curve([[r*.93,.1],[r,h*.5],[r*.93,h-.1]],4),[r*.86,h,.08],[0,h]],36,.05,.3),C.straw,.85,0,K.bamboo,(o,x,y,z)=>{const k=.75+.4*noise(atan2(z,x)*30,y*1.2,2);o.r*=k;o.g*=k;o.b*=k});const L=[b];for(const y of[.32,.5,h-.5,h-.32])L.push(paint(at(ring(r*.975,.05,40,6),0,y,0),'#c9ae74',.9,0,K.bamboo));L.push(label(r*1.005,h*.5,h*.46,1.5,cell));return join(L)}
function towelFold(w=1.9,d=1.25,h=.34,c=C.linen,st=C.indigo){const n=3,L=[];for(let i=0;i<n;i++)L.push(at(displace(box(w-.05*i,h/n,d-.04*i,h/n*.48,{s:2,nx:7,nz:5,skip:i?'-y':'-y+y'}),(x,y,z,nx,ny,nz)=>.022*(noise(x*2+i*7,z*2,1)-.5)+.01*(noise(x*7,z*7,i)-.5)),0,h/n*(i+.5),0,0,.015*(i-1)));return join(L.map(q=>paint(q,c,.92,0,K.cloth,(o,x,y,z)=>{const s=abs(abs(x)-w*.33);if(s<.07||(s>.11&&s<.13))mix(o,H(st),.85)})))}
/** rolled cloth, axis along x */
function roll(c,L=1.0,q=.15){return paint(at(rev([[0,.03],[q*.4,0,.0],[q*.45,.03,.0],[q,0,.03],[q,L,.03],[q*.45,L-.03,0],[q*.4,L,0],[0,L-.03]],10,.03,1e9,1),0,0,0,0,0,-PI/2),c,.95,0,K.cloth)}
/** cloth hanging over a rail at the top: two layers with folds */
function towelHang(w=1.7,L=2.6,c=C.linen,st=C.indigo,sd=1){const f=(u,v)=>{const a=v*(2*L*.94),top=L*.94,s=a<top?1:-1,y=a<top?a-top:top-a,t=min(1,-y/1.2),x=(u-.5)*w*(1-.05*t);const fold=.09*sin(u*TAU*2.1+sd)*t+.05*sin(u*TAU*3.7+sd*2+y)*t;return[x+.03*sin(y*3+sd)*t,y*(1-.0),s*(.09+.03*t)*(-1)+fold]};return paint(sheet(26,28,f,.045,w,2*L),c,.93,0,K.cloth,(o,x,y,z)=>{const s=abs(y+L*.74);if(s<.09||(s>.14&&s<.17)||(s>.21&&s<.235))mix(o,H(st),.85)})}
function crate(w=1.5,h=.75,d=1.5,c=C.hinoki,t=.1){return wd(join(at(box(w,h,t,.02,{s:1}),0,h/2,d/2-t/2),at(box(w,h,t,.02,{s:1}),0,h/2,-d/2+t/2),at(box(t,h,d-2*t,.02,{s:1}),w/2-t/2,h/2,0),at(box(t,h,d-2*t,.02,{s:1}),-w/2+t/2,h/2,0),at(box(w-2*t,t,d-2*t,.01,{s:1}),0,t/2+.02,0)),c,.6)}

/* ---------- food ---------- */
function onions(n=13,L=3.6){const r=rng(31),o=[];for(let i=0;i<n;i++){const y=.1+floor(i/6)*.17,z=(i%6-2.5)*.19+(r()-.5)*.08,l=L*(.86+r()*.2),b=(r()-.5)*.35,q=[];for(let k=0;k<=7;k++){const t=k/7;q.push([-l/2+l*t,y+.05*sin(t*3+i),z+b*t*t*.5])}o.push(paint(tube(q,t=>.055+.03*sst(.12,.0,t)-.02*sst(.75,1,t),7,{cap:1}),'#6c7a42',.42,0,K.leaf,(o,x)=>{const t=(x+l/2)/l;mix(o,[236,236,214],sst(.42,.16,t));mix(o,[46,66,34],.55*sst(.5,.95,t))}))}o.push(paint(xf(ring(.36,.035,22,5),M(.1,.22,0,0,0,PI/2,[.62,1,1.45])),'#3a3f52',.5,0,K.cloth));return join(o)}
function chili(sd){const r=rng(sd*77+5),q=[];const b=.25+r()*.35;for(let k=0;k<=7;k++){const t=k/7;q.push([.95*t,.07,b*t*t])}return join(paint(tube(q,t=>.075*sqrt(max(0,1-t*t*.98))+.006,8,{cap:1}),'#6b160d',.16,0,K.food),paint(tube([[-.02,.07,0],[-.12,.09,-.02],[-.24,.15,-.03]],t=>.045-.02*t,6,{cap:1}),'#4d7a2a',.5,0,K.leaf))}
function yuzu(c='#b58a3a'){return paint(displace(lathe(curve([[0,-.33],[.2,-.3],[.36,-.12],[.375,.08],[.26,.28],[.09,.36],[0,.345]],4).map((q,i,a)=>{const p=a[max(0,i-1)],n=a[min(a.length-1,i+1)],x=n[0]-p[0],y=n[1]-p[1],l=hypot(x,y)||1;return[q[0],q[1],y/l,-x/l,i%2==0?1:0]}),26),(x,y,z)=>.012*(noise(x*16,y*16,z*16)-.5)+.02*(noise(x*3,y*3,z*3)-.5)),c,.36,0,K.food,(o,x,y)=>{if(y>.33)mix(o,[88,92,40],.9)})}
function ginger(){const L=[[0,0,0,.34,.24,.22],[.42,.03,.08,.3,.2,.19],[.2,.02,-.26,.2,.17,.2],[-.34,.0,.2,.22,.17,.17],[.72,.05,-.08,.18,.15,.16]];return join(L.map(([x,y,z,a,b,c],i)=>paint(at(displace(xf(lathe(fil([[0,-1],[.5,-.87],[.87,-.5],[1,0],[.87,.5],[.5,.87],[0,1]],.4,2),18),M(0,0,0,0,0,PI/2,[b,a,c])),(x,y,z)=>.05*(noise(x*5+i*3,y*5,z*5)-.5)),x,.2+y,z),'#c99f62',.62,0,K.food,(o,x,y,z)=>{const k=.8+.3*noise(x*22,y*4,z*4);o.r*=k;o.g*=k;o.b*=k})))}
function daikon(){return join(paint(xf(displace(lathe(fil([[0,0],[.16,.1],[.3,.7],[.39,1.7],[.4,2.7],[.34,3.2],[.2,3.32],[0,3.3]],.2,3,.3),24),(x,y,z)=>.02*(noise(x*3,y*3,z*3)-.5)),M(0,.39,0,0,0,-PI/2)),'#ece6d6',.4,0,K.food,(o,x,y,z)=>{mix(o,[150,176,108],.6*sst(2.5,3.3,x));const k=.93+.1*noise(x*9,y*2,z*2);o.r*=k;o.g*=k;o.b*=k}),...[0,1,2,3,4].map(i=>paint(tube(curve([[3.25,.39,0],[3.8,.5+.1*i,(i-2)*.12],[4.5,.42+.12*i,(i-2)*.32]],4),t=>.06*(1-t*.6),6,{e:.5,cap:1}),'#4f7d30',.5,0,K.leaf)))}
function shiitake(s=1){return join(paint(rev([[0,.2],...curve([[.18,.18],[.4,.2],[.44,.27],[.34,.42],[.16,.5],[0,.51]],3)],20,.02,1e9),'#5a3621',.6,0,K.food,(o,x,y,z)=>{const n=noise(x*9,y*3,z*9);if(n>.62&&y>.3)mix(o,[196,162,118],.7)}),paint(rev([[0,0],[.1,0,.02],[.09,.2],[0,.2]],10,.02,1e9,1),'#d9c6a0',.7,0,K.food))}
function mochi(){return paint(displace(rev([[0,0],[.34,0,.12],[.42,.16,.12],[.3,.32,.14],[0,.36]],24,.05,1e9,3),(x,y,z)=>.015*(noise(x*4,y*4,z*4)-.5)),'#efe6d6',.55,0,K.food)}
function daruma(){return paint(rev([[0,0],[.42,0,.1],...curve([[.55,.12],[.62,.45],[.5,.85],[.36,1.1]],4),[0,1.3]],28,.12,.25,3),'#43180f',.4,0,K.ceramic,(o,x,y,z)=>{const a=atan2(x,z),fx=a/.62,fy=(y-.78)/.27,f=fx*fx+fy*fy;if(f<1&&z>0){mix(o,[168,146,116],1);const ex=abs(a)-.27,ey=y-.82;const e=(ex*ex)/(.12*.12)+(ey*ey)/(.075*.075);if(e<1.7)mix(o,[20,16,14],1);if(e<1)mix(o,[205,194,172],1);if(e<.22)mix(o,[15,12,12],1);if(abs(y-1.0-abs(a)*.12)<.028&&abs(a)>.08&&abs(a)<.5)mix(o,[20,16,14],1);if(abs(y-.63)<.02&&abs(a)<.14)mix(o,[70,20,16],1)}else if(f<1.18&&z>0)mix(o,[201,150,50],.9);if(abs(a)<.5&&y<.42&&y>.1&&abs(sin(a*9)*.05+y-.26)<.03)mix(o,[212,160,58],.9)})}

/* ---------- bottles ---------- */
const BP=[[0,0],[.47,0,.04],[.53,.06,.05],[.54,2.35,.0],...curve([[.54,2.4],[.5,2.72],[.35,3.05],[.23,3.32]],5),[.2,3.72,.02],[.25,3.74,.02],[.25,3.93,.03],[.19,3.95,.02],[.17,3.7],[0,3.68]];
const sm=(P,k)=>P.map(q=>[q[0]*k,q[1]*k,q[2]===-1?-1:(q[2]??.03)*k]);
const BL=[[.5,0,0],[.54,.07,-1],[.54,2.35,-1],[.47,2.78,-1],[.27,3.3,-1],[.2,3.72,0],[.25,3.76,0],[.25,3.95,0]];
export const bottleP=()=>rev(BP,36,.03,.3), BR=.54;
const TK=[[0,0],[.36,0,.03],...curve([[.4,.05],[.5,.4],[.46,.85],[.24,1.2],[.17,1.45],[.2,1.62]],5),[.27,1.7,.02],[.23,1.7,.02],[.13,1.45],[0,1.4]];
function capP(c='#4a110c'){return paint(rev([[0,-.12],[.27,-.12,.02],[.275,.2,.03],[.26,.26,.05],[0,.28]],20,.03,1e9,2),c,.3,0,K.ceramic)}

/* ====================================================================== */
export function buildSet({full=0}={}){all=!!full;
  const r=rng(91), B=new Bag(PLANES,ids,([a,b,c])=>c>8||a>10.2||b<-10.4), W={whole:1}, S={cut:1};
  const glass=[], spots=[];                         // bottles are drawn by the glass shader; spots = wet places for drips
  /* ---- counters: right slab, left slab, trough, carcass ---- */
  const stone=(P)=>paint(P,'#d8cdba',.34,0,K.ceramic), dk=(P,q=.5)=>paint(P,C.dsteel,q,.6,K.metal);
  B.add('right',stone(box(7.2,.42,37,.07,{s:3,skip:'-y'})),M(6.32,TOP-.21,-12.5));
  B.add('left',stone(box(4.6,.42,37,.07,{s:3,skip:'-y'})),M(-8.2,TOP-.21,-12.5));
  B.add('solid',dk(box(6.9,8,36.4,.05,{s:1,nz:12,ny:3,skip:'-y+y'})),M(6.3,-5.1,-12.4));B.add('solid',dk(box(4.4,8,36.4,.05,{s:1,nz:12,ny:3,skip:'-y+y'})),M(-8.2,-5.1,-12.4));
  B.add('solid',dk(box(5.0,8,43,.05,{s:1,nz:12,ny:3,skip:'-y+y'})),M(0,-4.62,-8.6));
  // trough walls: folded steel with a rolled rim
  const wallS=(x,s)=>{const q=[[0,-3.2],[0,-.5],[.0,0],[-.03*s,.05],[-.1*s,.07],[-.17*s,.05],[-.19*s,0],[-.19*s,-.35]];const n=q.length-1;return paint(sheet(74,n,(u,v)=>{const i=min(n-1,floor(v*n)),t=v*n-i,a=q[i],b=q[i+1];return[x+a[0]+(b[0]-a[0])*t,TOP+.02+a[1]+(b[1]-a[1])*t,(s>0?6-u*36:-30+u*36)]},0,36,3),C.steel,.24,1,K.metal)};
  B.add('solid',wallS(-2.96,-1));B.add('solid',wallS(-5.8,1));
  B.add('solid',paint(sheet(8,60,(u,v)=>[-5.8+u*2.84,-3.15,6-v*36],0,2.84,36),'#6d7472',.35,1,K.metal));B.add('solid',met(box(3.2,3.2,.12,.05,{nx:4,ny:3})),M(-4.38,-2.2,-30.02));
  // divider bars and a tap at the far end of the trough
  for(const z of[-8.5,-19.5]){B.add('solid',met(at(box(3.02,.09,.16,.03,{nx:6}),0,0,0),C.steel,.22),M(-4.38,TOP+.1,z))}
  B.add('solid',met(join(rev([[0,0],[.26,0],[.26,.07],[.13,.1],[.12,.5],[0,.5]],24),tube(curve([[0,.45,0],[0,1.7,0],[0,2.35,.25],[0,2.45,.85],[0,2.15,1.25],[0,1.85,1.32]],6),.085,12),at(cyl(.11,.12,14),0,1.78,1.32,.2),at(tube([[0,0,0],[.35,.1,0],[.62,.14,0]],.045,8),.1,.62,0)),C.steel,.13),M(-6.35,TOP,-27.6,0,PI/2-.15));

  /* ---- backdrop: slab wall, tiles, hood, rail, stove ---- */
  B.add('wall',paint(sheet(26,11,(u,v)=>[-14.6+26.6*u,-.3+11.3*v,WALL],0,26.6,11.3),'#77704a',.16,0,K.ceramic),null,{cut:1,kind:0});
  B.add('solid',paint(box(31,30,2.0,.0,{nx:1}),'#3a352f',.9,0,K.cut),M(0,4,WALL-1.02),S);
  // canopy hood: front band, lip, sloped baffles, ends
  const st=(P,q=.3,c=C.steel)=>met(P,c,q);
  B.add('hood',st(box(28.6,1.3,.5,.06,{s:3,nx:44,ny:2}),.3),M(-.6,10.78,-37.55),S);
  B.add('hood',st(box(28.6,.12,.62,.04,{s:2,nx:44}),.26),M(-.6,10.12,-37.5),S);
  B.add('hood',st(box(28.6,.3,5.4,.04,{s:1,nx:24,nz:5}),.45,'#5b5852'),M(-.6,11.2,-40.2),S);
  for(const x of[-14.8,13.55])B.add('hood',st(box(.16,2.0,5.4,.05,{ny:3,nz:5}),.32),M(x,10.45,-40.2),S);
  B.add('hood',st(box(28.4,.1,.5,.03,{s:1,nx:24}),.35,'#8d887e'),M(-.6,9.72,-42.45),S);
  const slat=met(box(.13,.34,4.45,.04,{s:1,nz:3,skip:'+y-z'}),'#8a8479',.33);for(let x=-14.4;x<13.2;x+=.44)B.add('hood',slat,M(x,10.28,-40.0,.13),W);
  const dash=paint(box(.92,.07,.1,.02,{s:1}),'#ffffff',.5,0,0);for(let x=-14;x<13.2;x+=1.32)B.add('lamp',paint(dash.clone(),[255,214,158],.5,0,1),M(x,10.22,-37.95),W);
  for(const[a,b]of HOODBARS)B.add('lamp',paint(box(b-a,.13,.2,.05,{s:2}),[255,238,214],.5,0,2),M((a+b)/2,10.03,-37.5),S);
  // rail with ladles, pans, skimmers
  B.add('solid',met(tube([[-13.6,0,0],[0,0,0],[13.1,0,0]],.055,10),C.steel,.18),M(0,7.7,-42.1),{cut:1});for(const x of[-13,-6.6,0,6.4,12.6])B.add('solid',met(box(.12,.2,.8,.04),C.steel,.25),M(x,7.7,-42.5),W);
  {const L=[[-12.6,'p',.95],[-10.9,'l'],[-9.9,'l'],[-8.9,'s'],[-7.4,'c',.8],[-5.9,'l'],[-5.0,'w'],[-4.1,'l'],[-2.4,'p',1.05],[2.1,'l'],[3.05,'l'],[4.0,'s'],[5.7,'p',1.12],[7.3,'l'],[8.2,'c',.7],[9.5,'l'],[10.4,'w'],[11.5,'p',.85],[12.6,'l']];
    for(const[x,k,q]of L){const y=7.62,z=-42.0;if(k=='l')B.add('solid',ladle({L:1.45+r()*.45,r:.27+r()*.08}),M(x,y,z,0,(r()-.5)*.5,(r()-.5)*.05),W);else if(k=='s')B.add('solid',skimmer({L:1.6+r()*.3}),M(x,y,z,0,(r()-.5)*.3),W);else if(k=='w')B.add('solid',bare(whisk()),M(x,y,z,0,r()*3,(r()-.5)*.06),W);else B.add('solid',pan({r:q,deep:.22,col:k=='c'?'dull':'iron'}),M(x,y-q*2.33,z-.36,-PI/2+.06,0,(r()-.5)*.08),W)}}
  // steel splashback, stove top, fronts
  B.add('solid',st(box(27.9,2.55,.12,.05,{s:2,nx:56,ny:6,skip:'-z-y'}),.34,'#a9a49b'),M(-.8,1.05,-42.72),S);B.add('solid',st(box(27.9,.07,.42,.03,{s:2,nx:40}),.2),M(-.8,2.33,-42.6),S);
  B.add('solid',st(box(28.2,.26,5.6,.07,{s:2,nx:84,nz:16,skip:'-y-z'}),.27,'#b2ada3'),M(-.7,-.33,-40.1),S);
  B.add('solid',paint(box(28,8.6,5.1,.03,{s:1,nx:20,ny:4,skip:'-y+y'}),'#1c1b1b',.6,.4,K.metal),M(-.7,-4.8,-40.2),S);
  for(let i=0;i<11;i++){const x=-13.35+i*2.53;B.add('solid',paint(box(2.44,3.4,.14,.05,{s:2,nx:3,ny:3,skip:'-z'}),'#4b4a49',.38,.75,K.metal),M(x,-2.3,-37.6),W);B.add('solid',paint(box(2.44,4.2,.14,.05,{s:1,nx:2,ny:2,skip:'-z'}),'#3d3c3b',.42,.75,K.metal),M(x,-6.2,-37.6),W);
    B.add('solid',paint(join(rev([[.2,0],[.2,.05,.015],[0,.05]],14,.02,1e9,1),at(rev([[.15,0],[.165,.05],[.15,.26,.04],[0,.27]],14,.03,1e9,2),0,.04,0),at(box(.035,.02,.22,.008,{s:1}),0,.31,.05)),'#121110',.32,.3,K.iron),M(x+.02,-1.0,-37.54,PI/2),W);B.add('solid',met(tube([[-.75,0,0],[.75,0,0]],.05,8),C.steel,.22),M(x,-3.5,-37.3),W);for(const s of[-.6,.6])B.add('solid',met(cyl(.035,.24,8,.01),C.steel,.3),M(x+s,-3.5,-37.54,PI/2),W)}
  B.add('solid',met(tube([[-13.7,0,0],[0,0,0],[12.6,0,0]],.06,10),C.steel,.16),M(0,-.62,-36.95),{cut:1});for(let x=-13;x<13;x+=4.3)B.add('solid',met(box(.09,.12,.5,.03,{s:1}),C.steel,.3),M(x,-.62,-37.15),W);
  B.add('solid',towelHang(1.7,2.7,C.linen,C.indigo,1),M(5.3,-.56,-36.95),W);B.add('solid',towelHang(1.35,2.1,'#262c3a','#b8ae9a',2.2),M(-6.0,-.56,-36.95),W);
  // burners and pots
  BURN.forEach(([x,q],i)=>{const g=join(paint(rev([[q*.55,0],[q*.62,0],[q*.62,.07,.02],[q*.74,.09,.02],[q*.74,.17,.02],[q*.5,.19,.02],[q*.5,0]],24,.02,1e9,1),'#2d2a27',.45,.7,K.iron),...[0,1,2,3,4,5].map(k=>paint(box(q*1.05,.09,.1,.025,{s:1,skip:'-y'}),C.iron,.6,.5,K.iron)).map((p,k)=>xf(xf(p,M(q*.72,.27,0)),M(0,0,0,0,k*PI/3))),paint(at(ring(q*1.2,.05,24,5),0,.06,0),C.iron,.6,.5,K.iron));B.add('solid',g,M(x,-.2,-39.7),W)});
  const PY=.12;B.add('solid',potB(1.25,1.55,1,P=>met(P,C.steel,.24)),M(-11.7,PY,-39.7,0,.4),W);B.add('solid',potB(1.55,2.75,0,P=>met(P,'#b7b0a4',.22)),M(-7.7,PY,-39.7,0,.2),W);B.add('solid',potB(1.02,1.2,1,cop,{knob:C.copper}),M(-3.4,PY,-39.7,0,.9),W);
  B.add('solid',join(at(pan({r:.98,deep:.42,col:'copper'}),0,0,0)),M(3.3,PY,-39.7,0,PI*.62),W);B.add('solid',potB(1.5,2.15,1,cop),M(7.5,PY,-39.7,0,.3),W);B.add('solid',potB(1.2,1.0,1,P=>paint(P,'#1f1d1b',.2,0,K.ceramic),{knob:C.copper}),M(11.0,PY,-39.7,0,.5),W);
  B.add('solid',paint(at(cyl(1.47,.05,40,.01),0,0,0),'#6a3c17',.09,0,K.ceramic,(o,x,y,z)=>{const n=noise(x*4,z*4,3);if(n>.66)mix(o,[190,140,72],.6)}),M(-7.7,PY+2.45,-39.7),W);
  // things standing against the splashback
  for(const[x,p]of[[-13.3,jarC({r:.38,h:.95,col:C.white,cell:8,lid:C.bamboo})],[-9.9,jarC({r:.36,h:.9,col:C.celadon,cell:9})],[-5.55,jarC({r:.4,h:1.0,col:C.tenmoku,cell:10})],[-1.0,jarG({r:.36,h:1.1,fill:'#9a3a16',cell:11})],[1.35,jarC({r:.42,h:.95,col:C.white,cell:12,lid:C.bamboo})],[5.35,jarG({r:.36,h:1.2,fill:'#c9b07a',cell:13})],[9.35,jarC({r:.4,h:1.05,col:C.rust,cell:14})],[12.6,jarG({r:.4,h:1.25,fill:'#3a2416',cell:15})]])B.add('solid',thin(p),M(x,-.19,-42.1,0,(r()-.5)*.5),W);
  // order tickets clipped to the hood lip
  B.add('solid',met(box(6.4,.16,.1,.03,{nx:6}),C.steel,.25),M(8.6,10.95,-37.22),W);for(let i=0;i<6;i++)B.add('solid',card(.62,1.15,24+i,.12),M(6.0+i*1.02,10.3,-37.12+.02*(i%2),.04,(r()-.5)*.2,(r()-.5)*.09),W);

  /* ---- right: steel fridge wall ---- */
  const FX=11.7;for(let u=0;u<4;u++){const z=-40.2+u*5.3+2.5;/* body */B.add('steel',st(box(2.6,26,5.18,.08,{s:2,nz:2,ny:9,skip:'+x-y'}),.36,'#8f8a82'),M(FX+1.5,3,z),S);
    if(u==3)break;for(const s of[-1,1]){const cz=z+s*1.27;for(const[y0,y1]of[[4.35,14.6],[-7.4,4.15]])B.add('steel',st(box(.2,y1-y0,2.42,.07,{s:2,nz:5,ny:15,skip:'+x'}),.3,'#b3ada3'),M(FX+.02,(y0+y1)/2,cz),S);
      // handles beside the centre split
      for(const[y0,y1,c]of[[5.4,9.2,C.steel],[-1.1,2.6,C.steel]]){const hz=z+s*.27;B.add('solid',met(box(.13,y1-y0,.17,.055,{s:2,ny:5}),c,.2),M(FX-.42,(y0+y1)/2,hz),W);for(const y of[y0+.35,y1-.35])B.add('solid',met(box(.38,.12,.12,.03,{s:1}),c,.25),M(FX-.24,y,hz),W)}}
    B.add('solid',paint(box(.03,.34,.8,.012,{s:1}),'#0d0c0c',.15,.1,K.ceramic),M(FX-.09,10.4,z-1.3),W);B.add('lamp',paint(box(.02,.12,.3,.005,{s:1}),[255,96,40],.5,0,3),M(FX-.11,10.4,z-1.3),W);
    for(let k=0;k<7;k++)B.add('steel',st(box(.12,.16,4.7,.04,{s:1,nz:4}),.4,'#7d7870'),M(FX+.05,15.1+k*.28,z,0,0,.5),W)}
  // glass-fronted sake cooler, only seen in wide windows
  {const z=-15.75,G=C.black;B.add('solid',paint(box(.24,.5,5.1,.05,{nz:3}),G,.4,.5,K.metal),M(FX,-1.6,z));B.add('solid',paint(box(.24,.6,5.1,.05,{nz:3}),G,.4,.5,K.metal),M(FX,12.4,z));for(const s of[-2.42,0,2.42])B.add('solid',paint(box(.24,14.4,.3,.05,{ny:8}),G,.4,.5,K.metal),M(FX,5.4,z+s));
    B.add('solid',paint(box(.1,14,5.1,.0,{s:1,nz:8,ny:20}),'#3c4346',.5,.3,K.metal),M(FX+2.4,5.4,z));for(let i=0;i<4;i++)B.add('solid',met(box(2.2,.06,4.9,.02,{s:1,nz:8,nx:3}),C.steel,.35),M(FX+1.3,-1.2+i*3.35,z));B.add('lamp',paint(box(.24,.08,4.6,.03,{s:1}),[255,226,188],.5,0,4),M(FX+1.4,12.05,z));
    const bt=['#122a1b','#2a120a','#1a2f3f','#3a2208','#20140e'];const base=lathe(fil(sm(BL,.72),.02,1,.9),14);for(let i=0;i<4;i++)for(let k=0;k<4;k++){const c=bt[floor(r()*5)],s=.95+r()*.12;B.add('solid',join(paint(base.clone(),c,.08,0,K.ceramic),at(thin(capP(['#4a110c','#6d5228','#a39a88','#1c2233'][floor(r()*4)])),0,2.84,0,0,0,0,.7),label(.72*BR*1.015,1.0,.95,2.3,[0,1,2,3,4,16,17][floor(r()*7)],-PI/2+(r()-.5)*.5)),M(FX+1.0+(r()-.5)*.3,-1.16+i*3.35,z-1.85+k*1.23,0,0,0,s))}}
  B.add('solid',paint(box(2.6,30,8,.05,{s:1,ny:6,nz:4}),'#6f6350',.8,0,K.ceramic),M(FX+1.4,4,-8.9));

  /* ---- left: rack of shelves ---- */
  B.add('back',paint(sheet(18,8,(u,v)=>[-14.1,-3+15*v,-8.6-34.3*u],0,34.3,15),'#665f40',.2,0,K.ceramic),null,{cut:1,kind:0});
  B.add('solid',paint(box(.5,30,36,.0,{s:1}),'#241f1a',.9,0,K.cut),M(-14.4,4,-26),S);
  const bl=(P,q=.42)=>paint(P,'#1d1c1b',q,.7,K.iron);
  for(let z=-38.6;z<-8;z+=7.45)for(const x of[-14.0,-11.25])B.add('solid',bl(box(.16,22,.16,.03,{s:1,ny:16})),M(x,4,z),S);
  for(const y of[...SHELFY,11.1]){B.add('solid',wd(box(2.72,.17,30.4,.035,{s:1,nz:36,nx:3,skip:'-x'}),C.walnut,.42,.3),M(-12.62,y,-23.7),S);for(const x of[-11.22])B.add('solid',bl(box(.07,.26,30.4,.02,{s:1,nz:18,skip:'-x'})),M(x,y-.02,-23.7),S);if(y<11)B.add('lamp',paint(box(.07,.05,28.4,.015,{s:1}),[255,190,110],.5,0,5),M(-12.13,y-.12,-24),S)}
  // what stands on them
  const dish=(q,n)=>paint(lathe(fil(q,.02,1),n,{step:2}),'#ffffff',.2,0,K.ceramic,(o,x,y,z)=>{const k=.92+.12*noise(x*4,y*4,z*4);o.r*=k;o.g*=k;o.b*=k});
  const bowlS=dish([[.3,0,0],[.34,.07,0],[.56,.2,-1],[.69,.4,-1],[.72,.5,0],[.68,.5,0],[.6,.3,-1],[.3,.14,-1],[0,.12]],18),cupS=dish([[.25,0,0],[.3,.08,-1],[.33,.36,-1],[.33,.72,0],[.295,.72,0],[.28,.3,-1],[0,.2]],14),plateS=dish([[.56,0,0],[.6,.045,0],[.95,.18,0],[.93,.205,0],[.6,.1,-1],[0,.08]],20);const iB=[],iC=[],iP=[];
  const top3=(P,s)=>s==3?bare(P):P;
  const mk=[()=>jarC({r:.44,h:1.15,col:C.tenmoku,cell:8+floor(r()*8),ry:PI/2,drip:{c:'#8a5a2a',y:.75,a:.4,f:3}}),()=>jarG({r:.42,h:1.25,fill:['#c9b07a','#6b2a14','#d8c9a0','#3a2416','#7a7a3a'][floor(r()*5)],cell:8+floor(r()*8),ry:PI/2}),()=>jarC({r:.5,h:1.0,col:C.celadon,lid:C.bamboo}),()=>tin({r:.4,h:1.05,col:['#2c3426','#54201a','#1f2638','#6e5a34'][floor(r()*4)],cell:4+floor(r()*2)*13,ry:PI/2}),()=>jarC({r:.52,h:.9,col:C.white,cell:12,ry:PI/2,lid:C.walnut}),()=>jarC({r:.4,h:1.3,col:C.cobalt,drip:{c:'#c9c2b0',y:.95,a:.35,f:4}}),
    ()=>join(paint(lathe(fil(sm(BL,.62),.02,1,.8),14),['#24100a','#10261a','#2c1a08'][floor(r()*3)],.07,0,K.ceramic),at(capP(['#4a110c','#6d5228'][floor(r()*2)]),0,2.36,0,0,0,0,.6),label(.62*BR*1.015,.86,.85,2.2,floor(r()*4),PI/2))];
  SHELFY.concat(11.1).forEach((y,s)=>{let z=-38.0;while(z<-9.6){const p=r(),Y=y+.085;let w=.6;const x=-12.35+r()*.35;
      if(p<.15){const n=3+floor(r()*3);for(let i=0;i<n;i++)iB.push([M(x,Y+i*.2,z-.45,0,r()*6),['#e8e0d1','#b9c4b2','#c9b697'][s%3]]);w=1.62}
      else if(p<.27){const n=5+floor(r()*5);for(let i=0;i<n;i++)iP.push([M(x+(r()-.5)*.04,Y+i*.075,z-.75,0,r()*6),'#e8e0d1']);w=2.05}
      else if(p<.42){const c=['#2b3348','#d8cdb8','#6a3a26','#3d4434'][floor(r()*4)];for(let i=0;i<2+floor(r()*3);i++){iC.push([M(x+.25,Y,z-.35-i*.72),c]);if(r()<.7)iC.push([M(x-.5,Y,z-.35-i*.72),c]);w=.8+i*.72}}
      else if(p<.48&&s!=1){B.add('solid',thin(steamer(2,.82,.42)),M(x,Y,z-.8),W);w=1.85}
      else if(p<.53&&s==0){B.add('solid',thin(barrel(.86,1.5,6)),M(-12.5,Y,z-.9,0,PI/2),W);w=1.95}
      else if(p<.57){B.add('solid',thin(daruma()),M(x+.2,Y,z-.6,0,PI/2),W);w=1.3}
      else if(p<.62){B.add('solid',crate(1.3,.8,1.4,C.hinoki,.09),M(x,Y,z-.75,0,(r()-.5)*.1),W);for(let i=0;i<4;i++)B.add('solid',roll([C.linen,'#2a3040','#6a3a26','#c2b492'][(i+s)%4]),M(x-.5+r()*.05,Y+.72+.02*(i%2),z-.3-i*.3,0,0,0),W);w=1.6}
      else if(p<.67){B.add('solid',potB(.66,.8,1,s%2?cop:P=>met(P,C.steel,.22),{seg:22,loop:false}),M(x,Y,z-.75),W);w=1.55}
      else{B.add('solid',top3(thin(mk[floor(r()*mk.length)]()),s),M(x+.1,Y,z-.55),W);w=1.05+r()*.12}
      z+=w}});
  // lower shelf: sacks and a big crock, half in the dark
  B.add('solid',bare(thin(barrel(1.35,2.3,6))),M(-12.4,-2.6,-33.5,0,PI/2),W);B.add('solid',bare(thin(barrel(1.35,2.3,7))),M(-12.5,-2.6,-29.9,0,PI/2),W);

  /* ---- ceiling: panels, beams, ducts, tube fitting ---- */
  B.add('solid',paint(box(30,.3,44,.0,{s:1,nx:15,nz:22,skip:'+y'}),'#070605',.8,.1,K.metal),M(-.6,18.2,-21));for(let z=-38;z<2;z+=7)B.add('solid',paint(box(29,.7,.5,.05,{s:1,nx:16}),'#090807',.7,.1,K.metal),M(-.6,17.7,z));
  const duct=(x,y,q,c)=>{B.add('solid',met(at(lathe(fil([[q,0],[q,40.4]],0,1,1.9),18),0,0,0,-PI/2),c,.34),M(x,y,1.5));for(let z=-38;z<2;z+=5.2)B.add('solid',met(at(rev([[q,0],[q+.09,0,0],[q+.09,.22,0],[q,.22]],18,0,1e9,1),0,0,0,-PI/2),c,.28),M(x,y,z))};duct(8.3,15.4,.62,'#9a8064');duct(-8.8,16.6,.8,'#171412');
  B.add('solid',paint(box(.92,.3,28.2,.08,{s:2,nz:28}),'#1a1918',.4,.5,K.metal),M(0,14.62,-14.5));for(const z of[-27,-19,-10,-2])for(const x of[-.3,.3])B.add('solid',paint(cyl(.022,3.4,6,.005),'#6a665f',.4,1,K.metal),M(x,14.75,z));
  B.add('lamp',paint(box(.54,.2,27,.08,{s:3,nz:8}),[255,244,226],.5,0,0),M(0,14.38,-14.5));for(const z of[-28.05,-.95])B.add('solid',paint(box(.66,.34,.16,.06),'#c9c5bd',.35,.8,K.metal),M(0,14.44,z));
  // floor between the counters and the stove
  B.add('solid',paint(box(30,.2,46,.0,{s:1,nx:20,nz:28,skip:'-y'}),'#1c1a18',.42,0,K.ceramic),M(0,-9.2,-20));

  /* ====== dressing: right counter, far to near ====== */
  const cut=[];/* props the slashes can slice: [x,z,radius,height] is derived later from the piece */
  const put=(P,x,z,ry=0,o={})=>{B.add(o.k??'prop',P,M(x,o.y??TOP,z,o.rx??0,ry,o.rz??0,o.s??1))};
  const bottle=(x,z,s=1,kind='a',cell=0,ry=0)=>{glass.push([x,z,s,kind]);put(join(at(capP(kind=='g'?'#6d5228':kind=='c'?'#1c1a18':'#4a110c'),0,3.95,0),label(BR*1.012,1.32,1.25,2.35,cell,ry)),x,z,0,{s})};
  const nest=(P,n,dy,x,z,o={})=>{for(let i=0;i<n;i++)put((P.flat?q=>q:round)(i<n-1&&P.low?P.low:P),x+(r()-.5)*.05,z+(r()-.5)*.05,r()*6,{y:TOP+i*dy,...o})};
  // -- far
  bottle(3.55,-28.4,1,'a',0,-.2);
  const bw=o=>{const P=bowl(o);P.low=bowl({...o,shell:1});return P},pl=o=>{const P=plate(o);P.low=thin(P);P.flat=1;return P};nest(bw({r:.98,h:.8,band:{c:'#39435a',in:1,y:[[.62,.68]]}}),3,.2,4.7,-26.2);
  put(teapot({}),4.35,-23.2,2.5);put(cup({r:.4,h:.62,out:C.raku,inn:'#3a2a1c',seg:26}),3.45,-21.9);
  bottle(4.0,-20.2,.86,'a',1,.1);
  put(steamer(3),7.7,-26.9,.4);put(jarG({r:.55,h:1.7,fill:'#d2bf94',cell:12,ry:-.4}),6.1,-28.7);put(jarG({r:.55,h:1.45,fill:'#5e2412',cell:11,ry:-.4}),7.4,-29.3);put(tin({r:.48,h:1.25,col:'#2c3426',cell:4,ry:-.5}),6.3,-24.4);
  // -- middle: red pot, boat dish, mortar, board with scallions
  put(potB(.92,1.05,0,P=>paint(P,C.enamel,.14,0,K.ceramic,(o,x,y,z)=>{if(hypot(x,z)<.885&&y>.05){o.r=40;o.g=24;o.b=20}}),{seg:44}),4.35,-17.1,.7);
  const boat=(()=>{const f=(u,v)=>{const a=u*TAU,k=v,w=.62*(1-.0*k),L=1.35;const e=pow1(k,.62),x=cos(a)*L*e*(1+.18*max(0,cos(a))**3),z=sin(a)*w*e*(1-.25*max(0,cos(a))**2),y=.1+.62*k**2.6+.34*k*k*max(0,cos(a))**3;return[x,y,z]};return paint(sheet(40,12,(u,v)=>f(1-u,max(.002,v)),.05,5,1.3,true),C.white,.14,0,K.ceramic)})();
  put(boat,4.55,-13.7,-.75);put(boat,5.25,-14.6,-.55,{y:TOP+.02});
  put(displace(paint(rev([[0,.05],[.5,.05],[.52,0,.02],[.6,0,.02],...curve([[.62,.1],[.85,.5],[1.0,.95]],4),[.97,1.0,.03],[.9,.98,.03],...curve([[.78,.5],[.5,.2],[0,.14]],4)],36,.02,.3),C.rust,.34,0,K.ceramic,glaze(C.rust,'#b79a74',{h:1,rim:C.rust,rough:.4})),()=>0),7.5,-20.2);put(wd(tube([[.0,.0,0],[.9,1.7,.1]],t=>.1+.05*sin(t*5),12),C.walnut,.5),7.4,-20.2,.6,{y:TOP+.3});
  put(join(wd(box(3.4,.16,1.75,.05,{s:3,nx:6,nz:3}),'#b98a55',.5),at(onions(),.05,.08,-.25),at(knife({L:2.1}),-.55,.11,.62,PI/2,.0,0)),7.35,-15.9,1.35,{y:TOP+.08});
  bottle(4.05,-10.4,1,'g',2,-.25);
  // -- nearer: stacks, eggs, towel, chopsticks
  nest(bw({r:1.05,h:.86,out:C.white}),4,.24,4.75,-6.9);nest(pl({r:1.25,band:{c:'#39435a',d:[[.62,.65],[.68,.7]]}}),7,.075,7.2,-11.6);nest(pl({r:.8,band:{c:'#7e3118',d:[[.8,.86]]}}),4,.075,7.2,-11.6,{y:TOP+.62});
  put(basket(),6.35,-3.9,.4);
  put(towelFold(),7.6,-7.4,1.4);put(cup({r:.42,h:1.35,out:C.rust,inn:C.white,facet:12}),5.9,-9.3);for(let i=0;i<9;i++)put(wd(tube([[0,.1,0],[(r()-.5)*.5,2.35,(r()-.5)*.5]],t=>.03+.015*t,6,{cap:1}),i%3?'#7e2013':'#2a1810',.3),5.9,-9.3,r()*6);
  bottle(3.6,-1.9,.86,'c',3,-.3);put(cup({r:.46,h:.9,out:C.celadon,inn:C.celadon,facet:9}),5.0,-.4);put(tub(1.1,.9),8.3,-1.6,.3);
  put(paint(rev([[0,.04],[.42,.04],[.45,0],[.5,0],[.56,.18,.04],[.52,.18,.02],[.46,.07],[0,.06]],28),C.cobalt,.15,0,K.ceramic,(o,x,y,z,nx,ny)=>{if(ny>.6&&hypot(x,z)<.44){o.r=14;o.g=7;o.b=4;o.q=.04}}),3.55,-15.2);
  put(yuzu(),6.2,-18.9,.5,{y:TOP+.33});put(yuzu('#a97c30'),6.85,-18.35,2.2,{y:TOP+.33,rz:.5});put(yuzu('#bd9644'),6.05,-18.1,1.2,{y:TOP+.33,rz:-.4});put(ginger(),8.6,-18.2,.9);
  put(jarC({r:.62,h:1.6,col:C.tenmoku,drip:{c:'#7a5a34',y:1.1,a:.5,f:3},lid:C.walnut}),8.9,-23.4);put(potB(1.05,.95,0,cop),8.6,-29.2,.3);
  put(plate({r:1.0,out:C.oribe}),3.95,-4.0);for(const[a,b,c]of[[-.3,.1,0],[.35,-.25,1],[.1,.42,2]])put(mochi(),3.95+a,-4+b,c,{y:TOP+.1});
  put(join(wd(box(1.1,.07,1.1,.02,{s:1}),C.walnut,.5),at(paint(rev(TK,30,.03,.3),C.celadon,.18,0,K.ceramic,glaze(C.celadon,C.celadon,{h:1.7,footY:.05})),-.2,.035,-.15),at(cup({r:.24,h:.34,out:C.celadon,inn:C.white,seg:20}),.32,.035,.3)),5.75,-22.3,.3,{y:TOP+.035});

  /* ====== dressing: left counter ====== */
  bottle(-6.75,-28.6,1,'a',0,.3);bottle(-6.7,-21.9,.9,'a',2,.4);bottle(-6.65,-14.0,1,'a',1,.35);bottle(-6.7,-5.6,1,'g',3,.4);
  put(teapot({col:'#1b2023',rough:.26}),-7.6,-25.6,.4);put(cup({r:.42,h:.7,out:C.rust,inn:'#caa27a',seg:28}),-6.55,-24.3);
  put(cup({r:.5,h:1.3,facet:10}),-6.6,-18.7);put(cup({r:.5,h:1.3,facet:10}),-7.7,-19.5,1);nest(bw({r:.8,h:.62,out:C.white}),5,.17,-8.1,-16.9);
  put(tub(1.15,1.0),-8.7,-22.4,.8);put(crate(2.0,.95,2.0),-8.9,-28.6,.1);put(towelFold(1.6,1.5,.2,'#d9d0bc','#d9d0bc'),-8.9,-28.6,.1,{y:TOP+.12});
  put(towelFold(1.7,1.2,.34,'#2a3040','#b8ae9a'),-8.6,-12.5,-1.2);put(jarG({r:.55,h:1.55,fill:'#cbb68a',cell:13,ry:.6}),-8.0,-10.3);put(jarG({r:.5,h:1.25,fill:'#6b2a14',cell:14,ry:.6}),-9.2,-9.7);
  put(plate({r:1.15,out:'#232a3a'}),-7.3,-8.2);for(let i=0;i<4;i++)put(shiitake(),-7.3+cos(i*1.7)*.48,-8.2+sin(i*1.7)*.48,i,{y:TOP+.1});put(daikon(),-9.5,-5.2,1.35);
  put(cup({r:.5,h:1.3,facet:10}),-7.2,-2.9);nest(bw({r:.95,h:.74,out:C.celadon}),3,.2,-8.6,-1.3);
  // small stuff, instanced
  const ivory='#f0e2cc',tan='#d9ab7c';const eg=[];[[-.25,.12],[.32,-.22],[.05,.42],[.38,.3],[-.35,-.32]].forEach(([a,b],i)=>eg.push([M(6.35+a,TOP+.33,-3.9+b,1.35,i*1.3,.2),i%2?tan:ivory]));eg.push([M(-7.75,TOP+.24,-23.6,1.45,.6,0),ivory],[M(-6.45,TOP+.24,-10.6,1.45,2.2,0),tan],[M(-6.95,TOP+.24,-11.1,1.5,.9,0),ivory],[M(3.55,TOP+.24,-7.9,1.45,2.6,0),ivory],[M(3.7,TOP+.24,-24.9,1.5,1.2,0),tan]);
  B.many('prop',eggs(),eg);const ch=[];for(let i=0;i<13;i++)ch.push([M(5.7+r()*.95,TOP+.02+.1*(i>7?1:0),-12.7+r()*.9,(r()-.5)*.6,r()*6,0,.8+r()*.35),null]);B.many('prop',chili(1),ch.slice(0,7));B.many('prop',chili(3),ch.slice(7));
  const bean=paint(xf(lathe([[0,-1,0,-1,1],[.8,-.6,.8,-.6,1],[.95,.3,.95,.3,1],[0,1,0,1,1]],6),M(0,0,0,0,0,0,[.05,.062,.05])),'#ffffff',.35,0,K.food),bn=[];for(let i=0;i<150;i++){const a=r()*TAU,q=sqrt(r())*(i<90?.62:1.5);bn.push([M(-8.05+cos(a)*q,TOP+.045,-6.6+sin(a)*q*.8,r()*3,r()*6,0,.85+r()*.4),r()<.5?'#d9bb7c':'#c9a45e'])}B.many('prop',bean,bn,{far:1});
  const pc=[];for(let i=0;i<90;i++){const a=r()*TAU,q=sqrt(r())*.75;pc.push([M(6.1+cos(a)*q,TOP+.03,-20.9+sin(a)*q*.7,r()*3,r()*6,0,.55+r()*.35),r()<.6?'#1b120d':'#4a2415'])}B.many('prop',bean,pc,{far:1});
  B.many('solid',bowlS,iB,{whole:1});B.many('solid',cupS,iC,{whole:1});B.many('solid',plateS,iP,{whole:1});
  return{...B.done(),glass}}
const pow1=(x,p)=>Math.pow(max(0,x),p);
