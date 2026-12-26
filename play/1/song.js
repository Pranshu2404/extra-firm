// A fight written to music. The piece is the game's own, "Julienned" (music/julienned.mp3), written for this fight bar by bar and played by the free (CC0)
// orchestra recordings of Versilian Studios, VSCO 2 CE and VCSL, with a synthetic choir. At the end of the file: what plays on the title and while a chef is being chosen.
const {abs,min,max,floor}=Math;

/** 116 beats a minute from first to last, four to a bar. bar(k,e): start of bar k plus e half beats, in seconds of the song */
export const BPM=116, BEAT=60/BPM, HALF=BEAT/2, T0=.305;
export const bar=(k,e=0)=>T0+(2+4*k)*BEAT+e*HALF;
/** the turning points, by bar */
export const SEC={motif:3,pulse:11,breath:19,heavy:23,dip:39,hush:42,drop:43,end:59,blow:61};

// earlier versions could keep a music file of the player's own in the browser. That is over: whatever is still there is deleted
try{indexedDB.deleteDatabase('extrafirm')}catch{}

/* ---------- fetching it ---------- */
/** Every browser cuts a slightly different bit off the front of an MP3. So ours begin with a mark, 20 ms in and never heard: from there on everything is exact */
const mark=b=>{const x=b.getChannelData(0),n=min(x.length,floor(.09*b.sampleRate));let k=0;for(let i=1;i<n;i++)if(abs(x[i])>abs(x[k]))k=i;return k/b.sampleRate-.02};
const bytes=async(u,n=3)=>{for(let i=1;;i++)try{const r=await fetch(u);if(!r.ok)throw new Error(r.status);return await r.arrayBuffer()}catch(e){if(i>=n)throw e;await new Promise(k=>setTimeout(k,600*i))}};

/* ---------- playing it, and telling the time by it ---------- */
export class Song{
  /** snd: the mixing desk (audio.js) */
  constructor(snd){this.snd=snd;this.b=null;this.late=0;this.g0=.76;this.src=null;this.t=0;this.on=false;this.mute=false;this.stuck=0;this.rest=0}
  get ready(){return!!this.b}
  /** fetch and unpack it; it starts a tenth of a second into the file */
  load(){return this.job??=this.get().finally(()=>this.job=null)}
  async get(){if(this.b)return;const c=this.snd.deck();if(!c)throw new Error('This browser cannot play sound.');const b=await c.decodeAudioData(await bytes('music/julienned.mp3'));this.late=mark(b)+.10;this.b=b}
  /** start so that second t of the song is heard first; t may lie before the beginning. g: how loud, fade: seconds to get there */
  play(t,g=this.g0,fade=.012){this.stop(.03);this.t=t-.06;this.on=true;this.stuck=0;const c=this.snd.c;this.mute=!(c&&this.b&&this.snd.on);if(this.mute){this.t=t;return}const s=c.createBufferSource(),a=c.createGain(),at=c.currentTime+.06,off=t+this.late;s.buffer=this.b;
    a.gain.setValueAtTime(0,at);a.gain.linearRampToValueAtTime(g,at+fade);s.connect(a).connect(this.snd.out);s.start(at+max(0,-off),max(0,off));this.src={s,a,at,t,g,k:1};this.fresh=true;this.was=-1}
  /** how long a sound takes from the desk to the ear */
  get lag(){const c=this.snd.c,l=c?.outputLatency||0;return l>0&&l<.6?l:(c?.baseLatency||.01)+.012}
  /** the second of the song that is reaching the ear right now */
  heard(){const c=this.snd.c,s=this.src;return s&&c?s.t+(c.currentTime-s.at)*s.k-this.lag*s.k:null}
  /** seconds from now at which a sound has to start to be heard together with second t of the song */
  when(t){const c=this.snd.c,s=this.src;return s&&c&&!this.mute?s.at+(t-s.t)/s.k-c.currentTime:max(0,t-this.t)}
  /* on the chef's side of an online match the song is not the clock: it follows the other side's, a little faster or slower than written (never as much as anybody
     can hear), and jumps only after a break */
  lead(t){this.stop(.03);this.t=t;this.on=true;this.mute=true;this.led=null;this.off=0}
  follow(t){if(!this.on)return;const was=this.led;this.led=this.t=t;const c=this.snd.c;if(!this.snd.on){this.quiet();return}if(!c||!this.b||this.snd.held)return;const s=this.src;
    if(!s){if(was!=null&&t>was+.001){this.play(t+.06+this.lag,undefined,.35);this.led=this.t=t}return}
    const e=this.heard()-t;if(c.currentTime<s.at+.15)return;if(abs(e)>.16){if(++this.off>12){this.off=0;this.play(t+.06+this.lag,undefined,.06);this.led=this.t=t}return}this.off=0;
    const k=abs(e)<.008?1:1-max(-.012,min(.012,e*.35));if(abs(k-s.k)>.0015){const n=c.currentTime;s.t+=(n-s.at)*s.k;s.at=n;s.k=k;s.s.playbackRate.setValueAtTime(k,n)}}
  /** move on by rdt seconds of real time, held to the song. The audio clock ticks in lumps, so it only leans on the smooth one */
  tick(rdt){if(!this.mute&&!this.snd.on)this.quiet();const now=this.mute?null:this.heard();if(now===null){this.t+=rdt;return this.t}
    // a sound card that has gone away must not stop the world
    if(now===this.was){this.stuck+=rdt;if(this.stuck>1.6){this.quiet();return this.t}}else{this.was=now;this.stuck=0}
    // a long frame is taken in several steps: this one is `rest` seconds before the end of it
    const h=now-this.rest;
    const e=h-(this.t+rdt);if(this.fresh||abs(e)>.09){this.t=max(this.t,h);if(h>this.src.t)this.fresh=false}else this.t+=max(0,rdt+e*min(1,rdt*5));return this.t}
  /** no sound any more, but the fight goes on in time */
  quiet(){const s=this.src;this.src=null;this.mute=true;if(s)try{s.s.stop()}catch{}}
  /** let it fall back behind a wall */
  sink(v=.16,t=.8){const s=this.src,c=this.snd.c;if(!s||!c)return;const n=c.currentTime;s.a.gain.cancelScheduledValues(n);s.a.gain.setTargetAtTime(v,n,t/3)}
  stop(t=.05){const s=this.src,c=this.snd.c;this.src=null;this.on=false;if(!s||!c)return;const n=c.currentTime;s.a.gain.cancelScheduledValues(n);s.a.gain.setTargetAtTime(0,n,t/3);try{s.s.stop(n+t*2+.05)}catch{}}
}

/* ---------- while nobody is fighting ---------- */
/** The title and the choosing: a round of sixteen bars that goes on for ever without a seam. No browser lets a page make a sound before it has been touched, so it begins with the first touch or key */
export class Lobby{
  constructor(snd){this.snd=snd;this.on=false;this.raw=null;this.b=null;this.now=null;bytes('music/menu.mp3').then(a=>{this.raw=a;this.ready();this.start()},()=>{})}
  /** unpacked before anybody asks for it, on a desk that is never heard: when the sound comes on, the music is there at once and not after everything else that is still being made ready */
  ready(){const A=window.OfflineAudioContext||window.webkitOfflineAudioContext,r=this.raw;if(!A||!r||this.b)return;this.raw=null;new A(2,4800,48000).decodeAudioData(r.slice(0)).then(b=>{this.b=b;this.start()},()=>{this.raw=r})}
  /** called every frame: is anybody on the title or choosing? */
  want(v,t=.5){if(v!=this.on){this.on=v;if(!v)this.end(t)}if(v&&!this.now)this.start()}
  start(){const S=this.snd,c=S.c;if(!this.on||this.now||!c||!S.ok())return;const a=c.createGain(),n=c.currentTime;a.gain.setValueAtTime(0,n);a.connect(S.out);
    if(!this.b){if(this.raw){const r=this.raw;this.raw=null;c.decodeAudioData(r).then(b=>{this.b=b},()=>{})}return}
    const s=c.createBufferSource(),t=mark(this.b)+.5;s.buffer=this.b;s.loop=true;s.loopStart=t;s.loopEnd=t+33.1034583;s.connect(a);a.gain.linearRampToValueAtTime(.86,n+.12);s.start(n+.05,t);this.now={s,a}}
  end(t){const w=this.now,c=this.snd.c;this.now=null;if(!w)return;const n=c.currentTime;w.a.gain.cancelScheduledValues(n);w.a.gain.setTargetAtTime(0,n,t/3);try{w.s.stop(n+t*2)}catch{}}
}
