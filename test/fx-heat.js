// Shared state between the effects and the render pipeline.
//
// `view`  uniforms every effect shader needs: size of the picture, clock, the tofu, the red phase.
// `heat`  the refraction layer. Meshes in heat.scene do not draw colour: they write how far the picture behind them
//         is bent (rg, in parts of the picture height) and how much light the bending gathers there (b, 0 = none). post.js renders it only while heat.on > 0 and looks the picture up
//         through it: heat shimmer, glass-like wake of a slash, shock ring, hot air over the burners.
import * as THREE from 'three';
import {LITE} from './lite.js';
export const view={px:{value:900},t:{value:0},red:{value:0},tofu:{value:new THREE.Vector3(0,0,0)},tint:{value:new THREE.Vector3(1,1,1)},level:2}; // tint: the colour of this chef's blades
export const heat={scene:new THREE.Scene(),on:0,uniforms:{tD:{value:null},nf:{value:new THREE.Vector2(.1,140)},res:{value:new THREE.Vector2(1,1)}}};
heat.scene.matrixWorldAutoUpdate=true;

/** GLSL: occlusion of a refraction fragment by the finished scene (needs heat.uniforms and vZ = view depth). */
export const heatGL=`uniform sampler2D tD;uniform vec2 nf,res;varying float vZ;
float seen(){float d=texture2D(tD,gl_FragCoord.xy*res).x;float z=nf.x*nf.y/max(nf.y-d*(nf.y-nf.x),1e-5);return smoothstep(-.02,.35,z-vZ);}`;

/** refraction adds up where layers overlap */
export const heatMat=o=>new THREE.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,...o,uniforms:{...heat.uniforms,px:view.px,t:view.t,...o.uniforms}});

/** Light: premultiplied colour, so one material can both add light (alpha 0) and cover what is behind it (alpha 1).
 *  The alpha channel of the picture collects "this pixel is an effect" (1 + coverage); depth of field keeps those sharp. */
export const lightMat=o=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.OneFactor,...o,uniforms:{px:view.px,t:view.t,tc:view.tint,...noiseUn,...o.uniforms}});

/** Light that falls on a surface: multiplies what is already there, so the wood keeps its grain under it. */
export const poolMat=o=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.DstColorFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,...o,uniforms:{px:view.px,t:view.t,tc:view.tint,...noiseUn,...o.uniforms}});

/** GLSL: small helpers used by several effects. Phones look the noise up in two small pictures instead of working it out */
const N1=64,noise=()=>{const S=n=>Array.from({length:n},(_,i)=>{const s=Math.sin(i*127.1+311.7)*43758.5453;return s-Math.floor(s)}),e=f=>f*f*(3-2*f),pic=(d,w,h)=>{const t=new THREE.DataTexture(d,w,h,THREE.RedFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t},
    a=S(N1),A=new Uint8Array(N1*8),b=S(N1*N1),B=new Uint8Array(N1*N1*16),W=N1*4;for(let i=0;i<A.length;i++){const x=(i+.5)/8,k=x|0;A[i]=255*(a[k]+(a[(k+1)%N1]-a[k])*e(x-k))+.5}
    for(let y=0;y<W;y++)for(let x=0;x<W;x++){const u=(x+.5)/4,v=(y+.5)/4,i=u|0,j=v|0,I=(i+1)%N1,J=((j+1)%N1)*N1,f=e(u-i),p=b[i+j*N1],q=b[i+J];B[y*W+x]=255*((p+(b[I+j*N1]-p)*f)*(1-e(v-j))+(q+(b[I+J]-q)*f)*e(v-j))+.5}
    return{uN1:{value:pic(A,N1*8,1)},uN2:{value:pic(B,W,W)}}};
export const noiseUn=LITE.on?noise():{};
export const noiseGL=LITE.on?`uniform mediump sampler2D uN1,uN2;float sq(float x){return x*x;}
float n1(float x){return texture2D(uN1,vec2(x*${(1/N1).toFixed(8)},.5)).r;}
float n2(vec2 p){return texture2D(uN2,p*${(1/N1).toFixed(8)}).r;}
`:`float sq(float x){return x*x;} // pow(x,2.) is undefined for negative x
float h1(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
`;
