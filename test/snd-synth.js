// Every sound in the game, computed sample by sample from nothing: no recordings. Plain arithmetic, no Web Audio in here,
// so it can run in slices while the page loads. bake(name, rate) returns one or two channels of Float32Array.
const PI=Math.PI,TAU=2*PI,{sin,cos,tan,exp,min,max,abs,tanh,floor,pow,sqrt}=Math;
const rand=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const buf=(t,sr)=>new Float32Array(Math.ceil(t*sr));
const clamp=(v,a,b)=>min(b,max(a,v)),ss=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};

/* ---------- tools ---------- */
const white=(t,sr,seed)=>{const o=buf(t,sr),r=rand(seed);for(let i=0;i<o.length;i++)o[i]=r()*2-1;return o};
/** state-variable filter in place; the cutoff may move: f is Hz or t => Hz. kind 'lo' | 'bp' | 'hi' */
function filt(x,sr,kind,f,q=.7){const m=typeof f=='function',k=1/q;let a=0,b=0,g=0,c1=0,c2=0,c3=0;const w=kind=='lo'?0:kind=='bp'?1:2;
  for(let i=0;i<x.length;i++){if(m?!(i&15):!i){g=tan(PI*clamp((m?f(i/sr):f)/sr,.0002,.47));c1=1/(1+g*(g+k));c2=g*c1;c3=g*c2}
    const v=x[i],d=v-b,p=c1*a+c2*d,l=b+c2*a+c3*d;a=2*p-a;b=2*l-b;x[i]=w==0?l:w==1?p*k:v-k*p-l}return x}
const shape=(x,sr,f)=>{for(let i=0;i<x.length;i++)x[i]*=f(i/sr);return x};
/** mix b into a from time t on */
const add=(a,b,g=1,t=0,sr=1)=>{const o=floor(t*sr),n=min(a.length-o,b.length);for(let i=0;i<n;i++)a[o+i]+=b[i]*g;return a};
const drive=(x,k)=>{const n=1/tanh(k);for(let i=0;i<x.length;i++)x[i]=tanh(x[i]*k)*n;return x};
/** quick rise, exponential fall: d = time to fall by 60 dB */
const hit=(d,a=.0015)=>t=>(t<a?t/a:1)*exp(-6.908*max(0,t-a)/d);
/** peak to p, and no click at either end (tail 0 = a loop, leave its ends alone) */
function done(chs,p=.9,sr=44100,tail=.012){chs=Array.isArray(chs)?chs:[chs];let m=1e-9;for(const x of chs)for(let i=0;i<x.length;i++)m=max(m,abs(x[i]));const n=chs[0].length,k=floor(tail*sr);
  for(const x of chs){for(let i=0;i<n;i++)x[i]*=p/m;if(!k)continue;for(let i=0;i<24&&i<n;i++)x[i]*=i/24;for(let i=0;i<k&&i<n;i++)x[n-1-i]*=i/k}return chs}
/** modes ring and die: [Hz, amount, seconds to -60 dB]; bend raises the pitch at the start by a fraction that falls away in bt */
function ring(o,sr,modes,{t=0,bend=0,bt=.04,seed=3,g=1}={}){const r=rand(seed),i0=floor(t*sr);
  for(const[f,a,d]of modes){if(f>sr*.46)continue;const n=min(o.length-i0,floor(d*1.15*sr)),k=exp(-6.908/(d*sr));let e=a*g,p=r()*.6;
    if(!bend){const w=TAU*f/sr,c=2*k*cos(w);let y2=e*sin(p),y1=e*k*sin(p+w);const s0=y2;for(let i=0;i<n;i++){o[i0+i]+=y2*(i<30?i/30:1);const y=c*y1-k*k*y2;y2=y1;y1=y}continue}
    const kb=exp(-1/(bt*sr));let b=bend;for(let i=0;i<n;i++){o[i0+i]+=e*sin(p)*(i<30?i/30:1);p+=TAU*f*(1+b)/sr;b*=kb;e*=k}}return o}
/** add a steady sine whose loudness g(t) moves slowly (worked out every 64 samples) */
function tone(o,sr,f,a,ph=0,g){const w=TAU*f/sr,c=2*cos(w);let y2=sin(ph),y1=sin(ph+w),v=a*(g?g(0):1);for(let i=0;i<o.length;i+=64){const e=min(o.length,i+64),v1=a*(g?g(e/sr):1),dv=(v1-v)/64;for(let j=i;j<e;j++){o[j]+=y2*v;v+=dv;const y=c*y1-y2;y2=y1;y1=y}v=v1}return o}
/** a plucked string: noise burst round a delay line, with a damping filter, an exact pitch and, if wanted, a buzzing bridge */
function pluck(sr,f,dur,{t60=1.4,soft=.28,pick=.13,tone=6500,buzz=0,seed=5,slide=0,st=.05}={}){const n=floor(dur*sr),o=new Float32Array(n),P=sr/f,L=floor(P)+8,e=white((P*1.02)/sr,sr,seed);filt(e,sr,'lo',tone,.6);
  const d=new Float32Array(L*2+64),M=d.length,c=floor(pick*P);let m=0;for(let i=0;i<e.length;i++)m+=e[i];m/=e.length;const x=i=>i<0||i>=e.length?0:e[i]-m;
  const g=pow(10,-3/(f*t60));let z=0,y=0,last=0;for(let i=0;i<n;i++){const per=P*(1-slide*exp(-i/(st*sr)))-soft-buzz*max(0,last)*P*.02,r=i-per,j=floor(r),u=r-j;
    const a=d[((j%M)+M)%M],b=d[(((j+1)%M)+M)%M],v=a+(b-a)*u,w=v*(1-soft)+z*soft;z=v;y=g*w+(x(i)-.85*x(i-c))*.5;d[i%M]=y;last=y;o[i]=y}return o}
/** body of an instrument: the sound itself plus a few resonances */
function body(x,sr,res,dry=1){const o=new Float32Array(x.length);for(const[f,q,g]of res)add(o,filt(x.slice(),sr,'bp',f,q),g);return add(o,x,dry)}
/** loop without a seam: make x seconds more than needed and fade the end into the start */
const seam=(x,n,k)=>{const o=x.slice(0,n);for(let i=0;i<k;i++){const u=i/k;o[i]=x[i]*sin(u*PI/2)+x[n+i]*cos(u*PI/2)}return o};
/** short stereo room for sounds that carry their own space */
function room(x,sr,{len=.8,wet=.3,dark=3500,seed=9,pre=.008}={}){const n=x.length,out=[];for(let h=0;h<2;h++){const r=rand(seed+h*77),o=x.slice(),T=[.0297,.0371,.0411,.0437,.0053,.0017].map(t=>floor((t+r()*.004)*sr));
    const cb=T.slice(0,4).map(t=>({b:new Float32Array(t),i:0,z:0,g:pow(10,-3*(t/sr)/len)})),ap=T.slice(4).map(t=>({b:new Float32Array(t),i:0})),pd=floor(pre*sr),k=1-exp(-TAU*dark/sr);
    for(let i=0;i<n;i++){const v=i>=pd?x[i-pd]:0;let s=0;for(const c of cb){const y=c.b[c.i];c.z+=(y-c.z)*k;c.b[c.i]=v+c.z*c.g;if(++c.i==c.b.length)c.i=0;s+=y}s*=.25;for(const a of ap){const y=a.b[a.i],w=s+y*.6;a.b[a.i]=w;if(++a.i==a.b.length)a.i=0;s=y-w*.6}o[i]+=s*wet*2.2}out.push(o)}return out}
const HZ={d:146.83,e:155.56,g:196,a:220,b:233.08,c:261.63,D:293.66,E:311.13,G:392,A:440,B:466.16};

/** one syllable added to x: a buzz at f Hz through three resonances of a mouth, from t for l seconds */
function voice(x,sr,t,l,f,fm,a,seed){const n=floor(l*sr),o=floor(t*sr),b=new Float32Array(n),r=rand(seed+floor(t*997));let p=r(),z=0;for(let i=0;i<n;i++){const u=i/n;p+=f*(1+.012*sin(i/sr*34)-.05*u)/sr;p-=floor(p);const s=p<.6?.5*(1-cos(PI*p/.6)):cos(PI*(p-.6)/.8);z=s+(r()-.5)*.10;b[i]=z*min(1,u*7)*min(1,(1-u)*4)}
  for(let j=0;j<3;j++)add(x,filt(b.slice(),sr,'bp',fm[j],[6,8,8][j]),a*[1,.62,.25][j],o,1);return x}
/** the voice of something very small: pitch f(t), resonances [Hz, q, amount] */
function small(sr,d,f,res,seed){const o=buf(d,sr),r=rand(seed);let p=0;for(let i=0;i<o.length;i++){const t=i/sr;p+=f(t)/sr;p-=floor(p);o[i]=(p<.5?p*4-1:3-p*4+0)*.7+(r()-.5)*.12}const x=body(o,sr,res,.18);return shape(x,sr,t=>min(1,t/.012)*pow(max(0,1-t/d),.8))}

/* ---------- drums and wood ---------- */
// circular skins do not ring in tune with themselves; these are the ratios that matter
const SKIN=[[1,1,1],[1.59,.72,.7],[2.14,.62,.56],[2.30,.5,.5],[2.65,.46,.44],[2.92,.38,.38],[3.5,.3,.32],[4.06,.24,.27],[4.9,.17,.22],[6.2,.11,.17]];
function drum(sr,{f,dur,t60,bend=.2,bt=.05,slap=.5,sf=700,sq=.8,sd=.05,tick=.3,tf=3000,k=1.6,seed=1,low=9000,deep=1}){const o=buf(dur,sr);
  ring(o,sr,SKIN.map(([r,a,d],i)=>[f*r,i?a:deep,t60*d]),{bend,bt,seed});add(o,shape(filt(white(min(dur,.3),sr,seed+1),sr,'bp',sf,sq),sr,hit(sd,.001)),slap);
  add(o,shape(filt(white(.04,sr,seed+2),sr,'bp',tf,.9),sr,hit(.012,.0004)),tick);drive(o,k);return filt(o,sr,'lo',low,.7)}
/** a knife coming down on a thick board */
function chop(sr,f,seed,hard){const o=buf(.2,sr);ring(o,sr,[[f,1,.085],[f*1.83,.6,.06],[f*2.9,.4,.045],[f*4.6,.22,.03],[f*7.1,.12,.02]],{bend:.05,bt:.01,seed});add(o,shape(filt(white(.05,sr,seed),sr,'bp',2300,.8),sr,hit(.016,.0004)),.5*hard);ring(o,sr,[[4180,.05*hard,.09],[5630,.03*hard,.06]],{seed});return o}

/* ---------- blades ---------- */
/** a blade through air: a band of noise that opens and closes, with a little body under it */
function whoosh(sr,{dur=.42,peak=.36,lo=420,hi=2900,q=1.1,seed=1,weight=.35,sharp=2.2}){const f=t=>{const u=t/dur;return lo+(hi-lo)*exp(-pow((u-peak)/.17,2))},a=t=>{const u=t/dur;return u<peak?pow(u/peak,sharp):pow(max(0,1-(u-peak)/(1-peak)),2.4)};
  const x=filt(white(dur,sr,seed),sr,'bp',f,q),y=filt(white(dur,sr,seed+5),sr,'bp',t=>f(t)*2.1,1.6),z=filt(white(dur,sr,seed+9),sr,'lo',t=>f(t)*.16+60,.8);
  for(let i=0;i<x.length;i++)x[i]=(x[i]+y[i]*.33+z[i]*weight*1.6)*a(i/sr);return x}
/** the steel itself, faint and long */
const steel=(o,sr,f,g,d,seed,t=0)=>ring(o,sr,[[f,1,d],[f*1.0037,.7,d*.9],[f*1.483,.5,d*.7],[f*2.12,.42,d*.55],[f*2.74,.22,d*.4],[f*3.61,.12,d*.3]],{seed,t,g});

const MAKE={
  /* taiko, from the big one to the little rope-tuned one */
  odaiko:sr=>done(drum(sr,{f:66,deep:.5,dur:1.2,t60:.95,bend:.26,bt:.04,slap:2.9,sf:470,sq:.45,sd:.1,tick:1.7,tf:1700,k:1.5,seed:11,low:7000}),.92,sr,.2),
  odaiko2:sr=>done(drum(sr,{f:68,deep:.6,dur:.9,t60:.7,bend:.16,bt:.035,slap:1.7,sf:410,sq:.45,sd:.075,tick:.7,tf:1400,k:1.2,seed:12,low:4800}),.8,sr,.2),
  nagado:sr=>done(drum(sr,{f:122,deep:.55,dur:.55,t60:.44,bend:.15,bt:.026,slap:2.9,sf:820,sq:.45,sd:.055,tick:2,tf:2400,k:1.4,seed:21,low:8000}),.88,sr,.08),
  nagado2:sr=>done(drum(sr,{f:144,deep:.6,dur:.42,t60:.3,bend:.12,bt:.022,slap:1.9,sf:930,sq:.45,sd:.042,tick:1.1,tf:2200,k:1.2,seed:22,low:6500}),.8,sr,.08),
  shime:sr=>done(drum(sr,{f:366,dur:.2,t60:.13,bend:.09,bt:.012,slap:2.6,sf:1500,sq:.55,sd:.034,tick:2.2,tf:3300,k:1.3,seed:31,low:8200}),.8,sr,.03),
  shime2:sr=>done(drum(sr,{f:350,dur:.14,t60:.09,bend:.06,bt:.01,slap:1.6,sf:1250,sq:.55,sd:.024,tick:1,tf:2800,k:1.1,seed:32,low:6000}),.62,sr,.03),
  rim:sr=>{const o=buf(.14,sr);ring(o,sr,[[742,1,.06],[1210,.7,.045],[1890,.45,.03],[2870,.2,.02]],{seed:41});add(o,shape(filt(white(.03,sr,41),sr,'bp',2200,.8),sr,hit(.009,.0003)),.6);return done(o,.8,sr)},
  /* hyoshigi: two hardwood blocks clapped together */
  clap:sr=>{const o=buf(.9,sr),m=[[1175,1,.13],[1262,.5,.1],[2410,.55,.075],[3280,.32,.05],[4620,.16,.032],[610,.35,.05]];ring(o,sr,m,{seed:51});add(o,shape(filt(white(.02,sr,51),sr,'bp',3200,.8),sr,hit(.006,.0002)),.9);return done(room(o,sr,{len:.75,wet:.42,dark:4200}),.86,sr,.1)},
  block:sr=>{const o=buf(.16,sr);ring(o,sr,[[988,1,.055],[1630,.42,.035],[2480,.2,.022],[494,.3,.03]],{bend:.03,bt:.006,seed:52});add(o,shape(filt(white(.015,sr,52),sr,'bp',2600,.9),sr,hit(.005,.0002)),.35);return done(o,.8,sr)},
  chop:sr=>done(chop(sr,205,61,1),.85,sr),chop2:sr=>done(chop(sr,238,62,.6),.7,sr),
  /* tsuzumi: the hand drum that says "pon", its pitch squeezed upward after the stroke */
  pon:sr=>{const o=buf(.7,sr);let p=0;for(let i=0;i<o.length;i++){const t=i/sr,f=248+92*(1-exp(-t/.05))-30*t;p+=TAU*f/sr;o[i]=(sin(p)+.28*sin(p*1.51)*exp(-t/.05)+.16*sin(p*2.02)*exp(-t/.09))*exp(-t/.13)*min(1,t/.002)}add(o,shape(filt(white(.05,sr,71),sr,'bp',900,.8),sr,hit(.02,.0006)),.7);return done(room(o,sr,{len:.6,wet:.25}),.85,sr,.1)},
  kane:sr=>{const o=buf(.5,sr);ring(o,sr,[[2140,1,.3],[2163,.8,.26],[3390,.6,.2],[4810,.35,.14],[6240,.16,.1],[1070,.25,.12]],{seed:73});add(o,shape(filt(white(.02,sr,73),sr,'bp',4200,.8),sr,hit(.006)),.4);return done(o,.7,sr,.05)},

  /* strings */
  ...Object.fromEntries([['d',146.83],['a',220],['D',293.66],['G',392],['1',587.33]].map(([n,f],i)=>['shami_'+n,sr=>{const x=pluck(sr,f,.95,{t60:.62+.1*(3-i),soft:.13,pick:.09,tone:8200,buzz:i<3?.5:.2,seed:80+i,slide:.012,st:.012}),o=body(x,sr,[[310,2.2,.55],[690,2.4,.75],[1150,2,.5],[2300,1.6,.35]],.55);
    add(o,shape(filt(white(.08,sr,90+i),sr,'bp',560,1.1),sr,hit(.045,.0005)),.5);add(o,shape(filt(white(.02,sr,95+i),sr,'bp',2700,.9),sr,hit(.007,.0002)),.35);return done(drive(o,1.25),.85,sr,.15)}])),
  ...Object.fromEntries([['D',293.66],['A',440],['1',587.33],['5',880]].map(([n,f],i)=>['koto_'+n,sr=>{const x=pluck(sr,f,2.6-i*.3,{t60:2.9-i*.45,soft:.22,pick:.17,tone:5200,buzz:0,seed:100+i,slide:.006,st:.03}),o=body(x,sr,[[190,1.6,.4],[420,1.8,.5],[980,1.5,.3]],.8);add(o,shape(filt(white(.02,sr,110+i),sr,'bp',2400,.8),sr,hit(.006,.0003)),.16);return done(o,.8,sr,.4)}])),

  /* ---------- blades ---------- */
  ...Object.fromEntries([[.40,.42,1900,1],[.35,.38,2300,1.15],[.46,.45,1600,.95],[.33,.4,2100,1.25]].map(([dur,peak,hi,q],i)=>['swing'+i,sr=>done(whoosh(sr,{dur,peak,hi,q,lo:340+i*40,seed:200+i*13,weight:.4}),.85,sr,.03)])),
  swingbig:sr=>{const o=buf(.8,sr);add(o,whoosh(sr,{dur:.5,peak:.4,hi:2000,q:.85,lo:220,seed:260,weight:1.1}));add(o,whoosh(sr,{dur:.46,peak:.42,hi:2700,q:1.1,lo:280,seed:270,weight:.7}),.9,.055,sr);let p=0;for(let i=0;i<o.length;i++){const t=i/sr,e=exp(-pow((t-.23)/.12,2));p+=TAU*(62+48*e)/sr;o[i]=tanh(1.3*(o[i]+sin(p)*e*.55))}return done(o,.9,sr,.1)},
  steel:sr=>{const o=buf(1.3,sr);steel(o,sr,1864,.6,1.1,301);steel(o,sr,2489,.34,.8,302,.012);return done(o,.6,sr,.3)},
  /* the slash on its way: breath with a pitch in it, looped; the game bends its speed and loudness with distance */
  air:sr=>{const n=floor(1.6*sr),k=floor(.25*sr),x=white(1.86,sr,310),D=floor(sr/293.66),y=new Float32Array(x.length);for(let i=0;i<x.length;i++)y[i]=x[i]*.42+(i>=D?.8*y[i-D]:0);filt(y,sr,'hi',320,.7);filt(y,sr,'lo',3600,.7);const z=white(1.86,sr,311);filt(z,sr,'bp',1900,.6);
    let a=0,b=0;for(let i=0;i<y.length;i++){a=(a+146.83/sr)%1;b=(b+147.6/sr)%1;y[i]=y[i]*.5+z[i]*.7+(a+b-1)*.16}filt(y,sr,'hi',120,.7);return done([seam(y,n,k)],.8,sr,0)},
  ...Object.fromEntries([0,1,2].map(i=>['pass'+i,sr=>{const d=.36,o=filt(white(d,sr,320+i),sr,'bp',t=>700+(5000-i*500)*exp(-t/.055),.8);shape(o,sr,t=>pow(min(1,t/.028),1.6)*exp(-max(0,t-.028)/.055));const l=filt(white(d,sr,330+i),sr,'lo',t=>150+1500*exp(-t/.05),.8);add(o,shape(l,sr,t=>min(1,t/.02)*exp(-t/.07)),1.3);let p=0;for(let k=0;k<o.length;k++){const t=k/sr;p+=TAU*(58+95*exp(-t/.05))/sr;o[k]+=sin(p)*min(1,t/.01)*exp(-t/.06)*.5}
    ring(o,sr,[[236+i*17,.34,.09],[431+i*29,.24,.06],[788+i*41,.14,.04]],{t:.03,seed:335+i});const s=filt(white(.09,sr,340+i),sr,'bp',1700+i*250,1.2);add(o,shape(s,sr,t=>(.5+.5*sin(t*TAU*(95+i*12)))*exp(-t/.03)),.35,.03,sr);return done(o,.85,sr,.05)}])),
  /* the second knife leaves its sheath */
  shing:sr=>{const o=buf(1.6,sr),x=filt(white(.24,sr,350),sr,'bp',t=>1500+4200*pow(min(1,t/.2),1.5),2.2);shape(x,sr,t=>pow(min(1,t/.17),1.4)*exp(-max(0,t-.17)/.02)*(.75+.25*sin(t*TAU*70)));add(o,x,1.1);steel(o,sr,1865,.5,1.3,351,.165);steel(o,sr,2794,.3,1,352,.17);steel(o,sr,4435,.1,.6,353,.17);return done(room(o,sr,{len:1.1,wet:.22,dark:5000}),.8,sr,.3)},
  /* the dicing cage: wires drawn one after another, then humming together */
  cage:sr=>{const o=buf(1.5,sr),f=[587.33,698.5,880,1046.5,1174.7,1396.9,1760,1396.9,1174.7,1046.5];f.forEach((q,i)=>{const t=i*.034;ring(o,sr,[[q,.5,.5],[q*2.01,.34,.32],[q*2.97,.2,.2],[q*4.1,.09,.12]],{t,seed:360+i,g:.8-i*.03});add(o,shape(filt(white(.02,sr,370+i),sr,'bp',3400,1),sr,hit(.008,.0003)),.2,t,sr)});return done(room(o,sr,{len:1,wet:.3,dark:4600}),.75,sr,.3)},
  /* red lines waiting to flash: a held breath that rises for exactly 1.25 s */
  charge:sr=>{const d=1.25,n=floor(d*sr),o=new Float32Array(n),P=[293.66,295.1,311.13,440,441.9,466.16],ph=P.map((_,i)=>i*.7);for(let i=0;i<n;i++){const u=i/n,b=pow(2,u*u*7/12),tr=.62+.38*sin(TAU*(9*u+11*u*u)*d);let v=0;for(let k=0;k<6;k++){ph[k]+=P[k]*b/sr;const w=ph[k]%1;v+=(w*2-1)*(k<3?1:.7)}o[i]=v*.16*tr*pow(u,1.7)}filt(o,sr,'lo',t=>500+3000*pow(t/d,2),1.1);const x=filt(white(d,sr,380),sr,'bp',t=>900+3600*pow(t/d,1.6),1.3);return done(add(o,shape(x,sr,t=>pow(t/d,2.6)),.55),.75,sr,.006)},

  /* ---------- tofu ---------- */
  ...Object.fromEntries([0,1,2].map(i=>['cut'+i,sr=>{const o=buf(.5,sr),r=rand(400+i),v=1+(i-1)*.09;
    add(o,shape(filt(white(.12,sr,401+i),sr,'bp',t=>(900+3000*exp(-t/.022))*v,1.1),sr,t=>min(1,t/.004)*exp(-t/.026)),1.7);
    add(o,shape(filt(white(.26,sr,411+i),sr,'bp',t=>(330+820*exp(-t/.045))*v,4.5),sr,t=>min(1,t/.01)*exp(-t/.05)*(.55+.45*sin(t*TAU*(31+i*5)+i))),4.2,.012,sr);
    add(o,shape(filt(white(.2,sr,421+i),sr,'lo',900*v,.8),sr,t=>min(1,t/.006)*exp(-t/.034)),1.5,.004,sr);
    for(let k=0;k<17;k++){const t0=.012+r()*r()*.17,f=(480+r()*1300)*v,L=floor((.006+r()*.011)*sr),j=floor(t0*sr),g=.05+r()*.1;let p=0;for(let q=0;q<L;q++){const u=q/L;p+=TAU*f*(1+.55*u)/sr;o[j+q]+=sin(p)*sin(PI*u)*(1-u)*g*2}}
    let p=0;for(let k=0;k<o.length;k++){const t=k/sr;p+=TAU*(68+105*exp(-t/.035))/sr;o[k]+=sin(p)*min(1,t/.003)*exp(-t/.05)*.72}return done(drive(o,1.25),.9,sr,.06)}])),
  /* a big loss: the same, with the floor going out from under it */
  cutbig:sr=>{const o=buf(1.1,sr);let p=0;for(let k=0;k<o.length;k++){const t=k/sr;p+=TAU*(36+80*exp(-t/.09))/sr;o[k]=sin(p)*min(1,t/.004)*exp(-t/.2)}add(o,shape(filt(white(.5,sr,431),sr,'lo',t=>240+2300*exp(-t/.07),.8),sr,t=>min(1,t/.005)*exp(-t/.1)),2.6);return done(drive(o,1.8),.9,sr,.2)},
  /* a soft piece dropping on the board */
  ...Object.fromEntries([0,1,2].map(i=>['thud'+i,sr=>{const o=buf(.28,sr),v=1+i*.13;ring(o,sr,[[158*v,.8,.12],[297*v,.7,.09],[486*v,.5,.065],[770*v,.24,.04]],{bend:.1,bt:.012,seed:440+i});add(o,shape(filt(white(.12,sr,441+i),sr,'lo',760*v,.8),sr,t=>min(1,t/.003)*exp(-t/.02)),1.5);add(o,shape(filt(white(.05,sr,451+i),sr,'bp',1400,.7),sr,t=>min(1,t/.002)*exp(-t/.009)),1);return done(o,.85,sr,.05)}])),
  /* and one that ends up in the water */
  ...Object.fromEntries([0,1].map(i=>['plop'+i,sr=>{const o=buf(.6,sr),r=rand(460+i);for(const[t0,f,d,g]of[[.012,310+i*70,.1,1],[.1,560+i*60,.05,.42],[.17,820,.035,.26],[.24,690+i*90,.03,.14]]){let p=0;const j=floor(t0*sr);for(let q=0;q<d*4*sr&&j+q<o.length;q++){const t=q/sr;p+=TAU*f*(1+1.5*min(1,t/(d*1.6)))/sr;o[j+q]+=sin(p)*min(1,t/.004)*exp(-t/d*1.6)*g}}
    add(o,shape(filt(white(.4,sr,470+i),sr,'bp',t=>1300+1700*exp(-t/.06),.6),sr,t=>min(1,t/.012)*exp(-t/.075)),.42);for(let k=0;k<16;k++){const j=floor((.05+r()*.35)*sr),f=1100+r()*1900;let p=0;for(let q=0;q<.012*sr;q++){p+=TAU*f*(1+q/(.03*sr))/sr;o[j+q]+=sin(p)*exp(-q/(.003*sr))*.09*r()}}return done(room(o,sr,{len:.5,wet:.2}),.8,sr,.1)}])),
  /* landing on the hat: cloth and air */
  land:sr=>{const o=filt(white(.4,sr,480),sr,'lo',t=>380+2100*exp(-t/.035),.7);shape(o,sr,t=>min(1,t/.006)*exp(-t/.05));let p=0;for(let k=0;k<o.length;k++){const t=k/sr;p+=TAU*(92+60*exp(-t/.03))/sr;o[k]=o[k]*3+sin(p)*min(1,t/.004)*exp(-t/.06)*.6}return done(drive(o,1.2),.85,sr,.08)},

  /* ---------- the hit ---------- */
  bonk:sr=>{const o=buf(2.3,sr),r=rand(500);
    ring(o,sr,[[176,.8,1.15],[179.5,.34,1],[251,.7,.72],[446,1,.56],[741,.8,.36],[1127,.55,.2],[1718,.34,.11]],{bend:.1,bt:.028,seed:501,g:.66});       // the hollow knock
    ring(o,sr,[[905,1.1,.06],[1490,1,.045],[2360,.6,.03],[3350,.25,.02]],{seed:502});add(o,shape(filt(white(.04,sr,503),sr,'bp',1900,.7),sr,hit(.012,.0003)),1.3);  // the crack
    let p=0,q=0;for(let i=0;i<o.length;i++){const t=i/sr;p+=TAU*(33+88*exp(-t/.07))/sr;o[i]+=sin(p)*min(1,t/.002)*exp(-t/.15)*.95}drive(o,2.6);
    add(o,shape(filt(white(.3,sr,504),sr,'bp',t=>420+1300*exp(-t/.05),1.2),sr,t=>min(1,t/.006)*exp(-t/.05)),.6,.004,sr);                                  // tofu
    const w=buf(1.1,sr);for(let i=0;i<w.length;i++){const t=i/sr,d=exp(-t/.33);q+=TAU*(294*(1+.26*sin(TAU*(12.5*t-2.2*t*t))*d))/sr;w[i]=(sin(q)+.35*sin(2*q)+.18*sin(3*q))*min(1,t/.02)*exp(-t/.27)}add(o,w,.34,.07,sr);     // the wobble
    [2349,2794,3136,2093,2637,3520].forEach((f,i)=>ring(o,sr,[[f,.05,.32],[f*1.004,.03,.3],[f*2.02,.012,.14]],{t:.5+i*.115+r()*.03,seed:510+i,g:1.5}));                 // stars
    return done(room(o,sr,{len:1.3,wet:.2,dark:3800}),.94,sr,.5)},
  /* steel singing past your ear */
  close0:sr=>{const o=buf(1.1,sr);ring(o,sr,[[1174.7,1,.95],[1179,.6,.85],[2349,.42,.5],[3530,.16,.28],[5290,.05,.14]],{seed:520,g:.7});ring(o,sr,[[1760,.6,.8],[1766,.35,.7],[3522,.16,.36]],{t:.055,seed:521,g:.7});add(o,shape(filt(white(.12,sr,522),sr,'bp',3000,1.2),sr,t=>min(1,t/.02)*exp(-t/.025)),.25);return done(room(o,sr,{len:.9,wet:.22,dark:5200}),.6,sr,.3)},
  close1:sr=>{const o=buf(1.1,sr);ring(o,sr,[[1568,1,.95],[1573,.6,.85],[3136,.4,.48],[4704,.12,.24]],{seed:523,g:.7});ring(o,sr,[[2349,.5,.8],[2356,.3,.7],[4698,.12,.3]],{t:.055,seed:524,g:.7});add(o,shape(filt(white(.12,sr,525),sr,'bp',3300,1.2),sr,t=>min(1,t/.02)*exp(-t/.025)),.25);return done(room(o,sr,{len:.9,wet:.22,dark:5200}),.6,sr,.3)},
  /* he sees you coming: one deep stroke, then the room holds its breath */
  gong:sr=>{const o=drum(sr,{f:52,deep:.7,dur:1.9,t60:1.7,bend:.36,bt:.06,slap:2.6,sf:330,sq:.45,sd:.16,tick:1,tf:1300,k:1.6,seed:530,low:4200}),b=buf(1.9,sr);ring(b,sr,[[146.8,.5,2.2],[147.9,.45,2.1],[233.1,.42,1.7],[311.1,.36,1.4],[466,.3,1.1],[622,.16,.8]],{seed:531});add(o,b,.5);shape(o,sr,t=>1-ss(.85,1.75,t));return done(room(o,sr,{len:1.5,wet:.22,dark:1800}),.92,sr,.2)},

  /* ---------- he cuts the kitchen apart ---------- */
  crash:sr=>{const d=4.2,n=floor(d*sr),m=buf(d,sr),L=buf(d,sr),R=buf(d,sr),r=rand(600),both=(x,g,t,p)=>{add(L,x,g*sqrt(1-p),t,sr);add(R,x,g*sqrt(p),t,sr)};
    add(m,whoosh(sr,{dur:.55,peak:.3,hi:3400,q:.8,lo:200,seed:601,weight:1.2,sharp:1.4}),1.1);let p=0;for(let i=0;i<n;i++){const t=i/sr;p+=TAU*(27+105*exp(-t/.28))/sr;m[i]+=sin(p)*min(1,t/.003)*exp(-t/.5)*1.05}
    add(m,shape(filt(white(1.8,sr,602),sr,'lo',t=>220+5200*exp(-t/.3),.7),sr,t=>min(1,t/.004)*exp(-t/.36)),.8,.02,sr);add(m,shape(filt(white(d,sr,603),sr,'lo',95,.8),sr,t=>min(1,t/.1)*exp(-t/1.1)),2);drive(m,1.4);
    const grain=(t,f,a,dd,ks)=>{const g=buf(dd*1.2,sr);ks.forEach((k,i)=>ring(g,sr,[[f*k,1/(i+1),dd/(1+i*.5)]],{seed:floor(r()*1e6)}));both(g,a,t,.12+r()*.76)};
    for(let i=0;i<260;i++){const t=.03-Math.log(1-r()*.985)*.42;if(t>3.4)continue;grain(t,1500*pow(4.2,r()),(.1+.62*r()*r())*exp(-t/1.25),.03+.3*r()*r(),[1,1.52+r()*.3,2.4+r()*.5])}              // glass
    for(let i=0;i<54;i++){const t=.05-Math.log(1-r()*.98)*.5;if(t>3.2)continue;grain(t,480*pow(3,r()),(.2+.45*r())*exp(-t/1.1),.025+.05*r(),[1,1.7,2.6])}                                            // crockery
    for(const[t,f,a]of[[.06,287,.42],[.31,412,.3],[.72,246,.28],[1.25,533,.17],[1.9,351,.12]])grain(t,f,a,1.1,[1,1.48,2.13,2.9,3.7]);                                                                    // pans
    for(let i=0;i<n;i++){L[i]+=m[i]*.72;R[i]+=m[i]*.72}const a=room(L,sr,{len:2.6,wet:.24,dark:2600,seed:9}),b=room(R,sr,{len:2.6,wet:.24,dark:2600,seed:10});return done([a[0],b[1]],.96,sr,.9)},

  /* ---------- interface ---------- */
  stamp:sr=>{const o=drum(sr,{f:96,deep:.7,dur:.5,t60:.28,bend:.3,bt:.02,slap:3,sf:640,sq:.45,sd:.05,tick:2,tf:1700,k:1.6,seed:700,low:6000});add(o,shape(filt(white(.06,sr,701),sr,'bp',1500,.6),sr,hit(.035,.0008)),1.6);return done(room(o,sr,{len:.5,wet:.16}),.9,sr,.1)},

  /* ---------- the room, and what is left of it ---------- */
  /* ---------- the cast, the fire and the dining room ---------- */
  /** the bell on the counter: your order is up */
  bell:sr=>{const o=buf(1.9,sr);ring(o,sr,[[2349,1,1.7],[2356,.55,1.5],[4870,.5,.9],[7520,.34,.5],[9980,.2,.3],[1174,.12,.7]],{seed:910});add(o,shape(filt(white(.02,sr,911),sr,'hi',4200,.7),sr,hit(.008,.0003)),.8);return done(room(o,sr,{len:.9,wet:.16,dark:6000}),.8,sr,.3)},
  /** hot steel on wet wood: a rush, then spitting */
  hiss:sr=>{const d=.85,o=filt(white(d,sr,920),sr,'bp',t=>5200-2600*min(1,t/.6),.55),z=filt(white(d,sr,921),sr,'hi',6200,.7),r=rand(922);for(let i=0;i<o.length;i++){const t=i/sr;o[i]=o[i]*min(1,t/.012)*exp(-t/.16)+z[i]*.5*min(1,t/.02)*exp(-t/.23)}for(let k=0;k<26;k++){const t=.03+r()*.62,q=shape(filt(white(.012,sr,930+k),sr,'bp',1800+r()*5200,1.4),sr,hit(.006+r()*.006,.0003));add(o,q,(.5+r())*exp(-t*2.4),t,sr)}return done(o,.8,sr,.05)},
  /** one breath and the lamps are out */
  blow:sr=>{const o=whoosh(sr,{dur:.75,peak:.42,lo:240,hi:1500,q:.7,seed:940,weight:.8,sharp:1.5});const b=buf(1.5,sr);add(b,o,1);let p=0;for(let i=floor(.42*sr);i<b.length;i++){const t=i/sr-.42;p+=TAU*(150*exp(-t*2.6)+34)/sr;b[i]+=sin(p)*.42*min(1,t/.02)*exp(-t*3.4)}return done(room(b,sr,{len:1.1,wet:.3,dark:1500}),.8,sr,.2)},
  /** a small knife leaves a nervous hand */
  clatter:sr=>{const o=buf(1.0,sr);[[0,1],[.105,.8],[.19,.62],[.255,.5],[.305,.4],[.345,.32],[.378,.26],[.405,.2]].forEach(([t,g],i)=>{add(o,chop(sr,520+i*37,950+i,.9),.6*g,t,sr);steel(o,sr,3300+(i*777)%1400,.34*g,.42-.02*i,960+i,t)});return done(room(o,sr,{len:.5,wet:.15}),.75,sr,.1)},
  /** nothing in hand yet */
  empty:sr=>{const o=whoosh(sr,{dur:.16,peak:.4,lo:900,hi:2100,q:1.2,seed:970,weight:.1,sharp:1.4});return done(o,.5,sr,.03)},
  // voices: a buzzing source through the resonances of a mouth. The block has a very small one
  eep0:sr=>done(room(small(sr,.24,t=>1120-900*t+240*sin(t*70)*t,[[1900,9,1],[3300,10,.6],[900,6,.35]],980),sr,{len:.25,wet:.08}),.6,sr,.03),
  eep1:sr=>done(room(small(sr,.30,t=>860+520*exp(-t*14)-520*t,[[1250,8,1],[2700,9,.55],[700,6,.45]],981),sr,{len:.25,wet:.08}),.6,sr,.03),
  hup:sr=>done(room(small(sr,.34,t=>520+880*min(1,t/.16)-420*max(0,t-.2),[[1500,7,1],[2900,9,.6],[760,6,.5]],982),sr,{len:.25,wet:.08}),.65,sr,.04),
  /** a full dining room, talking about nothing */
  crowd:sr=>{const d=7,k=1,N=floor((d+k)*sr),n=floor(d*sr),out=[buf(d+k,sr),buf(d+k,sr)];for(let v=0;v<15;v++){const r=rand(1000+v*13),f0=(v%3?112:196)*(.85+.4*r()),x=buf(d+k,sr),pan=r(),g=.4+.6*r();let t=r()*.8;while(t<d+k-.3){let e=t+.7+r()*1.7;const mel=r()*.3;while(t<e&&t<d+k-.25){const l=.09+r()*.13,fm=[300+r()*480,900+r()*1300,2300+r()*600],a=.45+.55*r(),f=f0*(1+.28*(r()-.5)+mel*(e-t)*.3);voice(x,sr,t,l,f,fm,a,1100+v);t+=l+r()*.035}t+=.35+r()*1.5}
      filt(x,sr,'lo',1500+r()*900,.6);add(out[0],x,g*Math.sqrt(1-pan));add(out[1],x,g*Math.sqrt(pan))}const c=buf(d+k,sr),r=rand(1300);for(let i=0;i<9;i++){const t=r()*(d+k-.4);ring(c,sr,[[2600+r()*2400,.6,.25],[5100+r()*900,.3,.16]],{t,seed:1310+i,g:.10+.10*r()})}for(const o of out)add(o,c,.5);return done(out.map(o=>seam(o,n,floor(k*sr))),.7,sr,0)},
  /** and the same people when something lands well */
  cheer:sr=>{const d=1.9,o=[buf(d,sr),buf(d,sr)];for(let v=0;v<16;v++){const r=rand(1400+v*7),f=(v%3?165:290)*(.85+.45*r()),x=buf(d,sr),pan=r(),t0=.02+r()*.16;for(let j=0;j<5;j++)voice(x,sr,t0+j*.21,.225,f*(1+.34*sin(PI*min(1,(j+.6)/4)))*(1+.02*r()),[720+r()*120,1180+r()*200,2600],min(1,.5+j*.3)*(1-j*.13),1450+v);add(o[0],x,Math.sqrt(1-pan));add(o[1],x,Math.sqrt(pan))}
    const r=rand(1500);for(let i=0;i<130;i++){const t=.12+1.55*pow(r(),.8),p=r(),c=shape(filt(white(.03,sr,1510+i),sr,'bp',900+r()*1100,1.1),sr,hit(.018,.0006)),g=(.7+.9*r())*(1-t/2.1);add(o[0],c,g*Math.sqrt(1-p),t,sr);add(o[1],c,g*Math.sqrt(p),t,sr)}return done(o,.8,sr,.35)},
  ooh:sr=>{const d=.95,o=[buf(d,sr),buf(d,sr)];for(let v=0;v<13;v++){const r=rand(1600+v*7),f=(v%3?150:262)*(.85+.4*r()),x=buf(d,sr),pan=r(),t0=r()*.10;for(let j=0;j<4;j++)voice(x,sr,t0+j*.16,.18,f*(1.16-.075*j),[430+r()*60,860+r()*110,2400],[.7,1,.8,.4][j],1650+v);add(o[0],x,Math.sqrt(1-pan));add(o[1],x,Math.sqrt(pan))}return done(o,.7,sr,.2)},
  kitchen:sr=>{const d=8,k=1,n=floor(d*sr),N=floor((d+k)*sr),r=rand(800),out=[];const pops=[];for(let t=0;t<d;t-=Math.log(1-r())/15)pops.push([t,280+r()*r()*950,.012+r()*.035,(.15+r()*r())*.6,r()]);
    for(let h=0;h<2;h++){const lo=filt(white(d+k,sr,810+h),sr,'lo',170,.6),mid=filt(white(d+k,sr,820+h),sr,'bp',620,.5),gas=filt(white(d+k,sr,830+h),sr,'bp',2700,.55),x=new Float32Array(N);const P=[50,99.6,100.3,149.8,200.6,301,87.3],A=[.3,.5,.45,.16,.12,.05,.22];
      P.forEach((f,j)=>tone(x,sr,f,A[j]*.05,j+h*.6));for(let i=0;i<N;i+=64){const t=i/sr,a=.62+.08*sin(TAU*t/4),b=.03+.008*sin(TAU*t*3/8+h);for(let j=i;j<min(N,i+64);j++)x[j]+=lo[j]*a+mid[j]*.085+gas[j]*b}
      const y=seam(x,n,floor(k*sr));for(const[t,f,dd,g,q]of pops){const j=floor(t*sr),L=floor(dd*sr);let p=0;const a=g*.06*(h?sqrt(q):sqrt(1-q));for(let i=0;i<L;i++){const u=i/L;p+=TAU*f*(1+.35*u)/sr;y[(j+i)%n]+=sin(p)*sin(PI*pow(u,.4))*(1-u)*a}}out.push(y)}return done(out,.7,sr,0)},
  hollow:sr=>{const d=8,k=1.2,n=floor(d*sr),out=[];for(let h=0;h<2;h++){const x=filt(white(d+k,sr,850+h),sr,'bp',t=>210+90*sin(TAU*t/8+h*2)+40*sin(TAU*t*3/8),1.6),l=filt(white(d+k,sr,860+h),sr,'lo',70,.7);for(let i=0;i<x.length;i++){const t=i/sr;x[i]=x[i]*(.5+.28*sin(TAU*t/8+1+h))+l[i]*1.8}out.push(seam(x,n,floor(k*sr)))}return done(out,.7,sr,0)},
  /* drones: an open fifth, and the same with the half-steps that make it itch */
  ...Object.fromEntries([['drone',[[73.42,.62],[110,.7],[146.83,.6],[220,.3]]],['itch',[[146.83,.7],[155.56,.62],[220,.55],[233.08,.5],[293.66,.3],[311.13,.26]]]].map(([name,P],z)=>[name,sr=>{const d=6,n=floor(d*sr),out=[];for(let h=0;h<2;h++){const o=new Float32Array(n);
    P.forEach(([f,g],i)=>{for(const dt of[-1,1]){const F=Math.round((f*(1+dt*.0016*(1+i*.3)))*d)/d;for(let k=1;k<=(z?5:8);k++){const q=F*k;if(q>2600)break;const a=g*(dt<0?1:.52)/pow(k,z?1.05:1.2),m1=1+((i*7+k*3+(dt>0?2:0))%4),ph=(i*1.7+k*2.3+dt+h*(1.1+k*.37))%TAU;tone(o,sr,q,a,ph,t=>.62+.38*sin(TAU*m1*t/d+ph))}}});out.push(o)}return done(out,.7,sr,0)}])),
  /* a bamboo flute, breath first */
  ...Object.fromEntries([['flute',[[0,411],[.22,440],[1.5,440],[1.75,466],[2.2,440],[3.1,434]],3.2],['flute2',[[0,560],[.16,587],[.8,587],[1.02,622],[1.3,587],[1.75,440],[2.6,438]],2.8]].map(([name,K,d],z)=>[name,sr=>{const n=floor(d*sr),o=new Float32Array(n),b=filt(white(d,sr,900+z),sr,'bp',t=>at(t)*1.02,5),c=filt(white(d,sr,905+z),sr,'bp',2300,.8);function at(t){let i=0;while(i<K.length-2&&t>=K[i+1][0])i++;return K[i][1]+(K[i+1][1]-K[i][1])*ss(K[i][0],K[i+1][0],t)}
    let p=0;for(let i=0;i<n;i++){const t=i/sr,v=ss(.5,1.5,t),f=at(t)*(1+.011*v*sin(TAU*(4.6*t+.25*t*t))),e=ss(0,.12,t)*(1-ss(d*.55,d,t))*(1-.12*v*sin(TAU*4.6*t));p+=TAU*f/sr;o[i]=e*(sin(p)+.26*sin(2*p+.4)+.13*sin(3*p)+.04*sin(4*p))*.6+b[i]*e*1.1+c[i]*(.32*exp(-t/.07)+.05*e)}return done(room(o,sr,{len:2,wet:.4,dark:3000}),.6,sr,.4)}])),
};
const SLOW={drone:16000,itch:16000,hollow:16000,kitchen:24000,gong:24000,cutbig:24000,flute:32000,flute2:32000,odaiko2:24000,crowd:16000,cheer:24000,ooh:24000,blow:24000};      // nothing up high, so a lower rate will do
/** in the order the game first needs them */
export const names=()=>['clap','odaiko','odaiko2','shami_d','shami_a','shami_D','rim','kitchen','drone','swing0','swing1','air','pass0','pass1','steel','cut0','cut1','cut2','cutbig','thud0','thud1','close0','nagado','nagado2','shime','shime2','shami_G','shami_1','plop0','plop1','thud2','swing2','swing3','pass2','close1','block','chop','chop2','shing','itch','cage','swingbig','flute','flute2','kane','charge','crash','hollow','gong','bonk','land','pon','koto_D','koto_A','koto_1','koto_5','stamp','bell','hiss','eep0','eep1','hup','blow','clatter','empty','crowd','cheer','ooh'];
/** name => {rate, ch: one or two channels} */
export const bake=n=>{const rate=SLOW[n]||44100;return{rate,ch:MAKE[n](rate)}};
// Loaded as a worker, this file does the whole list by itself, away from the game
if(typeof WorkerGlobalScope!='undefined'&&self instanceof WorkerGlobalScope){for(const n of names()){const b=bake(n);self.postMessage({n,...b},b.ch.map(x=>x.buffer))}self.postMessage({end:1})}
