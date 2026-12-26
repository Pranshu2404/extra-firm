// The arc a knife draws: a thin crescent along the path of the tip, never wider than half a hand, crisp at its outer edge.
// Only a real cut draws one: the tip has to be fast, and game.js can say that he is not cutting at all (`on`).
// The path is a spline through the last positions, so it stays round however few frames the swing had.
import * as THREE from 'three';
import {lightMat,noiseGL} from './fx-heat.js';
const M=56,K=4,H=26,LIFE=.17,W=.44; // W: greatest width of the crescent
const V0=108,V1=60; // speed of the tip: cuts reach 150 to 270, while winding up, fright, being hit and triumph stay below 105
const V=`attribute vec3 aa;varying vec3 vA;varying float vP;uniform float px;void main(){vA=aa;vec4 c=projectionMatrix*viewMatrix*vec4(position,1.);vP=projectionMatrix[1][1]*px*.5/max(c.w,.05);gl_Position=c;}`;
const F=noiseGL+`uniform float red;varying vec3 vA;varying float vP;void main(){ // vA: age 0..1, across 0 (inside) .. 1 (tip), strength
  float g=clamp(vA.x,0.,1.),k=clamp(vA.y,0.,1.),far=(1.-k)*${W.toFixed(2)}*vP; // far: pixels from the path of the tip
  float edge=exp(-far/1.7),body=k*k*k*.42,lines=.5+n1(k*17.)*n1(k*43.+3.),fade=pow(max(1.-g,0.),1.5)*vA.z*smoothstep(1.02,.97,k);
  vec3 c=mix(vec3(.90,1.,1.2),vec3(1.7,.50,.46),red)*edge*1.3+mix(vec3(.50,.64,.92),vec3(.62,.05,.055),red)*body*lines;
  gl_FragColor=vec4(c*fade,clamp(edge*.4+body*.35,0.,1.)*fade);}`;
export class Trails{
  constructor(root){this.root=root;this.l=[];this.red={value:0}}
  add(knife){const g=new THREE.BufferGeometry(),ix=[],n=M*K;for(let i=0;i<M-1;i++)for(let j=0;j<K-1;j++){const a=i*K+j,b=a+K;ix.push(a,b,a+1,b,b+1,a+1)}g.setIndex(ix);
    const P=new THREE.BufferAttribute(new Float32Array(n*3),3),A=new THREE.BufferAttribute(new Float32Array(n*3),3);P.setUsage(THREE.DynamicDrawUsage);A.setUsage(THREE.DynamicDrawUsage);g.setAttribute('position',P);g.setAttribute('aa',A);
    const m=new THREE.Mesh(g,lightMat({vertexShader:V,fragmentShader:F,uniforms:{red:this.red}}));m.frustumCulled=false;m.renderOrder=5;m.name='fx-trail';this.root.add(m);
    this.l.push({knife,m,P,A,h:Array.from({length:H},()=>({a:new THREE.Vector3(),b:new THREE.Vector3(),k:0,t:9})),n:0,v:0,tip:(knife.userData.tip||new THREE.Vector3(3.7,0,0)).clone()})}
  step(dt,red,on=true){this.red.value=Math.min(1,Math.max(0,red));for(const T of this.l){const h=T.h;if(dt>0){
        const p=h[0],q=h[h.length-1];q.b.copy(T.tip);T.knife.localToWorld(q.b);q.a.copy(T.tip).multiplyScalar(.12);T.knife.localToWorld(q.a);const v=T.n?q.b.distanceTo(p.b)/dt:0;T.v+=(v-T.v)*.7;
        q.k=on&&T.knife.visible?Math.min(1,Math.max(0,(T.v-V0)/V1)):0;q.t=0;if(v>400)for(const e of h)e.k=0;h.pop();h.unshift(q);for(let i=1;i<h.length;i++)h[i].t+=dt;T.n++}
      // how far back the bright part reaches
      let e=0,s1=0;while(e<H-1&&h[e+1].t<LIFE&&T.n>e+1)e++;for(let i=0;i<=e;i++)s1=Math.max(s1,h[i].k);const live=s1>.01&&e>1;T.m.visible=live;if(!live)continue;
      const P=T.P.array,A=T.A.array;for(let i=0;i<M;i++){const s=i/(M-1)*e,j=Math.min(e-1,Math.floor(s)),u=s-j,p0=h[Math.max(0,j-1)],p1=h[j],p2=h[j+1],p3=h[Math.min(e,j+2)],age=(p1.t+(p2.t-p1.t)*u)/LIFE,len=Math.max(.5,p1.a.distanceTo(p1.b)),wide=W/len*Math.sqrt(Math.max(0,Math.min(1,age*3+.25)*(1-age))),k=p1.k+(p2.k-p1.k)*u;
        for(let c=0;c<K;c++){const e1=c/(K-1),f=1-wide*(1-e1),o=(i*K+c)*3;for(let d=0;d<3;d++){const g=(q)=>{const a=d==0?q.a.x:d==1?q.a.y:q.a.z,b=d==0?q.b.x:d==1?q.b.y:q.b.z;return a+(b-a)*f},a=g(p0),b=g(p1),c1=g(p2),d1=g(p3);
            P[o+d]=.5*(2*b+(c1-a)*u+(2*a-5*b+4*c1-d1)*u*u+(3*b-a-3*c1+d1)*u*u*u)}A[o]=age;A[o+1]=1-(1-e1)*wide*len/W;A[o+2]=k}}
      T.P.needsUpdate=T.A.needsUpdate=true}}
  clear(){for(const T of this.l){for(const q of T.h)q.k=0;T.n=0}}
}
