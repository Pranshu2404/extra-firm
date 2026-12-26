// Polygon maths for the tofu's cross-section. No three.js in here, so the simulation can use it too.
//
// A polygon is a convex, counter-clockwise list of points [x, y, cut]. `cut` describes the edge that STARTS at that
// point: 0 = the block's own moulded skin, 1 = a face a knife made. Cut faces get crisp edges, skin gets soft ones.

export const TW=1, TH=1.5, TD=1, AREA0=TW*TH;
export const fresh=()=>[[-.5,0,0],[.5,0,0],[.5,1.5,0],[-.5,1.5,0]];

export function area(p){let a=0;for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length];a+=q[0]*r[1]-r[0]*q[1]}return a/2}
export function bounds(p){let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const q of p){if(q[0]<a)a=q[0];if(q[0]>c)c=q[0];if(q[1]<b)b=q[1];if(q[1]>d)d=q[1]}return[a,b,c,d]}
export function centroid(p){let a=0,x=0,y=0;for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length],k=q[0]*r[1]-r[0]*q[1];a+=k;x+=(q[0]+r[0])*k;y+=(q[1]+r[1])*k}
  return Math.abs(a)>1e-12?[x/(3*a),y/(3*a)]:[p[0][0],p[0][1]]}
/** second moment about the centroid, divided by the area (the squared radius of gyration) */
export function gyration2(p){const c=centroid(p);let a=0,s=0;for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length],x0=q[0]-c[0],y0=q[1]-c[1],x1=r[0]-c[0],y1=r[1]-c[1],k=x0*y1-x1*y0;
    a+=k/2;s+=k*(x0*x0+x0*x1+x1*x1+y0*y0+y0*y1+y1*y1)/12}return a>1e-12?s/a:0}

/** drop points that sit on top of each other or on a straight edge; edge kinds survive */
export function clean(o){
  const near=(a,b)=>Math.abs(a[0]-b[0])<.004&&Math.abs(a[1]-b[1])<.004;
  for(let i=0;i<o.length&&o.length>2;){const a=o[i],j=(i+1)%o.length,b=o[j];if(near(a,b)){a[2]=b[2];o.splice(j,1);if(j<i)i--}else i++}
  for(let i=0;i<o.length&&o.length>3;){const n=o.length,a=o[(i+n-1)%n],b=o[i],c=o[(i+1)%n],ux=c[0]-a[0],uy=c[1]-a[1],l=Math.hypot(ux,uy)||1;
    if(Math.abs((b[0]-a[0])*uy-(b[1]-a[1])*ux)/l<.0012){if(Math.hypot(c[0]-b[0],c[1]-b[1])>Math.hypot(b[0]-a[0],b[1]-a[1]))a[2]=b[2];o.splice(i,1);i=Math.max(0,i-1)}else i++}
  return o.length>2&&area(o)>1e-4?o:null}

/** split polygon by the line n.p = d; returns [side >= d, side <= d], either may be null */
export function split(p,nx,ny,d){
  const half=g=>{const o=[],n=p.length;for(let i=0;i<n;i++){const a=p[i],b=p[(i+1)%n];let s=g*(a[0]*nx+a[1]*ny-d),t=g*(b[0]*nx+b[1]*ny-d);if(Math.abs(s)<1e-6)s=0;if(Math.abs(t)<1e-6)t=0;
      if(s>=0)o.push([a[0],a[1],s===0&&t<0?1:a[2]||0]);
      if(s>0&&t<0||s<0&&t>0){const k=s/(s-t);o.push([a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,s>0?1:a[2]||0])}}
    return clean(o)};
  return[half(1),half(-1)]}

/** a slash in world space: passes through (x,0), leaning by th from vertical (positive leans right) */
export const plane=(x,th,ox=0)=>[Math.cos(th),-Math.sin(th),(x-ox)*Math.cos(th)];
/** signed clearance of polygon p (at world x = ox) from a slash; 0 or less means it is cut */
export function clearance(p,ox,x,th){const[a,b,d]=plane(x,th,ox);let lo=1e9,hi=-1e9;for(const q of p){const s=q[0]*a+q[1]*b-d;if(s<lo)lo=s;if(s>hi)hi=s}return lo>0?lo:hi<0?-hi:-Math.min(hi,-lo)}
/** cut p with slashes [{x,th}] and an optional cage {x,g,n}; the largest piece is `keep` */
export function cut(p,ox,lines,grid){let P=[p];
  for(const l of lines){const[a,b,d]=plane(l.x,l.th,ox);P=P.flatMap(q=>split(q,a,b,d).filter(Boolean))}
  if(grid){const g=grid.g,n=grid.n,x0=grid.x-ox-g/2;for(let i=0;i<n;i++)P=P.flatMap(q=>split(q,1,0,x0+i*g/(n-1)).filter(Boolean));
    for(let i=1;i<n;i++)P=P.flatMap(q=>{const c=centroid(q);return c[0]>x0&&c[0]<x0+g?split(q,0,1,i*g/(n-1)).filter(Boolean):[q]})}
  P.sort((a,b)=>area(b)-area(a));return{keep:P[0]||p,frags:P.slice(1)}}
export const shift=(p,x,y)=>p.map(q=>[q[0]+x,q[1]+y,q[2]||0]);
/** turn about (px,0) by a */
export const turn=(p,px,a)=>{const c=Math.cos(a),s=Math.sin(a);return p.map(q=>[px+(q[0]-px)*c-q[1]*s,(q[0]-px)*s+q[1]*c,q[2]||0])};
