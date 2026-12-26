// What the tofu's side of the match did, played back on the chef's side a moment later. The pictures arrive in lumps; the reel turns them into one smooth
// film: it runs as far behind as the connection needs, and no further. No rendering and no network in here.
const {min,max,abs}=Math,clamp=(v,a,b)=>v<a?a:v>b?b:v;

/** one picture: r real time on the tofu's side (s), g second of the match, c middle of the block, d how far it has come, n cuts ready, f the big move, a cuts answered, b big moves answered, s second of the song */
export const F=['r','g','c','d','n','f','a','b','s'], SCALE=[1e3,1e3,1e3,1e2,1e2,1e2,1,1,1e3];
export const pack=o=>F.map((k,i)=>o[k]==null?0:Math.round(o[k]*SCALE[i])), unpack=l=>Object.fromEntries(F.map((k,i)=>[k,(l[i]||0)/SCALE[i]]));

export class Reel{
  constructor(){this.clear()}
  clear(){this.l=[];this.off=[];this.p=null;this.base=null;this.wait=.075;this.dry=0}
  /** how far behind the newest picture the film runs, in seconds */
  get behind(){return this.wait}
  /** a picture has arrived at local time a (s) */
  add(o,a){const l=this.l;if(l.length&&o.r<=l[l.length-1].r)return;l.push(o);if(l.length>90)l.splice(0,30);
    // the quickest ones of the last seconds tell how long the way is; how much later the slow ones come, how much must be kept in hand
    const q=this.off;q.push(a-o.r);if(q.length>150)q.shift();const m=min(...q),s=q.slice(-90).map(x=>x-m).sort((x,y)=>x-y),late=s[Math.floor((s.length-1)*.94)];
    this.base=this.base==null?m:m<this.base?m:this.base+(m-this.base)*.05;const w=clamp(late+.034+.012,.05,.34);this.wait=this.wait<w?min(w,this.wait+.012):max(w,this.wait-.0006)}
  /** move on to local time t (s), rdt since the last time. hold: do not run past this second of the match on a guess. Returns the picture at that point, or null when there is none yet */
  at(t,rdt,hold=1e9){const l=this.l;if(!l.length)return null;const want=t-this.base-this.wait;
    if(this.p==null||abs(want-this.p)>.30)this.p=want;else this.p+=rdt*(1+clamp((want-this.p)*1.6,-.12,.15));
    const p=this.p,z=l[l.length-1];this.dry=max(0,t-this.base-z.r);
    if(p<=l[0].r)return{...l[0],v:0};
    if(p>=z.r){const y=l[l.length-2]||z,h=max(.001,z.r-y.r),e=min(p-z.r,.09),live=z.g>y.g?1:0,v=clamp((z.c-y.c)/h,-12,12);const g=min(z.g+e*live,max(z.g,hold));return{...z,g,c:z.c+v*(g-z.g),d:z.d+(live?(z.d-y.d)/h*e:0),s:z.s+(z.s>y.s?e:0),v:live?v:0}}
    let i=l.length-2;while(i>0&&l[i].r>p)i--;const A=l[i],B=l[i+1],h=B.r-A.r,u=clamp((p-A.r)/h,0,1),mix=(a,b)=>a+(b-a)*u;
    // the block's way is a curve through the pictures, so that it neither jerks nor lags
    const Z=l[i-1],Y=l[i+2],w=(B.c-A.c)/h,near=(q,r)=>r<.2?q:w,va=Z?near((B.c-Z.c)/(B.r-Z.r),B.r-Z.r):w,vb=Y?near((Y.c-A.c)/(Y.r-A.r),Y.r-A.r):w,u2=u*u,u3=u2*u,H=[2*u3-3*u2+1,u3-2*u2+u,-2*u3+3*u2,u3-u2];
    return{...(u<.5?A:B),g:mix(A.g,B.g),d:mix(A.d,B.d),n:mix(A.n,B.n),f:B.f<A.f?A.f:mix(A.f,B.f),a:A.a,b:A.b,s:mix(A.s,B.s),c:H[0]*A.c+H[1]*h*va+H[2]*B.c+H[3]*h*vb,v:mix(va,vb)}}
}
