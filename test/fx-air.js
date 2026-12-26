// The air of the kitchen: steam lit by the hood from above and the burners from below, dust, the glow and shaft under the
// ceiling tube, hot air over the flames, and in the last phase embers and red haze.
import * as THREE from 'three';
import {lightMat,noiseGL,view,heat,heatGL,heatMat} from './fx-heat.js';
import {LITE} from './lite.js';
import {HOODBARS,LANT} from './room-set.js';
import {U} from './room-mat.js';
const R=Math.random,add={transparent:true,depthWrite:false,blending:THREE.AdditiveBlending};
/** wisps: domain-warped noise, two densities in two channels, tileable */
function wisps(){const N=256,P=new Float32Array(65536).map(R),d=new Uint8Array(N*N*4),vn=(x,y,w)=>{const X=Math.floor(x),Y=Math.floor(y),u=x-X,v=y-Y,a=u*u*(3-2*u),b=v*v*(3-2*v),q=(i,j)=>P[(((i%w)+w)%w)+(((j%w)+w)%w)*256];return(q(X,Y)*(1-a)+q(X+1,Y)*a)*(1-b)+(q(X,Y+1)*(1-a)+q(X+1,Y+1)*a)*b},
    f=(u,v,w,o)=>{let r=0,a=.5,t=0;for(let i=0;i<o;i++){r+=a*vn(u*w,v*w,w);t+=a;a*=.55;w*=2}return r/t};
  for(let y=0,i=0;y<N;y++)for(let x=0;x<N;x++,i+=4){const u=x/N,v=y/N,wx=f(u,v,4,3)-.5,wy=f(u+.37,v+.61,4,3)-.5,a=f(u+wx*.35,v+wy*.35,4,5),b=f(u+wy*.6+.2,v+wx*.6,7,4);d[i]=Math.min(255,Math.max(0,(a-.30)*2.3*255));d[i+1]=Math.min(255,Math.max(0,(b-.25)*2*255));d[i+3]=255}
  const t=new THREE.DataTexture(d,N,N,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t}
export class Air{
  constructor(root){const red=view.red,t=view.t;this.t=t;this.red=red;
    /* ---- steam ---- */
    const n=30,g=new THREE.InstancedBufferGeometry(),q=new THREE.PlaneGeometry(1,1);g.index=q.index;g.setAttribute('position',q.attributes.position);g.setAttribute('uv',q.attributes.uv);
    // most of it stands behind the chef, over the pots; a little drifts along the hood and over the counter
    const pots=[-11.6,-7.6,-3.2,3.4,7.4,11.2],a=new Float32Array(n*4),b=new Float32Array(n*4);for(let i=0;i<n;i++){const k=i<20;a.set([k?pots[i%6]+(R()-.5)*2.6:(R()-.5)*22,k?-37.2+R()*1.6:-35.6+R()*1.2,(i*.618)%1,k?3.2+R()*2.4:5+R()*3],i*4);b.set([R()*40,k?1:.55,.7+R()*.6,k?1.6:4.5],i*4)}
    g.setAttribute('s',new THREE.InstancedBufferAttribute(a,4));g.setAttribute('w',new THREE.InstancedBufferAttribute(b,4));g.instanceCount=n;this.steamN=n;
    this.steamM=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{t,m:{value:wisps()},k:{value:1},red},vertexShader:`attribute vec4 s,w;uniform float t;varying vec2 u,u0;varying float al,hy,vs;void main(){float k=fract(t*.052*w.z+s.z);
        vec3 p=vec3(s.x+sin(t*.31+w.x)*.8*k+sin(w.x*3.)*k*1.1,w.w+k*(9.8-w.w),s.y);float z=s.w*(.42+k*1.35),a=(w.x+t*.05*(w.z-1.))*.6;vec4 q=viewMatrix*vec4(p,1.);q.xy+=mat2(cos(a),-sin(a),sin(a),cos(a))*position.xy*vec2(z*.92,z*1.25);gl_Position=projectionMatrix*q;
        u=uv;u0=uv*.62+vec2(w.x*.37,w.x*.21);al=smoothstep(0.,.22,k)*smoothstep(1.,.52,k)*w.y;hy=clamp((p.y+position.y*z)/10.,0.,1.);vs=w.x;}`,
      fragmentShader:`uniform sampler2D m;uniform float t,k,red;varying vec2 u,u0;varying float al,hy,vs;void main(){vec2 c=u-.5;float r=dot(c,c)*4.;if(r>1.)discard;float f=texture2D(m,u0*.5+vec2(t*.006,-t*.031)).g-.5;
        float d=texture2D(m,u0*.8+vec2(f*.13,-t*.020+f*.08),1.4).r;d=d*(.45+.75*d);float a=d*(1.-r)*(1.-r)*al*k*.30*(1.-.62*red);
        vec3 lit=mix(vec3(.21,.25,.36),vec3(.62,.50,.35),smoothstep(.12,.55,hy))+vec3(.36,.27,.17)*smoothstep(.62,1.,hy);lit=mix(lit,vec3(.42,.075,.045)*(.5+hy),red*.6);
        gl_FragColor=vec4(lit*(.7+.6*d),min(a,.4));}`});
    if(LITE.on){const S=this.steamM;S.vertexShader=S.vertexShader.replace('varying float al,hy,vs;','varying float al;varying vec3 lit;varying vec4 mu;uniform float k,red;').replace('hy=clamp(','float hy=clamp(').replace('vs=w.x;',`al*=k*.72*(1.-.62*red);mu=vec4(u0*.5+vec2(t*.006,-t*.031),u0*.8-vec2(.065,t*.020+.04));
        lit=mix(vec3(.21,.25,.36),vec3(.62,.50,.35),smoothstep(.12,.55,hy))+vec3(.36,.27,.17)*smoothstep(.62,1.,hy);lit=mix(lit,vec3(.42,.075,.045)*(.5+hy),red*.6);u=(uv-.5)*2.;`);
      S.fragmentShader='uniform mediump sampler2D m;varying mediump vec2 u;varying highp vec4 mu;varying mediump float al;varying mediump vec3 lit;void main(){mediump float r=1.-dot(u,u);if(r<=0.)discard;mediump float f=texture2D(m,mu.xy).g,d=texture2D(m,mu.zw+f*vec2(.13,.08),1.4).r;d*=.45+.75*d;gl_FragColor=vec4(lit*(.7+.6*d),min(d*r*r*al,.55));}'}
    const st=new THREE.Mesh(g,this.steamM);st.frustumCulled=false;st.renderOrder=1;st.name='fx-steam';root.add(st);this.steam=st;
    /* ---- smoke along both sides of the board: only when somebody asks for it (low: 0..1) ---- */
    this.low={value:0};{const n=22,g=new THREE.InstancedBufferGeometry(),q=new THREE.PlaneGeometry(1,1),a=new Float32Array(n*4),b=new Float32Array(n*4);g.index=q.index;g.setAttribute('position',q.attributes.position);g.setAttribute('uv',q.attributes.uv);
      for(let i=0;i<n;i++){const s=i%2?1:-1,far=i<8;a.set([far?(R()-.5)*20:s*(4.3+R()*4.2),far?.6+R()*2.4:-.7+R()*1.1,far?-36+R()*3:-32+(i-8)/(n-8)*31,far?7+R()*4:4.6+R()*2.6],i*4);b.set([R()*40,.5+R(),far?1:.75,s],i*4)}
      g.setAttribute('s',new THREE.InstancedBufferAttribute(a,4));g.setAttribute('w',new THREE.InstancedBufferAttribute(b,4));g.instanceCount=n;
      const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{t,m:this.steamM.uniforms.m,k:this.low,beat:this.beat={value:0},fire:this.warm={value:0}},vertexShader:`attribute vec4 s,w;uniform float t;varying vec2 u,u0;varying float al,hy,nz;void main(){vec3 p=s.xyz;p.x+=sin(t*.11*w.y+w.x)*1.1;p.y+=sin(t*.23+w.x*2.)*.22;float z=s.w,a=w.x+t*.035*w.w;vec4 q=viewMatrix*vec4(p,1.);q.xy+=position.xy*vec2(z*1.35,z*.72);gl_Position=projectionMatrix*q;u=uv;u0=mat2(cos(a),-sin(a),sin(a),cos(a))*(uv-.5)*.55+w.x*.37;al=w.z*smoothstep(1.5,5.,-q.z);hy=position.y+.5;nz=smoothstep(-10.,-32.,p.z);}`,
        fragmentShader:`uniform sampler2D m;uniform float t,k,beat,fire;varying vec2 u,u0;varying float al,hy,nz;void main(){vec2 c=(u-.5)*2.;float r=dot(c,c);if(r>1.)discard;float f=texture2D(m,u0*.6+vec2(t*.011,-t*.007)).g-.5,d=texture2D(m,u0+vec2(f*.16-t*.009,f*.12),1.2).r;d*=.35+.85*d;
          float a=d*(1.-r)*(1.-r)*al*k*.95;vec3 moon=mix(vec3(.050,.072,.125),vec3(.060,.034,.030),fire),glow=mix(vec3(.40,.030,.022),vec3(.34,.055,.012),fire)*(1.+1.4*beat);gl_FragColor=vec4(mix(moon,glow,nz*(.35+.65*hy))*(.45+.9*d),min(a,.72));}`});
      const o=new THREE.Mesh(g,m);o.frustumCulled=false;o.renderOrder=1;o.name='fx-smoke';root.add(o);this.smoke=o}
    /* ---- dust ---- */
    {const n=190,g=new THREE.BufferGeometry(),p=new Float32Array(n*3);for(let i=0;i<n;i++)p.set([(R()-.5)*(R()<.45?7:24),R()*15,-34+R()*41],i*3);g.setAttribute('position',new THREE.BufferAttribute(p,3));
      this.dustM=new THREE.ShaderMaterial({...add,uniforms:{t,px:view.px,red},vertexShader:`uniform float t,px;varying float a,s;void main(){vec3 p=position;p+=vec3(sin(t*.21+p.y*3.),sin(t*.17+p.x*2.)*.8-.0*t,cos(t*.19+p.z))*.7;vec4 q=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;float d=max(-q.z,.1),z=fract(position.x*7.3+position.z);
          s=max(.034*(.6+z*z*1.4)*px/d,1.3);gl_PointSize=min(s,9.);
          // brighter in the shaft under the tube and near the hood; a slow twinkle as flakes turn
          float shaft=exp(-p.x*p.x*.12)*smoothstep(1.,12.,p.y),tw=.55+.45*sin(t*(1.+z*2.)+position.y*9.);a=(.10+.9*shaft)*tw*min(1.,s*s*.22)*smoothstep(.5,2.5,d)*(d<4.?.35:1.);}`,
        fragmentShader:`uniform float red;varying float a,s;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(mix(vec3(1.,.88,.70),vec3(1.,.30,.14),red*.7)*a*.42*smoothstep(1.,.15,r),0.);}`});const m=new THREE.Points(g,this.dustM);m.frustumCulled=false;m.renderOrder=2;m.name='fx-dust';root.add(m)}
    /* ---- the tube: light scattered by the hazy air, worked out along each line of sight, with a faint shaft hanging down ---- */
    this.tube={value:new THREE.Vector4(0,14.35,-28,-1)};
    {const m=new THREE.ShaderMaterial({...add,side:THREE.BackSide,uniforms:{t,tube:this.tube,k:{value:1},red},vertexShader:'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
        fragmentShader:noiseGL+`uniform vec4 tube;uniform float t,k,red;varying vec3 w;void main(){vec3 C=cameraPosition,D=normalize(w-C),A=vec3(tube.xy,tube.z),B=vec3(tube.xy,tube.w);
          // closest approach of the eye ray to the tube segment
          vec3 S=B-A,r=C-A;float b=dot(D,S),c=dot(S,S),d=dot(D,r),e=dot(S,r),den=max(c-b*b,1e-4),s=clamp((e-b*d)/den,0.,1.),q=max(dot(A+S*s-C,D),0.);vec3 P=C+D*q,L=P-(A+S*s);float x=length(L),below=smoothstep(.6,-.6,L.y/max(x,.05));
          float g=.0105/(x*x*.9+.055)+.0052*exp(-x*.62)*(.55+.9*below);
          // smoke drifting through the shaft
          float n=n2(P.xy*.55+vec2(t*.05,-t*.09))*.6+n2(P.xz*.7+vec2(-t*.07,t*.03))*.4;g*=.72+.56*n;g*=smoothstep(5.4,2.6,abs(w.x))*smoothstep(8.4,11.,w.y);
          gl_FragColor=vec4(mix(vec3(1.,.90,.74),vec3(1.,.74,.56),red)*g*k,0.);}`}),o=new THREE.Mesh(new THREE.BoxGeometry(11,7.2,33).translate(0,12.0,-14.6),m);o.frustumCulled=false;o.renderOrder=2;o.name='fx-tube';if(!LITE.on)root.add(o);this.tubeM=m}
    if(LITE.on)this.halos(root,red);
    /* ---- embers and red haze: only in the last phase ---- */
    {const n=90,g=new THREE.InstancedBufferGeometry(),q=new THREE.PlaneGeometry(2,2),a=new Float32Array(n*4);g.index=q.index;g.setAttribute('position',q.attributes.position);for(let i=0;i<n;i++)a.set([(R()-.5)*24,R(),-39+R()*22,R()],i*4);g.setAttribute('s',new THREE.InstancedBufferAttribute(a,4));g.instanceCount=n;
      this.embM=new THREE.ShaderMaterial({...add,uniforms:{t,px:view.px,red,more:{value:1}},vertexShader:`attribute vec4 s;uniform float t,px,red,more;varying vec2 q;varying float a;void main(){q=position.xy;float v=.10+.16*s.w,k=fract(s.y+t*v),y=-1.5+k*15.;vec3 p=vec3(s.x+sin(t*1.3+s.w*40.)*.35+sin(k*9.+s.x)*.5,y,s.z),u=vec3(cos(t*1.3+s.w*40.)*.45+cos(k*9.+s.x)*4.5*v,15.*v,0.);
          vec4 c=viewMatrix*vec4(p,1.),b=viewMatrix*vec4(p-u*.05,1.);float P=projectionMatrix[1][1]*px*.5/max(-c.z,.1);vec2 d=c.xy-b.xy;float l=length(d);d=l>1e-4?d/l:vec2(0.,1.);float w=max(.016+.018*s.w*s.w,.8/P)*2.2;vec4 m=mix(b,c,position.y*.5+.5);m.xy+=d*position.y*w+vec2(-d.y,d.x)*position.x*w;gl_Position=projectionMatrix*m;
          a=min(red*more,1.7)*smoothstep(0.,.1,k)*pow(max(1.-k,0.),1.2)*(.55+.45*sin(t*(9.+s.w*14.)+s.x*7.))*smoothstep(1.5,4.,-c.z);}`,
        fragmentShader:'varying vec2 q;varying float a;void main(){float r=exp(-dot(q,q)*3.2);gl_FragColor=vec4((vec3(1.7,.30,.05)*r+vec3(1.4,1.0,.5)*r*r*r)*a,0.);}'});const m=new THREE.Mesh(g,this.embM);m.frustumCulled=false;m.renderOrder=5;m.name='fx-embers';m.visible=false;root.add(m);this.emb=m}
    /* ---- hot air over the burners (refraction layer) ---- */
    {const n=6,g=new THREE.InstancedBufferGeometry(),q=new THREE.PlaneGeometry(1,1),a=new Float32Array(n*3);g.index=q.index;g.setAttribute('position',q.attributes.position);pots.forEach((x,i)=>a.set([x,3.6,-37.4],i*3));g.setAttribute('s',new THREE.InstancedBufferAttribute(a,3));g.instanceCount=n;
      const m=new THREE.Mesh(g,heatMat({depthTest:false,vertexShader:'attribute vec3 s;varying vec2 u;varying vec3 w;varying float vZ;void main(){u=position.xy*2.;w=s+vec3(position.x*3.6,position.y*6.4,0.);vec4 c=viewMatrix*vec4(w,1.);vZ=-c.z;gl_Position=projectionMatrix*c;}',
        fragmentShader:heatGL+noiseGL+'uniform float t;varying vec2 u;varying vec3 w;void main(){float f=smoothstep(1.,.2,abs(u.x))*smoothstep(1.,.3,u.y)*smoothstep(-1.,-.75,u.y);vec2 p=w.xy*vec2(2.1,1.1)+vec2(0.,-t*2.3);vec2 n=vec2(n2(p),n2(p+17.3))-.5;gl_FragColor=vec4(n*f*.0021*seen(),0.,0.);}'}));m.frustumCulled=false;m.visible=false;heat.scene.add(m);this.hot=m}}
  /** phones have no bloom: every lamp brings its own halo along, a card round a line from a to b that always faces the camera */
  halos(root,red){const L=[[0,14.3,-28,0,14.3,-1, 2.6,1,0, 1.,.94,.86],...HOODBARS.map(([a,b])=>[a,10,-37.4,b,10,-37.4, 1.7,.80,1, 1.,.91,.80]),...LANT.map(([x,y,z])=>[x,y-.6,z,x,y+.6,z, 2.6,.42,2, 1.,.62,.30])],n=L.length,g=new THREE.InstancedBufferGeometry(),q=new THREE.PlaneGeometry(3,1,3,1);g.index=q.index;g.setAttribute('position',q.attributes.position);
    [['hA',0],['hB',3],['hK',6],['hC',9]].forEach(([k,o])=>g.setAttribute(k,new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap(l=>l.slice(o,o+3))),3)));g.instanceCount=n;
    const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,uniforms:{red,uShat:U.uShat,k:this.haloK={value:new THREE.Vector3(1,1,1)}},vertexShader:`attribute vec3 hA,hB,hK,hC;uniform vec3 k;uniform float red,uShat;varying vec2 q;varying float l,r;varying vec3 c;void main(){vec3 a=(viewMatrix*vec4(hA,1.)).xyz,b=(viewMatrix*vec4(hB,1.)).xyz;if(b.z>-.6)b=mix(a,b,(a.z+.6)/min(a.z-b.z,-1e-3));
        vec2 d=b.xy/-b.z-a.xy/-a.z;float n=length(d);d=n>1e-4?d/n:vec2(1.,0.);l=length(b-a);r=hK.x;float s=step(0.,position.x),e=clamp(position.x*2.,-2.,2.)*.5,w=position.y*2.;e=abs(e)<1.?0.:sign(e);vec3 p=mix(a,b,s);p.xy+=(d*e+vec2(-d.y,d.x)*w)*r;q=vec2(s*l+e*r,w*r);vec4 o=projectionMatrix*vec4(p,1.);vec4 f=projectionMatrix*vec4(p*(1.-(hK.z<.5?.38:min(1.8/-p.z,.5))),1.);o.z=f.z/f.w*o.w;gl_Position=o;
        float on=hK.z<.5?k.x:hK.z<1.5?k.y*(1.-min(uShat*1.6,1.)):k.z;c=mix(hC,vec3(1.,.55,.38),red*.6)*(hK.y*on);}`,
      fragmentShader:'varying vec2 q;varying float l,r;varying vec3 c;void main(){float x=length(vec2(max(max(-q.x,q.x-l),0.),q.y))/r,g=max(1.-x,0.);g*=g;float h=g*g*g;gl_FragColor=vec4(c*(g*.15+h*h*.95),0.);}'}),o=new THREE.Mesh(g,m);o.frustumCulled=false;o.renderOrder=2;o.name='fx-halos';root.add(o)}
  /** level 0..2: fewer, cheaper layers on slow devices */
  quality(l){this.level=l;this.steam.geometry.instanceCount=LITE.on?22:[14,22,30][l];this.smoke.geometry.instanceCount=LITE.on?15:[8,15,22][l]}
  /** Julien's shrine: the stove and the tube are gone (open), the smoke takes the colour of the fires to come (dim) and there is more in the air when they burn (fire) */
  shrine(open,dim,fire){this.away=open>0;this.warm.value=dim;this.steamM.uniforms.k.value=1-.65*open;this.tubeM.uniforms.k.value=1-open;this.haloK?.value.setScalar(1-open);if(this.away)this.embM.uniforms.more.value=2.1+1.9*fire}
  update(){const r=this.red.value;this.smoke.visible=this.low.value>.004;this.emb.visible=r>.01;this.hot.visible=this.level!==0&&this.level!==1&&!this.away}
}
