// Playing the sounds: a small mixing desk, blades that follow each slash in flight, and a score that grows with the
// seven phases. The sounds themselves are computed in snd-synth.js; the score is written out in snd-score.js.
import {names,bake} from './snd-synth.js';
import {SCORE,SONGS,CODA,KIT,VEL,NOTE,RISE} from './snd-score.js';
const {min,max,pow,abs,exp,random}=Math, any=(...a)=>a[random()*a.length|0], vary=(v,k)=>v*(1-k+2*k*random());
/** the stoves and the ventilator, behind everything: only just there */
const HUM=.02;
let desk=null;
/** sounds the interface asks for: cue('tap'), cue('stamp',win), ... Silent until the game has started its sound. */
export const cue=(n,...a)=>{try{return desk?.cues[n]?.apply(desk,a)}catch(e){console.warn(e)}};

export class Sound{
  constructor(){desk=this;this.on=true;this.held=false;this.want=false;this.raw={};this.B={};this.voices=new Set();this.auto=[];this.sec=null;this.lv=0;this.song=SONGS.daichi;this.compute();
    // phones stop the sound for calls, locks and other tabs; bring it back on the next touch, or when the page returns
    const wake=()=>{if(this.c&&this.on&&!this.held&&!document.hidden&&this.c.state!='running')this.c.resume()};for(const e of['pointerdown','pointerup','keydown'])addEventListener(e,wake,{passive:true,capture:true});
    document.addEventListener('visibilitychange',()=>{if(!this.c)return;if(document.hidden)this.sleep();else{wake();if(this.on&&!this.held)this.fade(1,.04)}})}

  /* ---------- computing the sounds, away from the game if the browser allows it ---------- */
  compute(){let heard=0;const got=({n,rate,ch})=>{heard++;if(this.raw[n]||this.B[n])return;this.raw[n]={rate,ch};if(this.c)this.load(n)};
    const here=()=>{const q=names(),go=()=>{let n;while((n=q.shift())&&(this.raw[n]||this.B[n]));if(n){got({n,...bake(n)});setTimeout(go,2)}};go()};
    try{const w=new Worker(new URL('./snd-synth.js',import.meta.url),{type:'module'}),stop=()=>{w.terminate();here()};w.onmessage=e=>e.data.end?w.terminate():got(e.data);w.onerror=e=>{e.preventDefault?.();stop()};setTimeout(()=>{if(!heard)stop()},9000)}catch{here()}}
  load(n){const r=this.raw[n];if(!r)return;const b=this.c.createBuffer(r.ch.length,r.ch[0].length,r.rate);r.ch.forEach((x,i)=>b.copyToChannel(x,i));this.B[n]=b;delete this.raw[n];if(this.beds&&(n=='kitchen'||n=='hollow'||n=='drone'||n=='itch'||n=='crowd'))this.bed(n)}

  /* ---------- the desk ---------- */
  /** Called from the click on Play or Resume: that is what lets a phone make sound at all. */
  start(offline){this.want=true;this.held=false;if(!this.on)return;if(!this.c){const A=window.AudioContext||window.webkitAudioContext,c=offline||(A?new A({latencyHint:'interactive'}):null);if(!c)return;this.build(c);if(!offline)c.resume();return}if(!offline)this.c.resume();this.fade(1,.04)}
  build(c){this.c=c;const G=(v,to)=>{const g=c.createGain();g.gain.value=v;if(to)g.connect(to);return g},F=(t,f,q=.7,to)=>{const b=c.createBiquadFilter();b.type=t;b.frequency.value=f;b.Q.value=q;if(to)b.connect(to);return b};
    const comp=(th,ra,at,re,kn)=>{const d=c.createDynamicsCompressor();d.threshold.value=th;d.ratio.value=ra;d.attack.value=at;d.release.value=re;d.knee.value=kn;return d};
    // out: glue, then a limiter, then a soft ceiling just under full scale, then the on/off fader
    this.out=G(1,c.destination);const lid=c.createWaveShaper(),k=new Float32Array(2049);for(let i=0;i<2049;i++){const x=(i/1024-1)*1.6,a=abs(x);k[i]=Math.sign(x)*(a<.7?a:.7+.25*Math.tanh((a-.7)/.25))}lid.curve=k;const pre=G(1/1.6,lid);this.own=G(1,this.out);lid.connect(this.own);
    const lim=comp(-4,20,.001,.06,1),glue=comp(-18,2.2,.015,.22,10);lim.connect(pre);const trim=G(.56,lim);glue.connect(trim);const shelf=c.createBiquadFilter();shelf.type='highshelf';shelf.frequency.value=9000;shelf.gain.value=-1.5;shelf.connect(glue);const low=F('highpass',40,.7,shelf);this.mix=G(1,low);
    // one small tiled room, shared by everything
    const n=c.sampleRate*1.5|0,ir=c.createBuffer(2,n,c.sampleRate);for(let h=0;h<2;h++){const d=ir.getChannelData(h);let z=0;for(let i=0;i<n;i++){const t=i/c.sampleRate,w=(random()*2-1)*exp(-t*5.2)*min(1,t/.012);z+=(w-z)*(.62*exp(-t*2.2)+.12);d[i]=z*.5}for(const[t,g]of[[.0071,.5],[.0113,-.42],[.0179,.36],[.0236,-.3],[.0341,.24],[.0467,-.18]]){d[(t*(1+h*.09)*c.sampleRate)|0]+=g}}
    const rv=c.createConvolver();rv.normalize=true;rv.buffer=ir;const rb=G(.9,this.mix);rv.connect(rb);const S=v=>{const g=G(v,rv);return g};
    // near: by your ear. far: at the chef's end of the board. mus: the band, which steps back when something hits. air: the room
    this.near=G(1,this.mix);this.near.connect(S(.12));this.far=G(1);const fl=F('lowpass',5200,.5,this.mix);this.far.connect(fl);fl.connect(S(.55));
    this.dip=G(1,this.mix);this.dip.connect(S(.2));this.veil=F('lowpass',19000,.6,this.dip);this.mus=G(.0001,this.veil);this.air=G(1,this.mix);
    this.beds={};for(const m in this.raw)this.load(m);
    // game.js pauses by suspending the context: fade first, so it never clicks
    if(c.suspend&&c.resume&&!(window.OfflineAudioContext&&c instanceof OfflineAudioContext)){const sus=c.suspend.bind(c);this.sus=sus;c.suspend=()=>{this.held=true;return this.sleep()};const s=c.createBufferSource();s.buffer=c.createBuffer(1,1,c.sampleRate);s.connect(c.destination);s.start()}}
  /** the place to decode a file in: this desk, or when the sound is off one that is never heard */
  deck(){if(!this.c&&this.on)this.start();if(this.c)return this.c;const A=window.OfflineAudioContext||window.webkitOfflineAudioContext;return A?new A(2,48000,48000):null}
  /** somebody else's music is playing: the band rests and everything here steps back, so that the two together never clip */
  under(on){this.guest=on;if(this.own)this.own.gain.setTargetAtTime(on?.33:1,this.c.currentTime,on?.05:.3);if(on&&this.c)this.hush(.1)}
  sleep(){this.fade(0,.02);clearTimeout(this.zz);return new Promise(r=>{this.zz=setTimeout(()=>{if(this.held||!this.on||document.hidden)this.sus?.().then(r,r);else r()},90)})}
  fade(v,t){const g=this.out.gain,n=this.c.currentTime;g.cancelScheduledValues(n);g.setTargetAtTime(this.on?v:0,n,t)}
  mute(v){this.on=!v;if(!this.c){if(!v&&this.want)this.start();return}if(v)this.sleep();else if(!this.held){this.c.resume();this.fade(1,.04)}}
  ok(){return!!(this.c&&this.on&&!this.held)}
  /** the loops: kitchen, what is left of it, and the two drones. They run all the time, mostly turned down */
  bed(n){if(this.beds[n]||!this.B[n])return this.beds[n];const c=this.c,s=c.createBufferSource(),g=c.createGain();s.buffer=this.B[n];s.loop=true;g.gain.value=0;s.connect(g).connect(n=='drone'||n=='itch'?this.mus:this.air);s.start(c.currentTime,random()*2);this.beds[n]={s,g};this.level(n,this.lvl?.[n]??(n=='kitchen'?HUM:0),n=='kitchen'?5:1.2);return this.beds[n]} // the hum comes in slowly, so the first thing anybody hears is the music
  level(n,v,t=.6){(this.lvl??={})[n]=v;const b=this.beds?.[n];if(b)b.g.gain.setTargetAtTime(v,this.c.currentTime,t/3)}
  /** play one sound; t = seconds from now */
  play(n,g=1,{rate=1,pan=0,t=0,bus=this.near,from=0,music=0}={}){const b=this.B[n];if(!b||!this.ok())return null;const c=this.c,s=c.createBufferSource(),a=c.createGain(),at=c.currentTime+max(0,t);s.buffer=b;s.playbackRate.value=rate;a.gain.value=g;let e=s.connect(a);if(pan&&c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=max(-1,min(1,pan));e=e.connect(p)}e.connect(bus);s.start(at,from);
    const v={s,a,at,music};this.voices.add(v);s.onended=()=>this.voices.delete(v);return v}
  /** the band steps back for a moment: down to v, held, then back */
  duck(v,hold,back){const g=this.dip.gain,n=this.c.currentTime;g.cancelScheduledValues(n);g.setTargetAtTime(v,n,.007);g.setTargetAtTime(1,n+hold,back/3)}
  /** and sounds as if heard through a wall */
  muffle(f,hold,back){const g=this.veil.frequency,n=this.c.currentTime;g.cancelScheduledValues(n);g.setTargetAtTime(f,n,.012);g.setTargetAtTime(19000,n+hold,back/3)}
  /** what is waiting to start does not start after all */
  cancel(){if(!this.c)return;const n=this.c.currentTime;for(const v of this.voices)if(v.at>n+.002){try{v.s.stop()}catch{}this.voices.delete(v)}}
  /** stop everything that is still ringing or about to start */
  flush(){if(!this.c)return;const n=this.c.currentTime;for(const v of this.voices){v.a.gain.cancelScheduledValues(n);v.a.gain.setTargetAtTime(0,n,.015);try{v.s.stop(max(n,v.at)+.09)}catch{}}this.voices.clear();for(const b of this.auto)b.set(9);this.auto=[];this.sec=null;this.mus.gain.cancelScheduledValues(n);this.mus.gain.setTargetAtTime(0,n,.03);this.level('kitchen',HUM);this.level('hollow',0);this.level('drone',0,.1);this.level('itch',0,.1);this.level('crowd',0,.2);const d=this.dip.gain;d.cancelScheduledValues(n);d.setTargetAtTime(1,n+.1,.05);this.over=false}

  /* ---------- blades ---------- */
  /** The knife goes round. pan: -1 left to 1 right. big: both knives at once. */
  /** whose song it is */
  voice(id){this.song=SONGS[id]||SONGS.daichi}
  get splitAt(){return this.song.findIndex(s=>s.split)}
  swing(pan=0,big=0){if(!this.ok())return;if(big){if(abs(this.c.currentTime-(this.due||-9))<.35){if(!this.guest)this.strike();return}this.play('swingbig',.66,{rate:vary(1,.06),pan:pan*.3});this.play('steel',.13,{rate:vary(.8,.05),bus:this.far});this.duck(.72,.1,.3);return}
    this.play(any('swing0','swing1','swing2','swing3'),.62,{rate:vary(1.04,.13),pan:pan*.45,bus:this.far});this.play('steel',.2,{rate:vary(1,.12),pan:pan*.45,bus:this.far,t:.05});
    if(!this.mine)this.auto.push({set:this.blade(pan),t:this.c.currentTime+.06,T:[1.13,.76,.70,1.10,.62,.58,.76][this.lv]||.8,go:0})}
  /** A slash on its way. Returns a function for the game to call every frame with how far it has come: 0 at the knife, 1 at the tofu, more once it is past. */
  fly(pan=0,quiet=0){this.mine=true;return this.blade(pan,quiet)}
  blade(pan,quiet){if(!this.ok()||!this.B.air)return()=>{};const c=this.c,s=c.createBufferSource(),f=c.createBiquadFilter(),a=c.createGain(),p=c.createStereoPanner?.(),tone=vary(1,.07),v={s,a,at:0};let off=false;
    s.buffer=this.B.air;s.loop=true;f.type='lowpass';f.frequency.value=600;f.Q.value=.9;a.gain.value=0;s.playbackRate.value=tone;s.connect(f).connect(a);(p?a.connect(p):a).connect(this.near);s.start(c.currentTime,random());this.voices.add(v);s.onended=()=>this.voices.delete(v);
    return k=>{if(off)return;const n=c.currentTime,past=k>1?k-1:0,far=max(0,1-k)*30+2.6,near=pow(2.6/far,1.12)*(past?exp(-past*34):1);
      if(k>=1.15||!this.voices.has(v)){off=true;const by=v.k>.9;if(by)s.playbackRate.setTargetAtTime(tone*.62,n,.03);a.gain.setTargetAtTime(0,n,by?.045:.02);try{s.stop(n+(by?.3:.12))}catch{}return}v.k=k;
      a.gain.setTargetAtTime(near*(quiet?.3:.62),n,.014);f.frequency.setTargetAtTime(520+6200*pow(near,.75),n,.014);
      s.playbackRate.setTargetAtTime(tone*(past?.62+.2*exp(-past*30):.94+.2*k),n,past?.03:.02);          // coming at you it is higher, going away lower
      p?.pan.setTargetAtTime(max(-1,min(1,pan*(.25+.75*near))),n,.02)}}
  /** the waiting red lines all cut at once: no wind-up, the sound starts at its loudest */
  strike(t=0){const n=this.due&&this.many||3;this.due=0;this.play('swingbig',min(1.05,.6+n*.02),{from:.19,rate:vary(1.05,.05),t});this.play('steel',.3,{rate:vary(.9,.05),t});if(n>8)this.play('cutbig',.4,{t});this.duck(n>8?.3:.6,.12,.35)}
  /** a slash goes by at the tofu */
  /** hot steel. k: how much of it */
  hiss(k=1){if(this.ok()){const n=this.c.currentTime;if(n-(this.lastHiss||-1)<.05)return;this.lastHiss=n;this.play('hiss',.34*k,{rate:vary(1,.12)})}}
  /** a breath, and the lamps go out */
  blow(){if(this.ok()){this.play('blow',.8);this.duck(.35,.5,1)}}
  clatter(){if(this.ok())this.play('clatter',.42,{bus:this.far,rate:vary(1,.06)})}
  empty(){if(this.ok())this.play('empty',.3,{rate:vary(1.1,.1)})}
  /** what became of you is on the table */
  bell(){if(!this.ok())return;this.hush(.05);this.play('bell',.5);this.play('odaiko2',.35,{t:.02})}
  /** the block, when somebody is there to hear it */
  eep(){if(this.ok())this.play(any('eep0','eep1'),.34,{rate:vary(1.05,.14)})}
  hup(){if(this.ok())this.play('hup',.5)}
  /** the people behind it. on: they are there; cheer / ooh: they saw that */
  hall(on){this.level('crowd',on?.13:0,on?1.2:.5)}
  cheer(g=.5){if(this.ok())this.play('cheer',g,{rate:vary(1,.05),bus:this.far})}
  ooh(g=.4){if(this.ok()){const n=this.c.currentTime;if(n-(this.lastOoh||-9)<2.4)return;this.lastOoh=n;this.play('ooh',g,{rate:vary(1,.06),bus:this.far})}}
  pass(pan=0,t=0,g=.85){if(!this.ok())return;const b=this.auto.find(b=>!b.go);if(b)b.go=this.c.currentTime;const now=this.c.currentTime;if(!t&&now-(this.lastPass||-1)<.03)return;this.lastPass=now;this.play(any('pass0','pass1','pass2'),g,{rate:vary(1,.09),pan:max(-.8,min(.8,pan)),t})}
  /** the second knife is drawn */
  draw(){if(!this.ok())return;this.play('shing',.62,{pan:.25});this.play('swing1',.4,{t:.12,bus:this.far});this.duck(.6,.25,.4)}
  /** the dicing cage is thrown */
  cage(){if(!this.ok())return;this.play('cage',.42,{bus:this.near,rate:vary(1,.02)})}
  /** red lines are waiting to flash, T seconds from now */
  charge(T=1.05,n=3){if(!this.ok())return;this.due=this.c.currentTime+T;this.many=n;const b=this.B.charge;if(b)this.play('charge',.22+min(.2,n*.012),{rate:b.duration/T})}

  /* ---------- tofu ---------- */
  /** a cut; k = how much was lost, 1.5 being the whole block */
  cut(k=.3){if(!this.ok())return;const now=this.c.currentTime;
    // more than one in the same instant is the end of you: a flurry of quick slices, not one sound piled on another
    if(now-(this.lastCut??-1)<.07){if(!this.diced){this.diced=true;for(let i=0;i<6;i++)this.play(any('cut0','cut1','cut2'),.62-.05*i,{t:.05+i*.047,rate:vary(1.45,.14),pan:(i%2?-1:1)*(.15+.3*random())})}return}
    this.lastCut=now;this.diced=false;const big=k>.24;this.play(any('cut0','cut1','cut2'),.92,{rate:vary(big?.92:1.04,.07)});if(big)this.play('cutbig',min(.8,.3+k*.7),{rate:vary(1,.05)});this.play('steel',.09,{rate:1.5});this.duck(big?.3:.5,.16,.5);this.muffle(big?380:700,big?.2:.12,.45)}
  /** a piece lands on the board; g is loudness, and .5 or more means the last landing, on the hat */
  thud(g=.3){if(!this.ok())return;if(g>=.5){this.land();return}const n=this.c.currentTime;if(n-(this.lastThud||-1)<.035)return;this.lastThud=n;this.play(any('thud0','thud1','thud2'),min(.6,g*1.7),{rate:vary(1.02,.18),pan:(random()-.5)*.5})}
  plop(near=1){if(this.ok()&&near>.02)this.play(any('plop0','plop1'),.42*near,{rate:vary(1.02,.15),pan:-.35})}
  land(){if(!this.ok())return;this.play('land',.7);this.play('pon',.42,{t:.13})}
  /** steel past the ear, and it missed */
  close(){if(!this.ok())return;this.play(any('close0','close1'),.42);this.duck(.6,.1,.35)}

  /* ---------- the big moments ---------- */
  bonk(t=0){if(!this.ok())return;this.hush(.02);this.play('bonk',1.5,{t});this.level('hollow',.12,3)}
  crash(t=0){if(!this.ok())return;this.play('crash',1.75,{t});this.duck(.1,.7,1.1);this.level('kitchen',HUM*.3,.4);this.level('hollow',.3,1.5);this.over=true;if(this.sec&&this.sec.wait)this.enter(this.splitAt,.52)}
  gong(){if(!this.ok())return;this.hush(.03);this.play('gong',1);this.level('hollow',.04,.5);this.level('kitchen',HUM*.2,.5)}

  /* ---------- score ---------- */
  /** music off, quickly; what was already scheduled goes too */
  hush(t){const n=this.c.currentTime;this.mus.gain.cancelScheduledValues(n);this.mus.gain.setTargetAtTime(0,n,t);for(const v of this.voices)if(v.music&&v.at>n){try{v.s.stop()}catch{}this.voices.delete(v)}this.sec=null}
  enter(i,wait=.02,sec=this.song[i]){const n=this.c.currentTime,first=!this.sec;for(const v of this.voices)if(v.music&&v.at>n+.02){try{v.s.stop()}catch{}this.voices.delete(v)}
    this.sec=sec;this.step=0;this.next=n+wait;const m=this.mus.gain;m.cancelScheduledValues(n);m.setTargetAtTime(sec.vol,n,first?.01:.05);this.level('drone',sec.drone||0,first?1.5:.5);this.level('itch',sec.itch||0,1);
    const it=this.beds.itch;if(it){it.s.playbackRate.cancelScheduledValues(n);it.s.playbackRate.setValueAtTime(1,n);if(sec.climb)it.s.playbackRate.linearRampToValueAtTime(sec.climb,n+11)}
    if(sec.mark&&!wait)return;if(sec.mark){this.play('odaiko',.8,{t:wait,music:1,bus:this.mus});if(!sec.split)this.play('clap',.3,{t:wait,music:1,bus:this.mus,pan:.2})}
    if(sec.wait)RISE.forEach((t,k)=>{const g=.12+.42*(k/RISE.length)**1.5;this.play('shime',g,{t,music:1,bus:this.mus,pan:.25});this.play(k%2?'chop2':'chop',g*.9,{t,music:1,bus:this.mus,pan:-.2,rate:1+k*.02})})}
  /** once a frame. d, if given, is how far along the board (0 to 1) */
  tick(lv,playing,d){if(!this.ok())return;if(this.guest)playing=false;const n=this.c.currentTime;this.lv=lv;
    for(let i=this.auto.length-1;i>=0;i--){const b=this.auto[i],k=(n-b.t)/b.T;b.set(b.go?1+(n-b.go)/b.T:max(0,min(.985,k)));if(b.go&&n-b.go>.4||k>2.5){b.set(9);this.auto.splice(i,1)}}
    if(playing){if(!this.playing){this.playing=true;this.sec=null}const want=this.song[lv=min(lv,this.song.length-1)];if(this.sec!==want&&!(this.sec&&this.sec.was==lv))this.begin(lv);if(this.sec&&this.sec.wait&&n>this.next+1.6)this.enter(lv,.02)}
    else if(this.playing){this.playing=false;if(this.sec){this.hush(.12);this.level('drone',0,.4);this.level('itch',0,.4)}}
    const s=this.sec;if(!s||s.wait)return;const dt=60/s.bpm/4;if(this.next<n-.06){const k=Math.ceil((n-this.next)/dt);this.step+=k;this.next+=k*dt}
    // the last stretch: everything tightens into a roll
    const roll=playing&&d>.955;while(this.next<n+.2){this.beat(s,this.step,max(0,this.next-n),roll);this.step++;this.next+=dt}}
  begin(lv){const s=this.song[lv];if(s.split&&!this.over)this.enter(lv,.02,{...s,wait:1,was:lv,vol:.9,drone:.2,itch:.35});else this.enter(lv)}
  beat(s,k,t,roll){for(const p in KIT){const line=s[p];if(!line)continue;const ch=line[k%line.length];if(ch=='.')continue;const[load,g,pan,soft]=KIT[p],o={t:max(0,t+(random()-.5)*.008),pan,music:1,bus:this.mus};
      if(load=='string'||load=='koto'){const f=NOTE[ch];if(!f)continue;let best=null;for(const q of load=='string'?'daDG1':'DA15'){const r=f/NOTE[q];if(!best||abs(Math.log2(r))<abs(Math.log2(best[1])))best=[q,r]}o.rate=best[1];this.play((load=='string'?'shami_':'koto_')+best[0],vary(g,.08)*(k%4?.82:1),o)}
      else if(load=='flute')this.play(ch=='F'?'flute':'flute2',g,o);else{const v=VEL[ch];o.rate=vary(1,.012);this.play(v<.6&&soft||load,vary(g*v,.07),o)}}
    if(roll){this.play('shime',.16+.02*(k%4==0),{t,pan:.25,music:1,bus:this.mus});this.play('shime2',.13,{t:t+30/s.bpm/4,pan:.25,music:1,bus:this.mus});if(k%2==0)this.play('nagado',.26,{t,pan:-.2,music:1,bus:this.mus})}}

  /* ---------- asked for by the interface ---------- */
  cues={
    flush(){this.flush()},
    clap(){this.play('clap',.5)},
    tap(){this.play('block',.22,{rate:1.25})},
    /** the marker comes to a button, a wooden button is pressed, the tofu button is cut. The last is not to be stopped by what it starts */
    tick(){this.play('chop2',.05,{rate:vary(2.1,.05)})},
    knock(){this.play('chop2',.34,{rate:vary(1.45,.05)});this.play('block',.05,{rate:.8})},
    slice(){for(const v of[this.play('cut1',.5,{rate:vary(1.1,.05)}),this.play('chop',.42,{rate:1.12,t:.075}),this.play('thud1',.22,{rate:1.2,t:.2})])if(v)this.voices.delete(v)},
    /** results open */
    ending(win){this.won=win;if(!this.ok())return;this.flush();this.level('kitchen',win?HUM*.5:HUM*1.4,1.5);this.level('hollow',win?.1:0,2);if(win)this.play('odaiko2',.5,{t:.05})},
    /** the number is counting; q runs 0 to 1 */
    count(q){const up='DifAH1jk5l6',n=up[min(10,q*11|0)];if(this.won&&!this.guest)this.string('koto',n,.3);else this.play('block',.16,{rate:1.15-.4*q})},
    dice(n){for(let i=0;i<min(12,n);i++)this.play(any('thud0','thud1','thud2'),.2+.16*random(),{t:.16+i*.03+random()*.03,rate:1.3+random()*.7,pan:(random()-.5)*.7})},
    /** the seal comes down, and with it the last chord */
    stamp(win){if(!this.ok())return;this.play('stamp',.85);if(this.guest)return;if(win){for(const[n,g,t]of[['D',.5,.0],['A',.42,.02],['1',.44,.045],['k',.34,.07]])this.string('koto',n,g,t);this.string('string','d',.4,0);this.play('pon',.42,{t:.24});this.play('clap',.22,{t:.62});this.enter(0,1.35,CODA)}
      else{[['A',.0],['G',.34],['E',.72],['D',1.2]].forEach(([n,t])=>this.string('koto',n,.32,t+.3));this.string('string','d',.26,1.5);this.play('odaiko2',.5,{t:1.5})}}};
  string(kind,ch,g,t=0){const f=NOTE[ch];let b=null;for(const q of kind=='string'?'daDG1':'DA15'){const r=f/NOTE[q];if(!b||abs(Math.log2(r))<abs(Math.log2(b[1])))b=[q,r]}return this.play((kind=='string'?'shami_':'koto_')+b[0],g,{rate:b[1],t})}
}
