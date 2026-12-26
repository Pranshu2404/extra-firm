// Served. Every chef makes something of their own out of what is left of you: the tofu in it has the outlines of your real pieces.
import * as THREE from 'three';
import {tofuGeometry} from './tofu.js';
import {area,bounds,centroid,split} from './play-poly.js';
const {min,max,abs,sin,cos,PI,floor,hypot}=Math,V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),TAU=PI*2;
let sd=5;const R=()=>{sd=(sd*16807)%2147483647;return sd/2147483647},rr=(a,b)=>a+(b-a)*R(),pick=a=>a[floor(R()*a.length)];
const std=o=>new THREE.MeshStandardMaterial({roughness:.7,...o}),phy=o=>new THREE.MeshPhysicalMaterial({roughness:.3,clearcoat:.8,clearcoatRoughness:.12,...o});
const E3=new THREE.Euler(),Q4=new THREE.Quaternion(),M4=new THREE.Matrix4();

/** a small painted texture */
const paint=(w,h,f,srgb=true)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t};
const speckle=(g,w,h,n,cols,r0,r1,a=1)=>{for(let i=0;i<n;i++){g.globalAlpha=a*rr(.3,1);g.fillStyle=pick(cols);const r=rr(r0,r1);g.beginPath();g.ellipse(R()*w,R()*h,r,r*rr(.5,1),R()*PI,0,TAU);g.fill()}g.globalAlpha=1};

export function buildDish(id,pieces,tofuMat){
  sd=5+pieces.length*97;const g=new THREE.Group(),dead=[],anim=[],own=x=>(dead.push(x),x);let lamp=null; // what glows in it; lights.js lends it one of the room's own lamps
  const add=(geo,mat,x=0,y=0,z=0,to=g)=>{const m=new THREE.Mesh(own(geo),mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;to.add(m);return m};
  // your pieces, biggest first; slivers are left out, and if there are too few the good ones come round again
  let P=pieces.filter(p=>p&&p.length>2&&area(p)>.012).sort((a,b)=>area(b)-area(a));if(!P.length)P=[[[-.5,0,1],[.5,0,1],[.5,.7,1],[-.5,.9,1]]];let pn=0;
  const next=()=>P[pn++%P.length];
  /** a piece turned to fit a box w wide and h high; thin ones are filled out so they still read as food */
  const fit=(p,w,h,slim=.55)=>{let b=bounds(p),q=p;if((b[2]-b[0]>b[3]-b[1])!=(w>h))q=p.map(a=>[-a[1],a[0],a[2]]);b=bounds(q);const s=min(w/(b[2]-b[0]),h/(b[3]-b[1])),sx=max(s,slim*w/(b[2]-b[0])),sy=max(s,slim*h/(b[3]-b[1])),cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2;return q.map(a=>[(a[0]-cx)*sx,(a[1]-cy)*sy,a[2]])};
  const tofu=(poly,d,x,y,z,to=g,mat=tofuMat)=>{const m=add(tofuGeometry(poly,d),mat,x,y,z,to);m.frustumCulled=true;return m};
  const lathe=(pts,n=64)=>{const q=new THREE.LatheGeometry([...pts].reverse().map(p=>new THREE.Vector2(p[0],p[1])),n);q.computeVertexNormals();return q};
  /** many small things of one kind; f(i) places one: [position, euler, scale xyz, colour] */
  const many=(geo,mat,n,f,to=g)=>{const m=new THREE.InstancedMesh(own(geo),mat,n),c=new THREE.Color();for(let i=0;i<n;i++){const[p,e,s,k]=f(i);m.setMatrixAt(i,M4.compose(p,Q4.setFromEuler(E3.set(...e)),typeof s=='number'?V(s,s,s):s));m.setColorAt(i,c.set(k||0xffffff))}m.castShadow=m.receiveShadow=true;m.frustumCulled=false;to.add(m);return m};
  const leaf=(l,w,bend,n=10)=>{const G=new THREE.PlaneGeometry(1,1,6,n),a=G.attributes.position;for(let i=0;i<a.count;i++){const u=a.getX(i)*2,v=a.getY(i)+.5,k=sin(PI*Math.pow(v,.72))*(1+.10*sin(v*42));a.setXYZ(i,u*w/2*k,bend*v*v+.10*w*abs(u)*k,(v-.0)*l)}G.computeVertexNormals();return G};
  const green=own(std({color:0x3f7a24,roughness:.62,side:THREE.DoubleSide}));

  /* rice, shaped by hand: grains over a soft core */
  const riceM=own(new THREE.MeshPhysicalMaterial({color:0xfffaf0,roughness:.45,clearcoat:.35,clearcoatRoughness:.4,emissive:0x8a8270,emissiveIntensity:.42})),grain=()=>new THREE.SphereGeometry(1,7,5);
  const rice=(to,l,w,h,n)=>{const core=add(new THREE.SphereGeometry(1,28,18),riceM,0,h*.5,0,to);core.scale.set(w*.46,h*.5,l*.46);many(grain(),riceM,n,i=>{const v=1-2*(i+.5)/n,a=i*2.39996,k=Math.sqrt(1-v*v),x=k*cos(a),z=k*sin(a),e=.82,sq=q=>Math.sign(q)*Math.pow(abs(q),e);return[V(sq(x)*w*.49,max(.025,h*.5+sq(v)*h*.5),sq(z)*l*.49),[rr(-.7,.7),R()*TAU,rr(-.7,.7)],V(.058*rr(.85,1.15),.026,.026),pick([0xffffff,0xf6f0e2,0xfbf7ee])]},to)};
  const noriT=own(paint(128,128,(c,w,h)=>{c.fillStyle='#141b13';c.fillRect(0,0,w,h);speckle(c,w,h,700,['#26331f','#0b0f0a','#344228','#1a2417'],1,5,.6)})),noriM=own(std({map:noriT,roughness:.42,side:THREE.DoubleSide}));
  /** a belt of seaweed round something w wide and h high */
  const belt=(to,w,h,b,x=0,z=0,y0=.01)=>{const N=[],r=.13,pt=(cx,cy,a)=>N.push([cx+cos(a)*r,cy+sin(a)*r]);for(const[cx,cy,a0]of[[w/2-r,h-r,0],[-w/2+r,h-r,PI/2],[-w/2+r,y0+r,PI],[w/2-r,y0+r,PI*1.5]])for(let i=0;i<=5;i++)pt(cx,cy,a0+i/5*PI/2);N.push(N[0]);const p=[],u=[],ix=[];let L=0;N.forEach((q,i)=>{if(i)L+=hypot(q[0]-N[i-1][0],q[1]-N[i-1][1]);for(const s of[-1,1]){p.push(q[0]+x,q[1],z+s*b/2+.012*sin(i*2.1+s));u.push(L,s*.2)}if(i)ix.push(i*2-2,i*2-1,i*2,i*2,i*2-1,i*2+1)});const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(p,3));G.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));G.setIndex(ix);G.computeVertexNormals();return add(G,noriM,0,0,0,to)};
  const scallion=(to,n,f)=>many(new THREE.TorusGeometry(.052,.017,6,14),own(std({roughness:.5})),n,i=>{const[p,s=1]=f(i);return[p,[PI/2+rr(-.7,.7),rr(-.5,.5),0],V(s,s,s*rr(1.4,2.6)),pick([0x7fb548,0x5f9a35,0xa9cf74,0x4d8529])]},to);
  /** one piece of sushi: rice, a slab of you, a belt */
  const nigiri=(x,z,ry,o={})=>{const q=new THREE.Group();q.position.set(x,o.y??.1,z);q.rotation.y=ry;g.add(q);rice(q,1.42,.86,.46,o.n||260);const sh=fit(next(),1.0,1.66,.8),t=tofu(sh,.27,o.dx||0,.585,0,q);{const f=split(sh,0,-1,.22)[0];q.userData.top=f&&area(f)>.06?centroid(f):null}t.rotation.set(-PI/2,0,0);if(o.tilt){t.rotation.y=o.tilt;t.position.y+=.05}belt(q,1.05,.745,.27,o.bx||0,o.bz||0);return q};
  const box=(w,h,d,r=.03)=>{const s=new THREE.Shape(),a=w/2-r,b=d/2-r;s.absarc(a,b,r,0,PI/2);s.absarc(-a,b,r,PI/2,PI);s.absarc(-a,-b,r,PI,PI*1.5);s.absarc(a,-b,r,PI*1.5,TAU);const G=new THREE.ExtrudeGeometry(s,{depth:h-.03,bevelEnabled:true,bevelThickness:.015,bevelSize:.015,bevelSegments:3,curveSegments:8});G.rotateX(-PI/2);G.translate(0,.015,0);return G};
  const ginger=(x,y,z)=>many(new THREE.CircleGeometry(.20,14,0,PI*1.25),own(new THREE.MeshPhysicalMaterial({color:0xf3a9a0,roughness:.35,side:THREE.DoubleSide,transmission:0,clearcoat:.5})),16,i=>{const a=i*2.4,r=.05+.013*i;return[V(x+cos(a)*r,y+.012*(16-i),z+sin(a)*r),[-PI/2+rr(-.9,.9),rr(-.7,.7),a],rr(.8,1.15),pick([0xf7b3a8,0xf2998e,0xfbcabf])]});
  const wasabi=(x,y,z)=>{const wg=new THREE.IcosahedronGeometry(.20,3),wa=wg.attributes.position;for(let i=0;i<wa.count;i++){const k=1+.10*sin(wa.getX(i)*37+wa.getY(i)*29)*sin(wa.getZ(i)*33);wa.setXYZ(i,wa.getX(i)*k,wa.getY(i)*k*.72,wa.getZ(i)*k)}wg.computeVertexNormals();add(wg,own(std({color:0x8fae3c,roughness:.85})),x,y,z)};
  const steam=[];let hot=1;

  if(id=='taro'){ // rolls on a cedar board. Look at the middle of each one: that is you, in your own outline
    const wT=own(paint(1024,512,(c,w,h)=>{const q=c.createLinearGradient(0,0,0,h);q.addColorStop(0,'#dcb27a');q.addColorStop(.5,'#cf9f62');q.addColorStop(1,'#dfb983');c.fillStyle=q;c.fillRect(0,0,w,h);for(let i=0;i<170;i++){c.globalAlpha=rr(.06,.32);c.strokeStyle=pick(['#9a6630','#85531f','#b98443','#f0d5a4']);c.lineWidth=rr(.6,3.4);const y=R()*h,a=rr(2,10),p=R()*6;c.beginPath();for(let x=0;x<=w;x+=32)c[x?'lineTo':'moveTo'](x,y+a*sin(x*.006+p)+.4*a*sin(x*.019+p*2));c.stroke()}c.globalAlpha=1}));wT.wrapS=wT.wrapT=THREE.RepeatWrapping;const wood=own(std({map:wT,roughness:.58})),grain_=G=>{const u=G.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*.19+.5,u.getY(i)*.36+.5);return G};
    add(grain_(box(5.0,.16,2.5,.07)),wood,0,.20,0);for(const x of[-1.65,1.65])add(grain_(box(.26,.21,2.3,.04)),wood,x,0,0);const top=.36;
    const inside=(p,x,y)=>{let k=false;for(let i=0,j=p.length-1;i<p.length;j=i++)if((p[i][1]>y)!=(p[j][1]>y)&&x<(p[j][0]-p[i][0])*(y-p[i][1])/(p[j][1]-p[i][1])+p[i][0])k=!k;return k};
    const cu=own(std({color:0xb9d68a,roughness:.45})),cr=own(std({color:0x3f7a2a,roughness:.5})),eg=own(std({color:0xf4c33e,roughness:.55}));
    /** one slice, cut side up: seaweed, rice, and in the middle what is left of you */
    const roll=(x,z,o={})=>{const q=new THREE.Group(),r=.56,h=.52;q.position.set(x,top+(o.y||0),z);q.rotation.set(o.rx||0,o.ry||0,o.rz||0);g.add(q);add(new THREE.CylinderGeometry(r-.02,r-.03,h-.06,40),riceM,0,h/2-.02,0,q);
      const G=new THREE.CylinderGeometry(r,r,h,48,3,true),a=G.attributes.position;for(let i=0;i<a.count;i++){const t=Math.atan2(a.getZ(i),a.getX(i)),k=1+.016*sin(t*3+x*5)+.010*sin(t*7+z*3);a.setX(i,a.getX(i)*k);a.setZ(i,a.getZ(i)*k)}G.computeVertexNormals();add(G,noriM,0,h/2,0,q);
      const sh=fit(next(),.54,.50,.74),t=tofu(sh,h+.075,0,h/2,0,q),mc=centroid(sh),line=sh.map(p=>[mc[0]+(p[0]-mc[0])*1.2,mc[1]+(p[1]-mc[1])*1.2,p[2]]),n=tofu(line,h+.045,0,h/2,0,q,noriM);t.rotation.x=n.rotation.x=-PI/2; // a dark line round you, so that the outline reads
      const S=[];for(const[k,m]of[[0,cu],[1,eg]]){const an=(o.a||0)+k*1.15,e=[cos(an)*.41,sin(an)*.41];S.push(e);if(k)add(new THREE.BoxGeometry(.15,h+.01,.13),m,e[0],h/2,e[1],q).rotation.y=-an;else{add(new THREE.CylinderGeometry(.075,.075,h+.01,16),cr,e[0],h/2,e[1],q);add(new THREE.CylinderGeometry(.062,.062,h+.022,16),m,e[0],h/2,e[1],q)}}
      many(grain(),riceM,190,i=>{let u=0,v=0;for(let k=0;k<40;k++){const b=R()*TAU,d=(r-.05)*Math.sqrt(R());u=cos(b)*d;v=sin(b)*d;if(!inside(line,u*.94,-v*.94)&&S.every(e=>hypot(u-e[0],v-e[1])>.10))break}return[V(u,h-.035+R()*.03,v),[rr(-.25,.25),R()*TAU,rr(-.25,.25)],V(.056*rr(.85,1.15),.027,.027),pick([0xffffff,0xf6f0e2,0xfbf7ee])]},q);return q};
    const lf=add(leaf(3.5,.62,.05,18),green,-1.95,top+.012,.42);lf.rotation.y=PI/2-.10;
    roll(-1.72,-.52,{a:.6,ry:.3});roll(-.52,-.58,{a:3.4});roll(.68,-.50,{a:1.9,ry:-.2});roll(-1.14,.60,{a:2.7,ry:.5});roll(.06,.54,{a:4.6});roll(1.30,.66,{a:5.0,rx:1.02,ry:-.42,y:.10});
    ginger(1.98,top+.06,-.62);wasabi(1.92,top+.14,.06);
    // chopsticks on a pebble
    const lac=own(phy({color:0x7d130d,roughness:.18,clearcoat:1})),blk=own(phy({color:0x0e0a09,roughness:.2,clearcoat:1}));add(new THREE.SphereGeometry(.17,20,12),own(phy({color:0x3b4650,roughness:.35})),-1.95,.06,1.86).scale.set(1.5,.62,.9);
    for(const[z,r]of[[1.80,.012],[1.93,-.016]]){const c=new THREE.Group();c.position.set(.02,.135,z);c.rotation.set(0,r,.028);g.add(c);const a=add(new THREE.CylinderGeometry(.048,.030,2.9,10),lac,.55,0,0,c),b=add(new THREE.CylinderGeometry(.030,.017,1.25,10),blk,-1.52,0,0,c);a.rotation.z=b.rotation.z=-PI/2}}

  else if(id=='pip'){ // a dinner plate with a blue rim painted by hand, and one brave attempt
    const T=own(paint(1024,1024,(c,w)=>{c.fillStyle='#efe8da';c.fillRect(0,0,w,w);speckle(c,w,w,500,['#d9cfbb','#cfc3ab'],1,3,.35);c.translate(w/2,w/2);c.strokeStyle='#33549a';c.lineCap='round';for(const[r,l]of[[474,15],[438,6]]){c.lineWidth=l;c.beginPath();for(let i=0;i<=120;i++){const a=i/120*TAU*1.01,q=r+4*sin(a*5)+3*sin(a*11+1);c[i?'lineTo':'moveTo'](cos(a)*q,sin(a)*q)}c.stroke()}
      for(let i=0;i<16;i++){c.save();c.rotate(i/16*TAU+.04*sin(i*3));c.translate(0,-402);c.fillStyle=i%2?'#33549a':'#d8932a';c.beginPath();c.arc(0,0,i%2?9:12,0,TAU);c.fill();c.restore()}
      // a smile in sauce, drawn with a finger
      c.strokeStyle='#4a2410';c.lineWidth=13;c.beginPath();c.arc(190,150,92,.35,PI-.25);c.stroke();c.fillStyle='#4a2410';for(const x of[150,226]){c.beginPath();c.arc(x,96,11,0,TAU);c.fill()}})),m=own(phy({map:T,roughness:.24}));
    const G=lathe([[0,.10],[1.55,.10],[1.75,.13],[2.15,.27],[2.2,.30],[2.19,.33],[2.12,.33],[1.72,.19],[1.5,.165],[0,.165]].reverse());const uv=G.attributes.uv,ps=G.attributes.position;for(let i=0;i<ps.count;i++)uv.setXY(i,.5+ps.getX(i)/4.5,.5-ps.getZ(i)/4.5);add(G,m);
    const q=nigiri(-.25,-.1,.42,{y:.17,tilt:.30,dx:.17,bx:.05,bz:-.12,n:300});q.scale.setScalar(1.28);q.rotation.z=.06;
    many(grain(),riceM,16,i=>{const a=rr(-.4,2.2),r=rr(.9,1.6);return[V(cos(a)*r-.3,.195,sin(a)*r-.1),[0,R()*TAU,0],V(.084,.036,.036)]});
    // the flag
    const st=add(new THREE.CylinderGeometry(.016,.012,1.35,6),own(std({color:0xc79a5a})),-.36,1.55,-.18);st.rotation.z=.16;const fT=own(paint(256,160,(c,w,h)=>{c.fillStyle='#f6efe2';c.fillRect(0,0,w,h);c.fillStyle='#c5291f';c.beginPath();c.arc(w*.5,h*.5,h*.30,0,TAU);c.fill();c.strokeStyle='#fff';c.lineWidth=9;c.beginPath();c.moveTo(w*.42,h*.50);c.lineTo(w*.48,h*.62);c.lineTo(w*.60,h*.38);c.stroke()}));
    const fg=new THREE.PlaneGeometry(.74,.46,10,1);fg.translate(.37,0,0);const fl=add(fg,own(std({map:fT,side:THREE.DoubleSide,roughness:.9})),-.455,2.0,-.18);fl.rotation.z=.16;const f0=fg.attributes.position.array.slice();anim.push(t=>{const a=fg.attributes.position;for(let i=0;i<a.count;i++){const x=f0[i*3];a.setZ(i,.09*sin(x*7-t*5.2)*x)}a.needsUpdate=true;fg.computeVertexNormals()});
    const tm=own(phy({color:0xd22a18,roughness:.16}));for(const[x,z,s]of[[1.28,-.62,.25],[1.50,-.20,.21]]){add(new THREE.SphereGeometry(s,28,20),tm,x,.17+s*.92,z).scale.y=.94;const c=many(leaf(.17,.05,.03,3),green,5,i=>[V(x,.17+s*1.84,z),[.25,i/5*TAU,0],1])}
    for(let i=0;i<6;i++){const l=add(leaf(rr(.42,.62),.20,.14),green,-1.42+rr(-.1,.1),.2,-.75+rr(-.1,.1));l.rotation.y=i*1.05}steam.push([-.2,1.0,-.1,.5])}

  else if(id=='daichi'){ // five in a perfect row on black lacquer
    const lac=own(phy({color:0x0b0908,roughness:.14,clearcoat:1})),red=own(phy({color:0x7d130d,roughness:.2}));add(box(5.2,.13,2.35,.1),lac,0,.26,0);add(box(5.05,.02,2.2,.08),red,0,.245,0);for(const x of[-1.8,1.8])add(box(.20,.25,1.9,.03),lac,x,0,0);
    const n=4;for(let i=0;i<n;i++){const q=nigiri(-1.72+i*1.04,-.02,.36,{y:.395,n:240});q.scale.setScalar(.94);const c=q.userData.top;if(!c)continue;if(i%2){scallion(q,8,()=>[V(c[0]+rr(-.11,.11),.735+R()*.05,-c[1]+rr(-.11,.11)),.75])}else{const s=add(new THREE.SphereGeometry(.10,16,10),own(std({color:0xdcb24a,roughness:.6})),c[0],.74,-c[1],q);s.scale.y=.6}}
    // ginger petals, wasabi, a leaf cut like grass
    ginger(2.12,.44,.52);
    wasabi(2.12,.52,-.42);
    const s=new THREE.Shape();s.moveTo(0,0);for(let i=0;i<9;i++){s.lineTo(i*.17+.03,.30+.22*((i*5)%4)/3+.1);s.lineTo(i*.17+.17,.10)}s.lineTo(1.53,0);const lf=add(new THREE.ShapeGeometry(s),own(std({color:0x2f7a34,roughness:.5,side:THREE.DoubleSide})),1.72,.395,-.78);lf.rotation.y=-.95+PI/2*0;
    const sd_=lathe([[0,.02],[.36,.02],[.50,.14],[.54,.24],[.51,.25],[.46,.15],[.33,.065],[0,.06]].reverse(),40);add(sd_,own(phy({color:0x24457e,roughness:.2})),1.9,0,1.62);const so=add(new THREE.CircleGeometry(.47,40),own(phy({color:0x1a0803,roughness:.05})),1.9,.165,1.62);so.rotation.x=-PI/2}

  else if(id=='ume'){ // a deep blue-green bowl, cold tofu, ginger, spring onion, flakes that will not lie still
    const cel=own(phy({color:0x6f9f93,roughness:.18,clearcoat:1})),wood=own(std({color:0x6a4528,roughness:.55}));const tr=add(new THREE.CylinderGeometry(2.25,2.2,.14,64),wood,0,.07,0);add(new THREE.TorusGeometry(2.22,.055,10,72),own(phy({color:0x7c1f1a,roughness:.3})),0,.15,0).rotation.x=PI/2;
    add(lathe([[0,.14],[.76,.14],[.78,.27],[1.2,.52],[1.58,.98],[1.68,1.26],[1.63,1.28],[1.5,1.0],[1.12,.60],[.6,.40],[0,.36]].reverse(),72),cel);const soy=add(new THREE.CircleGeometry(1.36,56),own(phy({color:0x3a1606,roughness:.05,transparent:true,opacity:.86})),0,.80,0);soy.rotation.x=-PI/2;
    const S=[[-.40,.92,.18,.35],[.42,.94,.12,-.3],[.02,.95,-.55,.9],[.05,1.38,-.05,.15]];S.forEach(([x,y,z,r],i)=>{const t=tofu(fit(next(),.80,.72,.72),.74,x,y,z);t.rotation.y=r});
    const top=1.78,gg=new THREE.IcosahedronGeometry(.24,3),ga=gg.attributes.position;for(let i=0;i<ga.count;i++){const k=1+.22*(R()-.5);ga.setXYZ(i,ga.getX(i)*k,ga.getY(i)*k*.8,ga.getZ(i)*k)}gg.computeVertexNormals();add(gg,own(std({color:0xe8cf7a,roughness:.75})),.03,top+.10,-.03);
    scallion(g,34,()=>{const a=R()*TAU,r=.12+.42*Math.sqrt(R());return[V(cos(a)*r,top-.02+(r<.33?.05:-.02)+R()*.03,sin(a)*r-.05)]});scallion(g,12,()=>{const a=R()*TAU;return[V(cos(a)*rr(.75,1.15),.83,sin(a)*rr(.75,1.15))]});
    // bonito flakes move in the warmth of the room
    const fm=own(new THREE.MeshStandardMaterial({color:0xd79a7c,roughness:.5,side:THREE.DoubleSide,transparent:true,opacity:.86}));for(let i=0;i<15;i++){const G=new THREE.PlaneGeometry(.30,.20,6,2),a=G.attributes.position;for(let j=0;j<a.count;j++)a.setZ(j,.07*sin(a.getX(j)*16+i)+.03*R());G.computeVertexNormals();const an=R()*TAU,r=R()*.36,m=add(G,fm,cos(an)*r,top+.16+R()*.16,sin(an)*r-.04),e=[-PI/2+rr(-.9,.9),rr(-.6,.6),R()*TAU],s=R()*9;m.rotation.set(...e);anim.push(t=>{m.rotation.x=e[0]+.20*sin(t*2.7+s);m.rotation.y=e[1]+.24*sin(t*3.9+s*2)})}
    const sh=add(leaf(.9,.72,.22,14),green,-1.02,.92,-.52);sh.rotation.set(-.35,-2.3,0);
    many(leaf(.17,.15,.04,5),own(std({color:0xf3b6c8,roughness:.6,side:THREE.DoubleSide})),7,i=>{const a=.5+i*.62;return[V(cos(a)*1.92,.16,sin(a)*1.92),[0,R()*TAU,0],1]});hot=0}

  else if(id=='bruno'){ // over glowing charcoal
    const iron=own(std({color:0x191614,roughness:.62,metalness:.6})),bx=(w,h,d,x,y,z)=>add(new THREE.BoxGeometry(w,h,d),iron,x,y,z);bx(4.5,.08,2.1,0,.10,0);bx(4.5,.62,.10,0,.42,1.02);bx(4.5,.62,.10,0,.42,-1.02);bx(.10,.62,2.1,2.22,.42,0);bx(.10,.62,2.1,-2.22,.42,0);for(const x of[-2,2])for(const z of[-.9,.9])bx(.2,.1,.2,x,.05,z);
    const ck={uT:{value:0}},cm=own(new THREE.MeshStandardMaterial({color:0x1a1513,roughness:.95}));cm.onBeforeCompile=s=>{s.uniforms.uT=ck.uT;s.vertexShader='varying vec3 vW;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;');s.fragmentShader='varying vec3 vW;uniform float uT;float hh(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}float nn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),b=mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y);return mix(a,b,f.z);}\n'+s.fragmentShader.replace('#include <emissivemap_fragment>','{float n=nn(vW*7.)*.6+nn(vW*19.)*.4,k=smoothstep(.62,.22,n+.35*(vW.y-.30))*(.75+.35*sin(uT*1.7+vW.x*3.+vW.z*5.));totalEmissiveRadiance+=vec3(1.,.16,.02)*k*2.6+vec3(1.,.5,.12)*k*k*2.2;}')};
    many(new THREE.IcosahedronGeometry(.24,1),cm,70,()=>[V(rr(-2.02,2.02),rr(.16,.38),rr(-.84,.84)),[R()*6,R()*6,R()*6],V(rr(.7,1.3),rr(.5,.9),rr(.7,1.2))]);anim.push(t=>{ck.uT.value=t});
    lamp={at:[0,.7,0],c:0xff6a22,d:6,k:t=>9+2*sin(t*9)*sin(t*5.3)};
    // charred and glazed: the same tofu, with bars burnt in and miso running over it
    const cT=own(paint(256,256,(c,w,h)=>{const q=c.createLinearGradient(0,0,0,h);q.addColorStop(0,'#c98a3c');q.addColorStop(1,'#d8a45a');c.fillStyle=q;c.fillRect(0,0,w,h);speckle(c,w,h,240,['#9a5a1e','#e3b36c','#7c4414'],3,16,.35);c.strokeStyle='#22120a';c.lineWidth=17;c.globalAlpha=.86;for(const x of[-40,34,108,182,256]){c.beginPath();c.moveTo(x,h+10);c.lineTo(x+70,-10);c.stroke()}c.globalAlpha=1;speckle(c,w,h,90,['#1a0d06'],2,9,.5)}));cT.wrapS=cT.wrapT=THREE.RepeatWrapping;const cM=own(phy({map:cT,roughness:.34,clearcoat:.9,clearcoatRoughness:.2})),sk=own(std({color:0xb98a50,roughness:.8}));
    const row=[-1.38,-.02,1.34];for(let k=0;k<3;k++){const q=new THREE.Group();q.position.set(row[k],1.0,0);q.rotation.y=[.08,-.03,.05][k];g.add(q);const s=add(new THREE.CylinderGeometry(.028,.024,4.1,8),sk,0,0,.42,q);s.rotation.x=PI/2;for(let j=0;j<3;j++){const t=tofu(fit(next(),.74,.70,.72),.50,0,0,-.82+j*.78,q,cM);t.rotation.set(0,0,rr(-.10,.10));if(j<2){const on=add(new THREE.CylinderGeometry(.15,.15,.18,16),own(std({color:pick([0x9cc25a,0xc6d88a]),roughness:.5})),0,0,-.43+j*.78,q);on.rotation.x=PI/2}}
      many(new THREE.SphereGeometry(.024,6,5),own(std({color:0xf0dfb6,roughness:.5})),14,()=>[V(rr(-.16,.16),.27,rr(-1.0,.95)),[0,R()*6,R()],V(1.5,.7,.9)],q)}
    const lT=own(paint(256,256,(c,w)=>{c.fillStyle='#f3c927';c.fillRect(0,0,w,w);c.translate(w/2,w/2);c.fillStyle='#fdf3c0';c.beginPath();c.arc(0,0,118,0,TAU);c.fill();for(let i=0;i<9;i++){c.save();c.rotate(i/9*TAU);c.fillStyle='#f2d13c';c.beginPath();c.moveTo(0,-10);c.lineTo(30,-92);c.quadraticCurveTo(0,-118,-30,-92);c.closePath();c.fill();c.fillStyle='rgba(255,250,210,.55)';for(let k=0;k<5;k++){c.beginPath();c.ellipse(rr(-13,13),rr(-88,-40),2.2,9,rr(-.3,.3),0,TAU);c.fill()}c.restore()}})),lq=new THREE.Group();lq.position.set(2.0,.36,1.72);lq.rotation.set(.82,.2,-.12);g.add(lq);add(new THREE.SphereGeometry(.44,32,12,0,TAU,PI/2,PI/2),own(phy({color:0xf0c422,roughness:.42,clearcoat:.4})),0,0,0,lq);const lc=add(new THREE.CircleGeometry(.44,40),own(phy({map:lT,roughness:.22,emissive:0x2a2200})),0,.002,0,lq);lc.rotation.x=-PI/2;steam.push([-1.2,1.4,-.2,1],[.1,1.4,0,1],[1.3,1.4,-.1,1])}

  else if(id=='kiln'){ // an iron pot that has not stopped boiling
    const iron=own(std({color:0x15120f,roughness:.5,metalness:.75}));add(lathe([[0,.18],[1.2,.18],[1.62,.42],[1.86,.95],[1.84,1.42],[1.95,1.50],[1.95,1.58],[1.78,1.60],[1.70,1.46],[1.70,.98],[1.46,.56],[1.1,.38],[0,.36]].reverse(),72),iron);
    for(const s of[-1,1]){const h=add(new THREE.TorusGeometry(.34,.075,12,28,PI),iron,s*1.86,1.18,0);h.rotation.set(PI/2,0,-s*PI/2)}for(let i=0;i<3;i++){const a=i/3*TAU+.5;add(new THREE.CylinderGeometry(.10,.07,.26,10),iron,cos(a)*1.15,.12,sin(a)*1.15)}
    // the stew: red oil over a glow from below
    const u={uT:{value:0},uB:{value:Array.from({length:7},()=>new THREE.Vector4())}},stew=own(new THREE.MeshPhysicalMaterial({color:0x8e1606,roughness:.12,clearcoat:1,clearcoatRoughness:.06}));stew.onBeforeCompile=s=>{Object.assign(s.uniforms,u);const N='float hh(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}uniform float uT;uniform vec4 uB[7];float hgt(vec2 p){float h=.05*nn(p*3.+uT*.7)+.035*nn(p*7.-uT*1.1);for(int i=0;i<7;i++){float r=length(p-uB[i].xy);h+=uB[i].z*sqrt(max(0.,1.-r*r/max(uB[i].w*uB[i].w,1e-4)))*.9;}return h;}';
        s.vertexShader=N+'varying vec2 vQ;varying float vH;\n'+s.vertexShader.replace('#include <beginnormal_vertex>','vQ=position.xy;float e=.03,h0=hgt(vQ);vH=h0;vec3 objectNormal=normalize(vec3(-(hgt(vQ+vec2(e,0.))-h0)/e,-(hgt(vQ+vec2(0.,e))-h0)/e,1.));').replace('#include <begin_vertex>','vec3 transformed=position+vec3(0.,0.,h0);');
        s.fragmentShader=N+'varying vec2 vQ;varying float vH;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>','{float n=nn(vQ*2.6+vec2(uT*.25,-uT*.18))*.6+nn(vQ*6.-uT*.4)*.4,k=smoothstep(.46,.68,n);totalEmissiveRadiance+=vec3(1.,.13,.012)*(.30+1.5*k)+vec3(1.,.55,.10)*k*k*1.1;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.05,.01),k);}')};
    const sf=add(new THREE.CircleGeometry(1.70,96),stew,0,1.20,0);sf.geometry.dispose();sf.geometry=own(new THREE.RingGeometry(.001,1.70,72,26));sf.rotation.x=-PI/2;sf.castShadow=false;const B=u.uB.value.map(()=>({t:R()*2,T:1}));anim.push(t=>{u.uT.value=t;B.forEach((b,i)=>{let k=(t-b.t)/b.T;if(k>1||k<0){b.t=t+R()*.3;b.T=rr(.5,1.1);const a=R()*TAU,r=1.25*Math.sqrt(R());b.x=cos(a)*r;b.y=sin(a)*r;b.r=rr(.12,.26);k=0}const s=k<.8?Math.sqrt(k/.8):max(0,1-(k-.8)*30);u.uB.value[i].set(b.x,b.y,b.r*s,b.r*(.6+.4*s)+.001)})});
    [[-.78,.35,.4],[.10,.72,-.3],[.84,.18,.8],[-.28,-.42,1.2],[.62,-.72,.1],[-1.0,-.62,.7]].forEach(([x,z,r],i)=>{const t=tofu(fit(next(),.76,.70,.72),.66,x,1.38,z);t.rotation.set(rr(-.22,.22),r,rr(-.25,.25));const b=1.36+R()*.05,s=R()*6;anim.push(q=>{t.position.y=b+.035*sin(q*1.9+s)+.02*sin(q*3.3+s*2);t.rotation.z=.12*sin(q*1.1+s)})});
    // chillies and green on top
    const ch=own(phy({color:0xd3170c,roughness:.18}));for(const[x,z,r]of[[.25,.18,.4],[-.62,.92,2.2]]){const c=new THREE.CatmullRomCurve3([V(0,0,0),V(.25,.10,.05),V(.52,.08,.16),V(.78,-.06,.20)]),G=new THREE.TubeGeometry(c,20,.085,10),a=G.attributes.position;const m=add(G,ch,x,1.62,z);m.rotation.y=r;const s=add(new THREE.CylinderGeometry(.02,.035,.2,7),green,-.08,.01,0,m);s.rotation.z=1.3}
    scallion(g,30,()=>{const a=R()*TAU,r=1.45*Math.sqrt(R());return[V(cos(a)*r,1.30,sin(a)*r)]});lamp={at:[0,1.9,.2],c:0xff5a18,d:7,k:t=>13+3*sin(t*11)*sin(t*6.1)};steam.push([-.6,1.7,0,1.3],[.5,1.7,.3,1.3],[.1,1.7,-.5,1.3],[-.2,1.7,.6,1.1])}

  else{ // cut so fine it opens like a chrysanthemum, on black stone
    const slate=own(std({color:0x15171a,roughness:.46,metalness:.1}));const sg=new THREE.CylinderGeometry(2.45,2.38,.16,90),sa=sg.attributes.position;for(let i=0;i<sa.count;i++){const a=Math.atan2(sa.getZ(i),sa.getX(i)),r=hypot(sa.getX(i),sa.getZ(i));if(r>2){const k=1+.012*sin(a*23)+.010*sin(a*41+1);sa.setX(i,sa.getX(i)*k);sa.setZ(i,sa.getZ(i)*k)}}sg.computeVertexNormals();add(sg,slate,0,.08,0);
    // matchsticks: every stick is cut from one of your pieces
    const ring=(n,r0,l,w,tl,y,ph)=>{for(let i=0;i<n;i++){const a=(i+ph)/n*TAU,q=new THREE.Group();q.position.set(cos(a)*r0,y,sin(a)*r0);q.rotation.y=-a;g.add(q);const p=fit(next(),w,w,.86),t=tofu(p,l,l*.46*cos(tl),l*.46*sin(tl),0,q);t.rotation.set(0,PI/2,0);t.rotateX(-tl);t.receiveShadow=true}};
    ring(22,.34,1.45,.17,.10,.27,0);ring(17,.22,1.12,.155,.42,.33,.5);ring(12,.12,.78,.14,.86,.38,.2);
    const gold=own(phy({color:0xe0a93a,roughness:.25,metalness:.9})),pe=own(new THREE.MeshPhysicalMaterial({color:0xf09a1a,roughness:.08,clearcoat:1,emissive:0x5a2600,emissiveIntensity:.5}));many(new THREE.SphereGeometry(.075,16,12),pe,13,i=>{const a=i*2.4,r=.045*Math.sqrt(i)*1.35;return[V(cos(a)*r,.98-.022*i*.5,sin(a)*r),[0,0,0],1]});
    many(new THREE.PlaneGeometry(.12,.09),own(std({color:0xf2c04c,metalness:1,roughness:.3,side:THREE.DoubleSide})),9,()=>[V(rr(-.35,.35),rr(.74,.96),rr(-.35,.35)),[R()*6,R()*6,R()*6],rr(.5,1.1)]);
    // green oil in a perfect circle, every drop a little smaller
    const oil=own(phy({color:0x0f8a4c,roughness:.05,clearcoat:1,emissive:0x02301a}));many(new THREE.SphereGeometry(1,18,10,0,TAU,0,PI/2),oil,26,i=>{const a=.7+i/26*TAU*.86,s=.125*(1-i/32);return[V(cos(a)*2.05,.16,sin(a)*2.05),[0,0,0],V(s,s*.5,s)]});
    const sh=own(std({color:0x3f8a3c,roughness:.5,side:THREE.DoubleSide}));many(leaf(.26,.12,.08,5),sh,9,i=>{const a=.9+i/9*TAU;return[V(cos(a)*1.78,.17,sin(a)*1.78),[0,-a+rr(-.5,.5),0],1]});hot=0}
  for(const o of g.children)if(o.isMesh&&!o.isInstancedMesh)o.frustumCulled=true;
  let last=0;
  return{group:g,hot,lamp,
    /** t: seconds on the table; puff(x,y,z,strength): asked for whenever a wisp of steam should rise */
    update(t,puff){for(const f of anim)f(t);if(puff&&t-last>.055){last=t;for(const s of steam)if(R()<.42*s[3])puff(s[0]+rr(-.3,.3),s[1],s[2]+rr(-.25,.25),s[3]);if(!hot&&R()<.10)puff(rr(-1,1),.35,rr(-1,1),-.5)}},
    drop(){g.parent?.remove(g);for(const x of dead)x.dispose?.()}}}
