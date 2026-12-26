// A face for the block, for whoever has to look it in the eye. Drawn by a shader on a small card just off the surface.
import * as THREE from 'three';
import {TD,centroid,area,bounds} from './play-poly.js';
const {min,max,abs,sin,sqrt,exp}=Math;
export class Face{
  constructor(mesh){this.mesh=mesh;const u=this.u={uL:{value:new THREE.Vector2()},uB:{value:0},uM:{value:new THREE.Vector4()},uK:{value:1},uS:{value:0}};
    // uL look, uB blink, uM: angry, scared, hurt, tired; uS smile
    const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6,uniforms:u,vertexShader:'varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,
      fragmentShader:`varying vec2 q;uniform vec2 uL;uniform float uB,uK,uS;uniform vec4 uM;
        float el(vec2 p,vec2 r){float k=length(p/r);return (k-1.)*min(r.x,r.y);}
        float seg(vec2 p,vec2 a,vec2 b,float r){vec2 d=b-a;float h=clamp(dot(p-a,d)/dot(d,d),0.,1.);return length(p-a-d*h)-r;}
        void main(){float aa=fwidth(q.x)*1.1;vec3 ink=vec3(.022,.012,.008);float a=0.;vec3 c=ink;float sg=q.x<0.?-1.:1.;vec2 p=vec2(abs(q.x),q.y);
          // eyes: glossy, taller than wide, wide open when something is coming, squeezed shut when it hurts
          float open=1.-uB,wide=1.+.28*uM.y;vec2 e=p-vec2(.235,.07),r=vec2(.082*wide,.118*wide*max(open,.10));r.y*=1.-.32*uM.w;
          float d=el(e-vec2(uL.x*sg*.035,uL.y*.03),r);float eye=smoothstep(aa,-aa,d);
          // the lid comes down at a slant when it means business
          float lid=e.y-(.060+.02*uM.y-uM.x*(.055-e.x*.62)-uM.w*.045);eye*=smoothstep(aa,-aa,lid*step(.05,uM.x+uM.w));
          vec2 hv=vec2(q.x-sg*.235-uL.x*.035,q.y-.07-uL.y*.03);float hi=smoothstep(aa,-aa,length(hv-vec2(-.030,.045)*wide)-.026)+.6*smoothstep(aa,-aa,length(hv-vec2(.026,-.036))-.013);
          // hurt: > <
          float x1=min(seg(p,vec2(.315,.145),vec2(.185,.07),.021),seg(p,vec2(.315,-.005),vec2(.185,.07),.021));eye=mix(eye,smoothstep(aa,-aa,x1),step(.5,uM.z));hi*=1.-step(.5,uM.z);
          a=eye;c=mix(c,vec3(1.),clamp(hi,0.,1.)*eye*step(.35,open));
          // brows
          float by=.245+.05*uM.y-.055*uM.x-.03*uM.w,br=seg(p,vec2(.135,by-.065*uM.x+.060*uM.y),vec2(.335,by+.045*uM.x-.030*uM.y),.021);a=max(a,smoothstep(aa,-aa,br)*step(uM.z,.5));
          // mouth: a firm line, a round O, a wobble, a grin
          vec2 m=q-vec2(uL.x*.02,-.165);float line=abs(m.y-(.42*uS-.16*uM.x*(1.-uS)-.22*uM.w)*m.x*m.x*4.+.012*uM.z*sin(q.x*55.))-.018;line=max(line,abs(m.x)-(.085+.055*uS));float o=el(m+vec2(0.,.01),vec2(.052,.070)*(.3+.9*uM.y));float mo=mix(smoothstep(aa,-aa,line),smoothstep(aa,-aa,o),smoothstep(.35,.6,uM.y)*(1.-uM.z));a=max(a,mo);
          // out of breath: two flushed cheeks
          float ch=exp(-dot((p-vec2(.36,-.09))/vec2(.085,.055),(p-vec2(.36,-.09))/vec2(.085,.055)))*uM.w*.55;c=mix(c,vec3(.62,.10,.07),ch*(1.-a));a=max(a,ch);
          if(a<.01)discard;gl_FragColor=vec4(c*mix(1.,1.7,0.),a*uK);}`});
    const g=new THREE.PlaneGeometry(1.0,.72);this.card=new THREE.Mesh(g,m);this.card.renderOrder=2;this.card.frustumCulled=false;this.card.visible=false;mesh.add(this.card);this.side=-1;this.nb=1;this.poly=null;this.m=[0,0,0,0];this.s=0;this.hurtT=-9;this.k=1}
  show(v,side=-1){this.card.visible=v;this.side=side;this.poly=null}
  hurt(t){this.hurtT=t}
  /** o: look [x,y], angry, scared, tired 0..1, smile 0..1 */
  update(dt,t,poly,o){if(!this.card.visible)return;if(poly!==this.poly){this.poly=poly;const c=centroid(poly),b=bounds(poly),per=poly.reduce((s,a,i)=>{const q=poly[(i+1)%poly.length];return s+Math.hypot(q[0]-a[0],q[1]-a[1])},0),rin=2*area(poly)/per;this.to=[c[0],c[1]+min(.12,rin*.2),min(.98,rin*2.05)]}
    const e=1-exp(-14*dt),C=this.card,s=this.side;this.at??=[...this.to];for(let i=0;i<3;i++)this.at[i]+=(this.to[i]-this.at[i])*(1-exp(-20*dt));C.position.set(this.at[0],this.at[1],s*(TD/2+.012));C.rotation.y=s<0?Math.PI:0;C.scale.setScalar(max(.16,this.at[2]));
    const h=t-this.hurtT<.42?1:0,T=[o.angry||0,o.scared||0,h,o.tired||0],U=this.u;for(let i=0;i<4;i++)this.m[i]+=(T[i]-this.m[i])*(i==2?1:e);U.uM.value.set(...this.m);this.s+=((o.smile||0)-this.s)*e;U.uS.value=this.s;U.uL.value.x+=((o.look?.[0]||0)*(s<0?-1:1)-U.uL.value.x)*e;U.uL.value.y+=((o.look?.[1]||0)-U.uL.value.y)*e;
    this.nb-=dt;if(this.nb<0)this.nb=1.4+Math.random()*2.8;U.uB.value=this.nb<.12?sin(this.nb/.12*Math.PI):0}
}
