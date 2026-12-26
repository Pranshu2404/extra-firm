// The kitchen for phones: only the shapes that are drawn there, with their corners and their places in the baked light numbered anew, without gaps.
// Runs on the thread that makes the kitchen (room-work.js) and in the tool that cuts the baked light down to match (phone/lite-room.mjs).
/** from: which place in the full light every place of the small one comes from */
export function lighten(S){const from=[],merged={},pickOf=g=>{const I=g.i.subarray(g.nh,g.nh+g.nl),at=new Int32Array(g.nv).fill(-1),pick=[],i=new Uint32Array(I.length);for(let q=0;q<I.length;q++){const v=I[q];if(at[v]<0){at[v]=pick.length;pick.push(v)}i[q]=at[v]}return{i,pick}};
  const slim=(g,{i,pick},b)=>{const k=pick.length,T=(a,s)=>{const o=new a.constructor(k*s);for(let q=0,z=0;q<k;q++)for(let j=0,v=pick[q]*s;j<s;j++)o[z++]=a[v+j];return o};return{...g,p:T(g.p,3),n:T(g.n,3),u:T(g.u,2),c:T(g.c,4),m:T(g.m,4),b,i,nv:k,nh:i.length,nl:i.length,one:1}};
  for(const k in S.merged){const g=S.merged[k],P=pickOf(g),b=Float32Array.from(P.pick,(v,j)=>from.length+j);for(const v of P.pick)from.push(g.b[v]);merged[k]=slim(g,P,b)}
  const inst=S.inst.map(g=>{const P=pickOf(g),base=[];for(let n=0;n<g.list.length;n++){base.push(from.length);for(const v of P.pick)from.push(g.base[n]+g.b[v])}return{...slim(g,P,Float32Array.from(P.pick,(_,j)=>j)),base}});
  return{...S,merged,inst,slots:from.length,from}}
