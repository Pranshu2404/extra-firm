// The skin of the tofu as two pictures of slopes, worked out once at the start (room-work.js does it on a thread of its own).
//   skin: slope in r and g, mottling in b, pores in a      bead: slope of the water beads, where there is one, how high it is
export const N=512;
export function skinData(){
  let sd=11;const R=()=>{sd=(sd*16807)%2147483647;return sd/2147483647},P=new Float32Array(65536).map(R),M=N-1;
  const vn=(x,y,w)=>{const X=Math.floor(x),Y=Math.floor(y),u=x-X,v=y-Y,a=u*u*u*(u*(u*6-15)+10),b=v*v*v*(v*(v*6-15)+10),q=(i,j)=>P[(((i%w)+w)%w)+(((j%w)+w)%w)*256];return(q(X,Y)*(1-a)+q(X+1,Y)*a)*(1-b)+(q(X,Y+1)*(1-a)+q(X+1,Y+1)*a)*b};
  // every octave is turned by an integer matrix: it still tiles, but the lattice never lines up with the faces
  const fbm=(u,v,f,o,s=0)=>{let r=0,a=.5,t=0,x=(u+v)*f+.9*Math.sin(v*6.283)+s*13.7,y=(v-u)*f+.9*Math.sin(u*6.283)+s*7.1;for(let i=0;i<o;i++){r+=a*vn(x+i*5.3,y+i*9.1,f);t+=a;a*=.5;const z=2*x+y;y=2*y-x;x=z}return r/t};
  const H=new Float32Array(N*N),B=new Float32Array(N*N),pore=new Float32Array(N*N),mot=new Float32Array(N*N);
  for(let y=0,i=0;y<N;y++)for(let x=0;x<N;x++,i++){const u=x/N,v=y/N,big=fbm(u,v,5,4,1),pt=fbm(u,v,4,3,2);
    // pressing cloth: a plain weave, pressed in more in some places than in others, never perfectly straight
    const wx=u*44+.35*Math.sin(v*6.283*2+1)+.5*fbm(u,v,6,2,3),wy=v*44+.3*Math.sin(u*6.283*2),k=Math.min(1,Math.max(0,(pt-.36)*4)),o=(Math.floor(wx)+Math.floor(wy))&1,w=o?Math.sin((wx%1)*Math.PI):Math.sin((wy%1)*Math.PI);
    H[i]=big*8+fbm(u,v,24,2,4)*1.1+Math.abs(w)*.85*k;mot[i]=fbm(u,v,5,3,5)}
  const dab=(A,cx,cy,r,h,f)=>{for(let y=Math.floor(cy-r-1);y<=cy+r+1;y++)for(let x=Math.floor(cx-r-1);x<=cx+r+1;x++){const d=Math.hypot(x-cx,y-cy)/r;if(d<1){const i=(y&M)*N+(x&M);A[i]=f(A[i],h,d)}}};
  // air bubbles: many tiny, few large, in clusters
  for(let i=0;i<900;i++){const a=R()*N,b=R()*N;if(fbm(a/N,b/N,4,2,6)<.42+R()*.2)continue;const r=1.7+R()**5*4.6;dab(H,a,b,r*1.25,r*.30,(o,h,d)=>o-h*(1-d*d)**2);dab(pore,a,b,r,.35+.65*R(),(o,h,d)=>Math.max(o,h*(1-d*d)))}
  // two faint creases left by the cloth
  for(let c=0;c<2;c++){const x0=R()*N,sl=(R()-.5)*.6;for(let y=0;y<N;y++){const cx=x0+sl*y+9*Math.sin(y/N*6.283+c*2);for(let k=-7;k<=7;k++){const i=y*N+((Math.round(cx)+k)&M);H[i]-=1.1*Math.exp(-k*k/9)*(.5+.5*Math.sin(y/N*6.283*1+c))}}}
  // water: beads of 1 to 4 mm, some run together
  for(let i=0;i<78;i++){const a=R()*N,b=R()*N,r=2.6+R()**3*8.5,f=(o,h,d)=>Math.max(o,h*(Math.sqrt(1-d*d*.587)-.643));dab(B,a,b,r,r*1.305,f);if(R()<.35)dab(B,a+(R()-.5)*r*1.3,b+r*(.5+R()*.9),r*.72,r*.94,f)} // caps that meet the skin at about 50 degrees
  const pack=(A,s,z,w)=>{const d=new Uint8Array(N*N*4);for(let y=0,i=0;y<N;y++)for(let x=0;x<N;x++,i++){const gx=(A[y*N+((x+1)&M)]-A[y*N+((x-1)&M)])*.5,gy=(A[((y+1)&M)*N+x]-A[((y-1)&M)*N+x])*.5;d[i*4]=127.5+Math.max(-1,Math.min(1,gx*s))*127;d[i*4+1]=127.5+Math.max(-1,Math.min(1,gy*s))*127;d[i*4+2]=Math.max(0,Math.min(1,z(i)))*255;d[i*4+3]=Math.max(0,Math.min(1,w(i)))*255}return d};
  return{skin:pack(H,.8,i=>mot[i],i=>pore[i]),bead:pack(B,.42,i=>B[i]>.4?1:B[i]*2.5,i=>B[i]/8)}}
