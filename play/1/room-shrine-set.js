// The shapes of Julien's shrine: long stairs with a lantern for each of his sixteen knives, a dark hall with something behind the bars, and behind
// it a chef as big as a hill, who holds his knife over the roof. Made on a thread of its own (room-work.js), light and all: what every corner gets from
// the lanterns and from the fires is worked out here, once. How it is drawn: room-shrine.js. When: play-shrine.js.
import {M,mul,rng,Piece,box,rev,tube,extr,xf,join,paint,displace} from './room-kit.js';
const {PI,sin,cos,abs,min,max,hypot,pow,floor}=Math, mix=(a,b,t)=>a+(b-a)*t;

/* ---------- what it is made of: colour, roughness, metal, kind ---------- */
// kinds: 0 lacquer, 1 steel, 2 timber, 3 gold, 4 straw, 5 stone, 6 light, 7 a ground edge, 8 paper, 9 bark
const LAC=[[30,20,17],.35,0,0],RED=[[92,20,14],.4,0,0],STEEL=[[176,180,186],.3,1,1],EDGE=[[226,228,232],.12,1,7],WOOD=[[74,46,30],.75,0,2],DARK=[[44,28,20],.8,0,2],GOLD=[[232,172,84],.28,1,3],STRAW=[[196,160,98],.9,0,4],STONE=[[104,100,94],.9,0,5],PAPER=[[236,230,214],.8,0,8],BARK=[[58,40,28],.95,0,9];
const P=(piece,m,fn)=>paint(piece,...m,fn), glow=(piece,a=1)=>paint(piece,[90,255,170],.5,0,6,o=>{o.a=a});
const nrm=(a,b,d)=>{const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[d[0]-a[0],d[1]-a[1],d[2]-a[2]];return[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]};
const quad=(p,a,b,c,d)=>{let n=nrm(a,b,d);if(hypot(...n)<1e-7)n=nrm(b,c,d);if(hypot(...n)<1e-7)n=nrm(a,b,c);const l=hypot(...n)||1,i=p.nv;for(const q of[a,b,c,d])p.v(q[0],q[1],q[2],n[0]/l,n[1]/l,n[2]/l,q[0],q[1]);p.h.push(i,i+1,i+2,i,i+2,i+3);return p};

/** a kitchen knife lying along +x from the heel at 0 to the tip at L, edge down, flat side to the front: a flat, a ground bevel that ends in the edge, a thick spine, a ferrule and an eight-sided handle */
function knife(L,W,T,{n=16,hand=L*.36,wood=WOOD}={}){const S=[],K=[],E=[],Z=[];for(let i=0;i<=n;i++){const u=i/n,x=L*u,top=W*(1-.06*u-.36*pow(max(0,(u-.60)/.40),2.1)),bot=min(top,W*.58*pow(max(0,(u-.42)/.58),2.3));S.push([x,top]);E.push([x,bot]);K.push([x,mix(bot,top,.34)]);Z.push(T/2*(1-.75*u*u*u))}
  const flat=new Piece(),bev=new Piece(),sp=new Piece();for(let i=0;i<n;i++){const j=i+1,q=(A,k,z)=>[A[k][0],A[k][1],z];
    quad(flat,q(K,i,Z[i]),q(K,j,Z[j]),q(S,j,Z[j]),q(S,i,Z[i]));quad(flat,q(K,j,-Z[j]),q(K,i,-Z[i]),q(S,i,-Z[i]),q(S,j,-Z[j]));
    quad(bev,q(E,i,0),q(E,j,0),q(K,j,Z[j]),q(K,i,Z[i]));quad(bev,q(E,j,0),q(E,i,0),q(K,i,-Z[i]),q(K,j,-Z[j]));quad(sp,q(S,i,Z[i]),q(S,j,Z[j]),q(S,j,-Z[j]),q(S,i,-Z[i]))}
  quad(sp,[0,K[0][1],-Z[0]],[0,K[0][1],Z[0]],[0,S[0][1],Z[0]],[0,S[0][1],-Z[0]]);quad(sp,[0,0,0],[0,0,0],[0,K[0][1],Z[0]],[0,K[0][1],-Z[0]]);
  for(let i=0;i<sp.nv;i++){const j=i*3,l=hypot(sp.n[j]*.35,sp.n[j+1]*.35,.94);sp.n[j]*=.35/l;sp.n[j+1]*=.35/l;sp.n[j+2]=.94/l}
  const r=W*.21,y=W*.60,h=(a,b,r0,r1,m)=>P(xf(rev([[0,0],[r0,0],[r1,b-a],[0,b-a]],8,r*.12,1e9,1),mul(M(-a,y,0),M(0,0,0,0,0,PI/2))),m);
  return join(P(flat,STEEL),P(bev,EDGE,(o,x,y,z)=>{o.a=1-min(1,abs(z)/(T*.5))}),P(sp,STEEL),h(-W*.06,hand*.16,r*.92,r*.98,GOLD),h(hand*.16,hand*.27,r*.98,r,LAC),h(hand*.27,hand,r,r*1.16,wood),h(hand,hand*1.03,r*1.2,r*1.12,GOLD))}

/** a stone lantern, about four high; the fire box is open on all sides */
const lantern=()=>{const S=(p,s=6,f=.05)=>P(rev(p,s,f,1e9,1),STONE);return join(S([[0,0],[1.05,0],[1.05,.32],[.55,.55],[.40,.75],[.36,2.0],[.55,2.2],[.98,2.42],[.98,2.66],[0,2.66]]),glow(rev([[0,2.66],[.52,2.66],[.52,3.42],[0,3.42]],6,0,1e9,1)),...[0,1,2,3,4,5].map(i=>{const a=i*PI/3;return P(xf(box(.13,.80,.13,.02,{s:1}),M(cos(a)*.60,3.04,sin(a)*.60,0,-a)),STONE)}),S([[0,3.40],[1.34,3.40],[1.40,3.52],[.62,3.98],[.28,4.16],[.28,4.26],[.20,4.34],[.26,4.52],[0,4.74]]))};
/** straw rope between two points, thick in the middle, twisted; with folded paper hanging from it */
function rope(a,b,sag,r,papers,ph=2.1){const n=40,Q=[];for(let i=0;i<=n;i++){const u=i/n;Q.push([mix(a[0],b[0],u),mix(a[1],b[1],u)-sag*4*u*(1-u),mix(a[2],b[2],u)+.35*sin(u*PI)])}const th=u=>r*(.38+.62*pow(sin(PI*min(1,max(0,u))),.8)),L=[];
  for(const s of[0,1,2]){const W=Q.map((q,i)=>{const w=i/n*PI*13+s*PI*2/3,e=th(i/n)*.52;return[q[0],q[1]+cos(w)*e,q[2]+sin(w)*e]});L.push(P(tube(W,u=>th(u)*.62,6,{cap:1}),STRAW))}
  for(let k=0;k<papers;k++){const u=(k+.5)/papers,i=Math.round(u*n),q=Q[i],w=.62,p=new Piece();let x=q[0],y=q[1]-th(u)*.8;const z=q[2]+th(u)*.4;for(let j=0;j<4;j++){const s=j%2?-1:1,h=ph/4,x1=x+s*w*.42;const A=[x-w/2,y,z+j*.03],B=[x+w/2,y,z+j*.03],C=[x1+w/2,y-h,z+.05+j*.03],D=[x1-w/2,y-h,z+.05+j*.03];quad(p,D,C,B,A);quad(p,A,B,C,D);x=x1;y-=h*.96}L.push(P(p,PAPER))}
  for(const e of[.2,.8]){const i=Math.round(e*n),q=Q[i];L.push(P(tube([[q[0],q[1]-th(e)*.5,q[2]],[q[0]+.1,q[1]-th(e)-1.0,q[2]+.1],[q[0]-.05,q[1]-th(e)-1.9,q[2]+.05]],u=>.12+.16*u,5,{cap:1}),STRAW))}return join(L)}
/** a band along a slope from (x0,y0) up to (x1,y1), between d0 and d1 below that line, w deep */
const band=(x0,y0,x1,y1,d0,d1,z,w,m)=>{const s=x1>x0?1:-1,l=hypot(x1-x0,y1-y0),nx=(y1-y0)/l*s,ny=-abs(x1-x0)/l,O=[[x0+nx*d1,y0+ny*d1],[x1+nx*d1,y1+ny*d1],[x1+nx*d0,y1+ny*d0],[x0+nx*d0,y0+ny*d0]];return P(xf(extr(s>0?O:O.reverse(),w,.05),M(0,0,z)),m)};

/* ---------- the gable: two knives crossed, and the roof they carry ---------- */
/** apex at (0,A), eaves at (+-X,B); z: how far away. Black edges with gold, and on the ridge two knives, crossed */
function gable(X,A,B,z,k,{rafters=1,cross=1}={}){const L=[],ang=Math.atan2(A-B,X),run=hypot(X,A-B);
  for(const s of[-1,1]){
    if(cross)L.push(xf(knife(13*k,3.0*k,.55*k,{n:16,hand:4.2*k,wood:LAC}),s>0?mul(M(1.9*k,A-.9*k,z+2.4*k,0,0,PI-.92),M(0,0,0,0,0,0,[1,1,-1])):M(-1.9*k,A-.9*k,z+1.7*k,0,0,.92)));
    L.push(band(s*X*1.03,B-.4*k,0,A+.35*k,.0,.9*k,z+.1*k,3.0*k,BARK),band(s*X*1.02,B-.4*k,0,A+.35*k,.9*k,1.9*k,z-.2*k,2.8*k,BARK),band(s*X*1.0,B-.4*k,0,A+.35*k,1.9*k,2.25*k,z+.05*k,2.6*k,GOLD),band(s*X*.98,B-.4*k,0,A+.35*k,2.25*k,3.5*k,z-.7*k,2.0*k,LAC));
    if(rafters){const n=floor(run/(1.35*k));for(let i=1;i<n;i++){const u=i/n,x=s*mix(X*.95,0,u),y=mix(B-.4*k,A+.35*k,u),nx=-s*sin(ang)*3.9*k,ny=-cos(ang)*3.9*k;L.push(P(xf(box(.50*k,.50*k,.3*k,.04*k,{s:1,skip:'-z'}),M(x+nx,y+ny,z-.1*k,0,0,-s*ang)),GOLD))}}}
  return join(L)}

/* ---------- the thing behind the shrine: a chef as big as a hill. Only its shape, its eyes, its fingers and its knife are ever seen ---------- */
const SHADE=[[24,15,13],1,0,10],SKIN=[[158,146,132],.75,0,11],CLOTH=[[150,140,124],.95,0,12];
/** a finger: bone and joints along the points, a long nail at the end */
function finger(Q,r,nail=1.7){const n=Q.length,L=[],pt=u=>{const f=u*(n-1),i=min(n-2,floor(f)),t=f-i,g=k=>Q[max(0,min(n-1,k))],a=g(i-1),b=g(i),c=g(i+1),d=g(i+2);return[0,1,2].map(j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t))};
  const C=Array.from({length:19},(_,i)=>pt(i/18)),bump=(u,c,w)=>Math.exp(-pow((u-c)/w,2)),R=u=>r*(1-.36*u+.24*bump(u,.34,.07)+.20*bump(u,.70,.055)-.12*bump(u,.52,.08)-.08*bump(u,.84,.06))*(u>.86?Math.sqrt(max(.02,1-pow((u-.86)/.145,2))):1);
  L.push(P(tube(C,R,10,{cap:3}),SKIN,(o,x,y,z,a,b,c,u,v)=>{o.a=.5}));
  const e=C[18],f=C[16],d=[e[0]-f[0],e[1]-f[1],e[2]-f[2]],l=hypot(...d),k=d.map(v=>v/l),N=[0,.3,.65,1].map(t=>[e[0]+k[0]*(t*nail-.9*r),e[1]+k[1]*(t*nail-.9*r),e[2]+k[2]*(t*nail-.9*r)+.40*r*(1-t*.9)]);L.push(P(tube(N,u=>r*.52*(1-.93*u*u),8,{cap:1,e:.6}),[[40,30,26],.35,0,0]));return join(L)}
/** head, hat and shoulders; arms that come round to the knife */
function giant(X,Y,Z,hand){const L=[],S=(p,m)=>P(m?xf(p,m):p,SHADE),fold=(p,y0,y1,k,n)=>{for(let i=0;i<p.nv;i++){const x=p.p[i*3],y=p.p[i*3+1],z=p.p[i*3+2],a=Math.atan2(z,x),u=min(1,max(0,(y-y0)/(y1-y0))),q=1+k*(.5+.5*cos(a*n+1.3*sin(a*2.)))*sin(u*PI)*(1+.35*sin(a*3.+1.)),w=1+.10*sin(a*2.+.7)*u;p.p[i*3]*=q*w;p.p[i*3+2]*=q*w;p.p[i*3+1]+=u*(.55*cos(a*n*.5)+.7*sin(a*2.+1.))}return p};
  {const B=(x,y,cx,cy,rx,ry)=>Math.exp(-pow((x-cx)/rx,2)-pow((y-cy)/ry,2)),f=displace(rev([[0,-8.6],[2.2,-8.0],[3.9,-5.4],[5.3,-2.0],[5.5,.6],[5.4,2.0],[0,2.4]],72,1.4,.34,4),(x,y,z,a,b,c)=>{if(z<.5)return 0;const q=abs(x);return min(1,z*.4)*(.95*B(q,y,2.1,1.15,2.3,.55)-1.25*B(q,y,2.35,-.25,1.25,.95)+1.75*B(x,y,0,-1.9,.62,1.9)+.75*B(q,y,1.0,-3.0,.55,.5)+.75*B(q,y,3.5,-2.3,1.0,.75)-1.15*B(q,y,3.0,-4.9,1.2,1.5)+.4*B(x,y,0,.9,.5,.6)+.10*sin(y*5.+q*2.)*B(q,y,2.4,-1.5,1.8,1.))});
    L.push(P(xf(f,M(X,Y,Z,.10,0,0,[1.08,1,1.05])),[[92,80,72],.8,0,19]))}
  const HAT=[[150,138,120],.95,0,18],hy=(o,x,y)=>{o.a=min(1,max(0,(y-Y-1.2)/12))};L.push(P(xf(rev([[0,1.35],[5.9,1.35],[6.0,1.6],[5.9,4.6],[0,4.7]],56,.2,.8,2),M(X,Y,Z,.10,0,.03)),HAT,hy));
  L.push(P(xf(fold(rev([[0,4.3],[5.8,4.3],[7.3,5.7],[8.5,8.0],[8.2,10.4],[6.2,11.9],[3,12.5],[0,12.6]],110,1.6,.5,4),4.6,12,.20,13),M(X,Y,Z,.10,0,.03)),HAT,hy));
  L.push(S(rev([[0,0],[6,0],[14,3],[20,9],[21.5,15],[16.5,20.8],[9,23.6],[4.6,25.6],[0,26]],36,2.5,2,3),M(X,Y-31.8,Z-3,.06,0,0,[1,1,.62])));
  L.push(S(tube(Array.from({length:15},(_,i)=>{const a=PI*(.08+.84*i/14);return[X+cos(a)*6.8,Y-6.8+.7*sin(a*3),Z+1.2+sin(a)*4.6]}),u=>1.6+.5*sin(u*9),8,{cap:2}))); // a neckerchief
  for(const[s,h]of hand){const sh=[X+s*16.5,Y-10.5,Z-2],el=[X+s*35,Y-21,Z+3],w=[h[0]+s*2.2,h[1]-1.0,h[2]-5.2],Q=[sh,[mix(sh[0],el[0],.5),mix(sh[1],el[1],.42),mix(sh[2],el[2],.4)],el,[mix(el[0],w[0],.55),mix(el[1],w[1],.55),mix(el[2],w[2],.5)],w];L.push(S(tube(curvy(Q,6),u=>mix(6.8,3.6,u)+.5*sin(u*23),14,{cap:2})));
    const d=[h[0]-w[0],h[1]-w[1],h[2]-w[2]];L.push(P(tube([0,.35,.7].map(t=>[w[0]+d[0]*t*.62-d[0]*.12,w[1]+d[1]*t*.62-d[1]*.12,w[2]+d[2]*t*.62-d[2]*.12]),u=>3.85+.25*sin(u*8),14,{cap:1}),CLOTH))}
  return L}
const curvy=(Q,m)=>{const o=[],n=Q.length;for(let i=0;i<n-1;i++)for(let k=0;k<m;k++){const t=k/m,g=j=>Q[max(0,min(n-1,j))],a=g(i-1),b=g(i),c=g(i+1),d=g(i+2);o.push([0,1,2].map(j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t)))}o.push(Q[n-1]);return o};

/* ---------- everything in its place ---------- */
// The picture is planned as angles from where the block stands in that part of the fight: stairs up to the horizon, the hall behind his
// shoulders, its roofs behind his ring, over them the edge of the knife, and over that the eyes.
export const GOD={x:0,y:27.9,z:-78,edge:18.3,kz:-69};
export function shapes(){const L=[],add=(...a)=>L.push(...a.flat()),Z=-61,r=rng(41),F0=2.7;
  // ---- the stairs, with something dark running down them
  const n=17,z0=-43.5,z1=-57.5,y0=-6.6,STAIR=[[66,61,58],.9,0,13];for(let i=0;i<n;i++){const y=mix(y0,F0,(i+1)/n),z=mix(z0,z1,i/(n-1)),d=(z0-z1)/(n-1);add(P(xf(box(21,.70,d+.25,.07,{s:1,nx:1}),M(0,y-.35,z-d*.5)),STAIR))}
  for(const s of[-1,1])add(P(xf(extr([[42.8,-8.2],[59,-8.2],[59,4.9],[57.4,4.9],[42.8,-5.6]],1.5,.08),mul(M(s*11.2,0,0),M(0,0,0,0,PI/2,0))),STONE));
  add(P(xf(box(260,1,120,.1,{s:1}),M(0,-8.6,-86)),STONE));
  // ---- the hall: a platform, six pillars, black behind the bars
  add(P(xf(box(38,.9,12,.1,{s:1}),M(0,F0-.45,Z-2.2)),STONE),P(xf(box(38.4,.22,.3,.04,{s:1}),M(0,F0-.12,Z+3.7)),GOLD),P(xf(box(37,12,.4,.02,{s:1,skip:'-z'}),M(0,9,Z-5.5)),[[5,4,4],1,0,0]));
  const px=[-16.4,-11.6,-6.8,6.8,11.6,16.4];for(const x of px){add(P(xf(rev([[0,0],[1.0,0],[1.0,.4],[.80,.65],[.74,5.4],[0,5.4]],14,.06,1.2,1),M(x,F0,Z+2.2)),RED),P(xf(rev([[.78,0],[.87,0],[.87,.55],[.78,.55]],14,.03,1e9,1),M(x,F0+.72,Z+2.2)),GOLD),P(xf(rev([[.76,0],[.85,0],[.85,.4],[.76,.4]],14,.03,1e9,1),M(x,F0+4.5,Z+2.2)),GOLD))}
  for(const s of[-1,1])for(const c of[9.2,14.0]){for(let i=0;i<7;i++)add(P(xf(box(.20,5,.20,.04,{s:1,skip:'-z'}),M(s*c+(i-3)*.60,F0+2.4,Z+1.7+.05*(i%2))),[[34,24,20],.6,0,2]));add(P(xf(box(4.2,.20,.26,.04,{s:1,skip:'-z'}),M(s*c,F0+3.4,Z+1.72)),LAC),P(xf(box(4.2,.20,.26,.04,{s:1,skip:'-z'}),M(s*c,F0+1.0,Z+1.72)),LAC))}
  add(P(xf(box(38.6,.95,1.2,.07,{s:1}),M(0,F0+5.25,Z+2.3)),RED));for(const s of[-1,1])add(P(xf(box(.3,1.12,1.4,.05,{s:1}),M(s*19.3,F0+5.25,Z+2.3)),GOLD));
  for(let i=0;i<4;i++){const w=2.95,x=(i-1.5)*3.02,p=new Piece(),n=6;for(let j=0;j<n;j++)for(let k=0;k<6;k++){const f=(u,v)=>[x+(u-.5)*w,F0+5.0-v*3.9-.12*sin(u*PI),Z+1.9+.16*sin(u*9+i)*v];quad(p,f(j/n,(k+1)/6),f((j+1)/n,(k+1)/6),f((j+1)/n,k/6),f(j/n,k/6))}add(P(p,[[96,18,14],.95,0,12]))}
  add(rope([-17.6,F0+4.9,Z+3.7],[17.6,F0+4.9,Z+3.7],.95,.66,12,1.75));
  // paper charms nailed to the pillars and the beam
  for(let i=0;i<46;i++){const on=i<26,x=on?px[i%6]+(r()-.5)*.9:(r()-.5)*36,y=on?F0+1.4+r()*3.2:F0+4.95+r()*.55,h=on?1.15+r()*.5:.95,p=new Piece(),a=(r()-.5)*.35,w=.42,z=on?Z+3.03+.05*r():Z+2.95+.06*r(),c=cos(a),q=sin(a),e=(u,v,k=0)=>[x+u*c-v*q,y+u*q+v*c,z+k];quad(p,e(-w/2,-h/2,.16+.2*r()),e(w/2,-h/2,.12+.2*r()),e(w/2,h/2),e(-w/2,h/2));add(P(p,[[214,196,150],.9,0,14],(o,X,Y)=>{o.a=(Y-y)/h+.5}))}
  // ---- the lower roof: a long black edge, two rows of rafters with gold ends
  add(P(xf(box(43,1.05,3.2,.12,{s:1}),M(0,F0+7.25,Z+3.6)),BARK),P(xf(box(42.4,.28,3.1,.05,{s:1}),M(0,F0+6.62,Z+3.6)),GOLD),P(xf(box(41,.5,2.6,.06,{s:1}),M(0,F0+6.25,Z+3.3)),LAC));for(let i=-19;i<=19;i++)add(P(xf(box(.42,.42,.3,.04,{s:1,skip:'-z'}),M(i*1.05,F0+6.22,Z+4.75)),GOLD));
  for(const s of[-1,1])add(P(xf(box(.35,1.5,3.6,.05,{s:1}),M(s*21.6,F0+7.1,Z+3.6)),GOLD));
  // ---- the wall above it with narrow slits, and the gable
  add(P(xf(box(29,3.4,.6,.04,{s:1}),M(0,F0+9.1,Z+.6)),DARK));for(let i=-6;i<=6;i++)add(glow(xf(box(.62,1.25,.1,0,{s:1,skip:'-z'}),M(i*2.0,F0+8.75,Z+.95)),.45),P(xf(box(.16,1.7,.3,.02,{s:1,skip:'-z'}),M(i*2.0+1.0,F0+8.75,Z+1.0)),LAC));
  {const X=17.4,A=F0+13.0,B=F0+7.7,z=Z+3.4;add(gable(X,A,B,z,.82,{cross:0}));add(P(xf(extr([[-13.5,F0+7.8],[13.5,F0+7.8],[0,F0+11.8]],.5,.04),M(0,0,Z+1.0)),DARK));
    add(P(xf(tube(Array.from({length:40},(_,i)=>[cos(i/40*PI*2)*1.5,sin(i/40*PI*2)*1.5,0]),.16,6,{closed:true}),M(0,F0+10.1,Z+1.5)),GOLD),P(xf(box(1.35,1.35,.25,.04,{s:1}),M(0,F0+10.1,Z+1.45)),GOLD))}
  // ---- lanterns up both sides of the stairs
  const lamps=[],T=lantern();for(let i=0;i<8;i++)for(const s of[-1,1]){const u=i/7,z=mix(-44.5,-58.2,u),x=s*mix(19.5,13.4,pow(u,.8)),y=mix(-6.2,F0-.3,u),k=1.02;lamps.push([x,y+3.05*k,z]);add(xf(T.clone(),M(x,y,z,0,.3+s*.2,0,k)));add(P(xf(box(2.5,11,2.5,.1,{s:1}),M(x,y-5.5,z)),STONE))}
  // ---- great knives planted in the ground, as evenly as his own
  for(const s of[-1,1])for(let i=0;i<4;i++){const x=s*(26.5+i*8.6),K=knife(20,4.7,1.0,{n:16,hand:5});add(xf(K,mul(M(x-2.35,-6.4,-53-i*1.8,0,0,PI/2),M(0,0,0,0,0,0,[1,-1,1]))))}
  // ---- and hooks on chains that come down out of the sky
  for(const s of[-1,1])for(let j=0;j<3;j++){const x=s*(27.5+j*7.4),b=[15.5,10.5,17.5][s>0?j:2-j],z=-66-j*2,L0=[[70,62,58],.5,1,3];for(let i=0;i<30;i++)add(P(xf(tube(Array.from({length:8},(_,q)=>[cos(q/8*PI*2)*.30,sin(q/8*PI*2)*.74,0]),.125,4,{closed:true}),M(x,b+i*1.12,z,0,i%2*PI/2,0)),L0));add(P(tube(curvy([[x,b-.3,z],[x,b-1.9,z],[x+.1,b-3.7,z],[x+1.4,b-5.1,z],[x+2.8,b-3.9,z],[x+2.9,b-2.3,z]],4),u=>.40*(1-.88*pow(u,4)),7,{cap:1}),[[120,116,114],.3,1,1]))}
  /* ---- the giant: apart from everything else, because it moves ---- */
  const G=[],G2=[],W=4.9,kx=-18.5,E=GOD.edge,kz=GOD.kz;
  G.push(...giant(GOD.x,GOD.y,GOD.z,[[-1,[kx-6.2,E+3.3,kz]],[1,[15.6,E+W+.4,kz]]]));
  {const K=knife(43,W,1.15,{n:30,hand:13,wood:LAC});for(let i=0;i<K.nv;i++){const k=K.m[i*4+1];if(k==1&&K.p[i*3]>.2){K.m[i*4+1]=15;K.m[i*4+3]=Math.round(255*min(1,K.p[i*3+1]/W))}else if(k==7)K.m[i*4+1]=16}G2.push(xf(K,M(kx,E,kz)));
    // what hangs from its edge
    for(let i=0;i<30;i++){const u=.02+.93*(i+.8*r())/30,x=kx+43*u,h=.7+2.9*pow(r(),2.4),y=E+W*.58*pow(max(0,(u-.42)/.58),2.3),w=min(.17+.15*r(),h/2.8);G2.push(P(xf(rev([[0,-h],[w*.62,-h+w*.18],[w*.88,-h+w*.85],[w*.46,-h+w*2.1],[w*.34,-h*.22],[w*.52,.02],[w*.7,.2],[0,.2]],9,.06,1e9,3),M(x,y,kz)),[[74,6,8],.15,0,17]))}}
  // fingers over the back of the blade, and round the handle
  for(let i=0;i<4;i++){const x=11.8+i*2.55,t=E+W,l=[2.9,3.9,3.7,2.8][i],z=kz;G2.push(finger([[x-.3+i*.1,t+.9,z-3.6],[x-.2,t+2.5+.15*(i%2),z-1.4],[x,t+1.7,z+1.6],[x+.15,t-.9,z+1.75],[x+.2,t-.9-l,z+1.2]],.98-.05*abs(i-1.4),2.6))}
  G2.push(P(xf(rev([[0,-1.6],[2.2,-1.5],[2.9,0],[2.2,1.6],[0,1.9]],18,.8,.6,3),M(15.7,E+W+.4,kz-3.8,0,0,0,[1.9,1.1,1.15])),SKIN));
  for(let i=0;i<4;i++){const x=kx-3.0-i*2.2,h=E+W*.60,z=kz;G2.push(finger([[x-.2,h+.4,z-3.2],[x-.1,h+2.5,z-1.0],[x,h+2.0,z+1.7],[x+.1,h-.6,z+2.5],[x+.1,h-2.3,z+1.1]],.98-.05*abs(i-1.4),1.5))}
  G2.push(P(xf(rev([[0,-1.6],[2.2,-1.5],[2.9,0],[2.2,1.6],[0,1.9]],18,.8,.6,3),M(kx-6.3,E+W*.6,kz-3.1,0,0,0,[1.8,1.2,1.1])),SKIN));
  const S=join(L),B=join(G),H=join(G2);

  /* ---- light, once for every corner: lanterns and slits (green), the fires at its feet (orange) ---- */
  const Gn=[...lamps.map((q,i)=>[...q,.34,(i>>1)/8+.02,13]),[0,F0+8.8,Z+4,.22,.6,30]],Fr=[[-27,-4,-60,1.5,210],[27,-4,-60,1.5,210],[-34,4,-74,1.5,360],[34,4,-74,1.5,360]];
  const lit=S=>{const nv=S.nv,E=new Float32Array(nv*3);for(let i=0;i<nv;i++){const x=S.p[i*3],y=S.p[i*3+1],z=S.p[i*3+2],a=S.n[i*3],b=S.n[i*3+1],c=S.n[i*3+2];let g=0,o=0,f=0;for(const[u,v,w,I,k,rr]of Gn){const dx=u-x,dy=v-y,dz=w-z,d2=dx*dx+dy*dy+dz*dz,d=Math.sqrt(d2)+1e-3,e=I*rr/(rr*.12+d2)*max(0,(a*dx+b*dy+c*dz)/d*.85+.15);g+=e;o+=e*k}for(const[u,v,w,I,rr]of Fr){const dx=u-x,dy=v-y,dz=w-z,d2=dx*dx+dy*dy+dz*dz,d=Math.sqrt(d2)+1e-3;f+=I*rr/(rr*.35+d2)*max(0,(a*dx+b*dy+c*dz)/d*.8+.2)}
    E[i*3]=min(6,g);E[i*3+1]=g?o/g:1;E[i*3+2]=min(4,f)}return E},Es=lit(S);
  // a lantern's own fire knows the moment it is lit (minus one: an exact moment, not a slow glow)
  for(let i=0;i<S.nv;i++)if(S.m[i*4+1]==6){let best=1e9,k=0;lamps.forEach((q,j)=>{const d=hypot(q[0]-S.p[i*3],q[1]-S.p[i*3+1],q[2]-S.p[i*3+2]);if(d<best){best=d;k=j}});if(best<2)Es[i*3+1]=(k+.5)/16-1}
  /* ---- eyes: x, y, z, half width, when it opens, how it blinks ---- */
  const Y=[],pair=(x,y,z,w,k)=>{const q=r();for(const s of[-1,1])Y.push(x+s*w*1.32,y,z,w,k,q)};
  for(const s of[-1,1]){[[8.3,1.5,.52],[9.9,3.3,.66],[13.0,3.0,.50],[14.6,1.5,.68],[10.4,.8,.36],[15.0,4.0,.38],[12.7,.7,.34]].forEach(([x,y,w],i)=>pair(s*(x+.3*r()),F0+y,Z+.6-1.4*r(),w,.10+.80*((i*5+(s>0?3:0))%16)/16))}
  const wheel=knife(15,3.3,.7,{n:12,hand:4.4});
  return{main:flat(S,Es),body:flat(B,lit(B)),hands:flat(H,lit(H)),blade:flat(wheel),eyes:new Float32Array(Y)}}
/** typed arrays, ready to travel from a worker */
function flat(S,E){const nv=S.nv,o={p:new Float32Array(S.p),n:new Int8Array(nv*3),u:new Float32Array(S.u),c:new Uint8Array(S.c),m:new Uint8Array(S.m),i:nv<65536?new Uint16Array(S.h):new Uint32Array(S.h)};for(let i=0;i<nv*3;i++)o.n[i]=Math.round(max(-1,min(1,S.n[i]))*127);if(E)o.e=E;return o}

