// The tofu: a convex polygon (x,y) extruded along z. Every slash is a plane that contains z, so a cut is a real 2D split.
// Polygon maths lives in play-poly.js, the moving block in play-block.js, offcuts in play-frags.js; this file makes the mesh.
import * as THREE from 'three';
import {TD,area,centroid} from './play-poly.js';
export {TW,TH,TD,AREA0,fresh,area,bounds,centroid,split,plane,clearance,cut} from './play-poly.js';
export {jelly,skin,tofuMaterial,tofuDepth} from './tofu-look.js';
export {Frags} from './play-frags.js';
const {min,max,abs,hypot,atan2,tan,cos,sin,ceil,floor,PI}=Math, ss=(a,b,x)=>{x=min(1,max(0,(x-a)/(b-a)));return x*x*(3-2*x)};

/** The rim of the block: true arcs at the corners, points along the edges so it can wobble. Skin corners are soft, knife
 *  corners crisp. Each point carries its normal, the distance run so far, and how wide the bevel towards the faces is. */
function rim(p,step){
  const n=p.length,per=p.reduce((s,a,i)=>{const b=p[(i+1)%n];return s+hypot(b[0]-a[0],b[1]-a[1])},0),rin=2*area(p)/per;
  const E=p.map((a,i)=>{const b=p[(i+1)%n],dx=b[0]-a[0],dy=b[1]-a[1],l=hypot(dx,dy)||1e-9;return{x:dx/l,y:dy/l,nx:dy/l,ny:-dx/l,l,cut:a[2]?1:0,b:min(a[2]?.015:.052,rin*.3)}});
  const C=p.map((v,i)=>{const e=E[(i+n-1)%n],f=E[i],turn=max(.02,atan2(e.x*f.y-e.y*f.x,e.x*f.x+e.y*f.y)),soft=!e.cut&&!f.cut,t=min((soft?min(.075,rin*.4):min(.018,rin*.25))*tan(turn/2),.32*e.l,.32*f.l,.12);
    const r=t/tan(turn/2);return{v,turn,t,r,b:min(e.b,f.b,r*.97),k:max(1,min(6,ceil(turn/(PI/8))+(soft?1:0)))}});
  const O=[];let arc=0,last=null;const put=(x,y,nx,ny,b)=>{if(last)arc+=hypot(x-last[0],y-last[1]);last=[x,y];O.push([x,y,nx,ny,arc,b])};
  for(let i=0;i<n;i++){const e=E[(i+n-1)%n],f=E[i],c=C[i],d=C[(i+1)%n],cx=c.v[0]-e.x*c.t-e.nx*c.r,cy=c.v[1]-e.y*c.t-e.ny*c.r;
    for(let k=0;k<=c.k;k++){const a=c.turn*k/c.k,nx=e.nx*cos(a)-e.ny*sin(a),ny=e.nx*sin(a)+e.ny*cos(a);put(cx+nx*c.r,cy+ny*c.r,nx,ny,c.b)}
    const a=c.t,L=f.l-c.t-d.t,m=max(1,ceil(L/step)),S=[];for(let k=1;k<m;k++)S.push(L*k/m);
    if(f.b>c.b*1.3&&L>.3)S.push(.035,.09);if(f.b>d.b*1.3&&L>.3)S.push(L-.035,L-.09);S.sort((x,y)=>x-y);
    let was=-1;for(const s of S){if(s-was<.012||s<.01||s>L-.01)continue;was=s;const w=min(c.b+(f.b-c.b)*ss(0,.1,s),d.b+(f.b-d.b)*ss(0,.1,L-s));put(c.v[0]+f.x*(a+s),c.v[1]+f.y*(a+s),f.nx,f.ny,w)}}
  // near a thin tip the bevels of both sides would meet: keep each within its share of the local thickness
  for(const o of O){let t=9;for(let i=0;i<n;i++){const f=E[i],k=-o[2]*f.nx-o[3]*f.ny;if(k>.05){const d=((p[i][0]-o[0])*f.nx+(p[i][1]-o[1])*f.ny)/k;if(d>1e-4&&d<t)t=d}}o[5]=min(o[5],t*.34)}
  const o=O[0];put(o[0],o[1],o[2],o[3],o[5]); // come back to the start with its own texture coordinate, so nothing smears
  return O}

/** Closed, rounded, subdivided mesh of the block (or of any polygon). Origin at (cx,cy). */
export function tofuGeometry(p,depth=TD,cx=0,cy=0){
  const O=rim(p,.16),m=O.length,c=centroid(p),h=depth/2,K=4,pos=[],nor=[],uv=[],idx=[];
  const put=(x,y,z,nx,ny,nz,u,v)=>{pos.push(x-cx,y-cy,z);nor.push(nx,ny,nz);uv.push(u,v)};
  // a ring at angle a round the bevel: 0 on the side, 90 degrees on the face (side of z: sg)
  const round=(sg,a)=>{const o=pos.length/3,ca=cos(a),sa=sin(a);for(const[x,y,nx,ny,arc,b]of O){const q=b*(1-ca),z=sg*(h-b+b*sa);put(x-nx*q,y-ny*q,z,nx*ca,ny*ca,sg*sa,arc*.6,z*.6+.4)}return o};
  const waist=z=>{const o=pos.length/3;for(const[x,y,nx,ny,arc]of O)put(x,y,z,nx,ny,0,arc*.6,z*.6+.4);return o};
  // a ring on the face, shrunk by f towards the middle
  const flat=(sg,f)=>{const o=pos.length/3;for(const[x,y,nx,ny,,b]of O){const X=c[0]+(x-nx*b-c[0])*f,Y=c[1]+(y-ny*b-c[1])*f;put(X,Y,sg*h,0,0,sg,X*.6,Y*.6)}return o};
  const join=(a,b)=>{for(let i=0;i<m-1;i++)idx.push(a+i,b+i,a+i+1,a+i+1,b+i,b+i+1)};
  const S=[];for(let k=K;k>=0;k--)S.push(round(1,k*PI/2/K));for(const t of[.3,-.3])S.push(waist(t*h));for(let k=0;k<=K;k++)S.push(round(-1,k*PI/2/K));
  for(let k=0;k<S.length-1;k++)join(S[k],S[k+1]);
  for(const sg of[1,-1]){const a=flat(sg,1),b=flat(sg,.72),d=flat(sg,.4),o=pos.length/3;put(c[0],c[1],sg*h,0,0,sg,c[0]*.6,c[1]*.6);
    if(sg>0){join(b,a);join(d,b)}else{join(a,b);join(b,d)}for(let i=0;i<m-1;i++)sg>0?idx.push(o,d+i,d+i+1):idx.push(o,d+i+1,d+i)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);return g}
