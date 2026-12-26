// Keeps the game smooth: measures what the graphics card really needs for a picture where the browser can say so, and the time
// between pictures where it cannot, and trades sharpness for speed. A level picked by hand is the most the game will use, not
// a promise to use it on a card that cannot keep up. Settles on the title and the select screen; during a run it only steps
// down, and only at a moment when no slash is near. The gate keeps finished pictures from queueing up behind the hand.
const {min,max,ceil,floor}=Math;

/** the ladder, best first: [quality level, resolution scale, rough cost of a picture, only when that level was asked for by hand] */
export const LADDER=[[2,1,1],[2,.85,.74],[2,.72,.55],[2,.6,.41,1],[1,1,.40],[1,.82,.29],[0,1,.16],[0,.8,.11],[0,.62,.075]];

/** Which chip draws the page. small: the one built into the processor; soft: none at all, the processor does it by itself */
export function card(gl){
  let n='';try{const x=gl.getExtension('WEBGL_debug_renderer_info');n=String((x&&gl.getParameter(x.UNMASKED_RENDERER_WEBGL))||gl.getParameter(gl.RENDERER)||'')}catch{}
  const soft=/swiftshader|llvmpipe|softpipe|software|basic render/i.test(n),big=/nvidia|geforce|quadro|\brtx|\bgtx|radeon(\(tm\))? (rx|pro|hd [5-8]\d{3}\b)|\barc\b|apple/i.test(n);
  const small=!soft&&!big&&/intel|\buhd\b|iris|radeon|vega|mali|adreno|powervr|videocore/i.test(n);
  let name=n.replace(/^ANGLE \([^,]*, */,'').replace(/^ANGLE Metal Renderer: */,'').replace(/ *(\(0x|Direct3D|OpenGL|vs_\d|, ).*$/,'').replace(/\((R|TM)\)/gi,'').replace(/\)+$/,'').replace(/\s+/g,' ').trim();if(/webkit webgl|^webgl/i.test(name))name='';
  return{name,small,soft,raw:n}}

/** Time the card spends on a frame, in ms. Answers arrive a few frames late; null while nothing is known. */
export class GpuClock{
  constructor(gl){this.gl=gl;this.x=gl.getExtension('EXT_disjoint_timer_query_webgl2');this.free=[];this.wait=[];this.ms=null}
  begin(){if(!this.x||this.wait.length>5)return;const q=this.free.pop()||this.gl.createQuery();this.gl.beginQuery(this.x.TIME_ELAPSED_EXT,q);this.q=q}
  end(){if(!this.q)return;this.gl.endQuery(this.x.TIME_ELAPSED_EXT);this.wait.push(this.q);this.q=null}
  /** the newest finished measurement since the last call, or null */
  poll(){if(!this.x)return null;const g=this.gl;let r=null;if(g.getParameter(this.x.GPU_DISJOINT_EXT)){this.free.push(...this.wait);this.wait=[];return null}
    while(this.wait.length&&g.getQueryParameter(this.wait[0],g.QUERY_RESULT_AVAILABLE)){const q=this.wait.shift();r=g.getQueryParameter(q,g.QUERY_RESULT)/1e6;this.free.push(q)}return r>0&&r<900?(this.ms=r):null}
  lost(){this.free=[];this.wait=[];this.q=null}
}
/** At most two pictures on their way at any time. Without this a busy card shows what the hand did three or four frames ago. */
export class Gate{
  constructor(gl){this.gl=gl;this.l=[]}
  /** true when there is room for another picture */
  open(){const g=this.gl;while(this.l.length&&g.getSyncParameter(this.l[0],g.SYNC_STATUS)==g.SIGNALED)g.deleteSync(this.l.shift());if(this.l.length<2){this.n=0;return true}if(++this.n>12){this.lost();return true}return false}
  sent(){const g=this.gl,s=g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE,0);if(s){this.l.push(s);g.flush()}}
  lost(){this.l=[];this.n=0}
}

export class Quality{
  /** set(level, scale) applies a rung */
  constructor(set){this.set=set;this.i=0;this.top=0;this.hand=false;this.locked=false;this.hz=16.7;this.every=1;this.limit=false;this.seen=[];this.was=0;this.tk=0;this.clear(20)}
  /** every refresh of the screen, also the ones no picture is made for: now is the browser's clock */
  tick(now){const d=now-this.was;this.was=now;if(!(d>3&&d<60))return;const a=this.seen;a.push(d);if(a.length>48)a.shift();if(a.length>9&&!(++this.tk%6)){const b=[...a].sort((x,y)=>x-y);this.hz=b[b.length*.25|0]}}
  clear(skip=8){this.skip=skip;this.n=0;this.sum=0;this.good=0;this.g=[];this.hot=0;this.bad=0}
  /** choice: 'auto' or the best level it may use; start: where to begin when it is left to us; down: how many rungs below the very top to begin on a weak card */
  choose(choice,start=2,down=0){this.hand=choice!=='auto';this.tried=null;this.i=max(0,LADDER.findIndex(r=>r[0]==(this.hand?+choice:start)));this.top=this.hand?this.i:0;if(this.hand&&!this.i)this.i=down;this.locked=false;this.every=1;this.set(...LADDER[this.i]);this.clear(20)}
  /** call when the title screen comes back, so a phone that got hot can settle again */
  reopen(){this.locked=false;this.tried=null;this.clear(12)}
  /** something else is keeping the card busy just now: do not judge by the next few pictures */
  rest(){this.skip=max(this.skip,6)}
  lock(){this.pace();this.locked=true;this.clear(20)}
  /** may this rung be used? The last sharp-but-coarse one only where somebody asked for that level */
  ok(i){return i>=this.top&&(!LADDER[i][3]||this.hand&&this.top==0)}
  go(i){i=max(this.top,min(LADDER.length-1,i));while(i<LADDER.length-1&&!this.ok(i))i++;if(i===this.i)return false;this.i=i;this.set(...LADDER[i]);this.clear(10);return true}
  /** On a fast screen (120 refreshes a second and more) a picture for every second or third one is enough, 56 to 110 a second, as long as they come evenly */
  get step(){return max(1,floor(17.9/this.hz))}
  /** the time one picture may take */
  get slot(){return this.hz*this.step}
  /** what a frame may cost: well under the time between two pictures, so the hand is never waiting for the card. limit: never more pictures than that, which
   *  keeps the card cool and the fan quiet; a card that is not hurried also runs slower by itself, so it is allowed a little more time */
  get budget(){return min(10.5,this.slot*(this.limit?.72:.62))}
  /** the best rung that should fit, judging by what this one costs */
  fit(ms){const c=LADDER[this.i][2],b=this.budget;
    // a fast screen: keep up with every refresh if that takes only a little sharpness
    if(!this.limit&&this.step>1)for(let i=this.top;i<LADDER.length;i++)if(LADDER[i][0]>=(this.hand?LADDER[this.top][0]:1)&&LADDER[i][1]>=.72&&this.ok(i)&&ms*LADDER[i][2]/c<this.hz*.78)return i;
    for(let i=this.top;i<LADDER.length;i++)if(this.ok(i)&&ms*LADDER[i][2]/c<b*.94)return i;return LADDER.length-1}
  mid(){const a=[...this.g].sort((x,y)=>x-y);return a[a.length*.6|0]}
  /** on a fast screen: one picture for every refresh if the card has time for that, or for every second or third */
  pace(ms=this.g.length>5?this.mid():this.n>20&&this.sum/this.n>this.hz*1.2?this.sum/this.n:0){if(this.limit)this.every=this.step;else if(ms)this.every=max(1,min(this.step,ceil(ms/(this.hz*.80))))}
  /** ms: time since the last frame; gpu: what the card needed for a recent one, or null; calm: nothing would be hurt by a hitch right now; running: a run is on */
  frame(ms,calm,running,gpu=null){if(!(ms>0)||ms>1000)return;if(this.skip>0){this.skip--;return}
    this.n++;this.sum+=ms;const last=LADDER.length-1;if(gpu!=null){this.g.push(gpu);if(this.g.length>24)this.g.shift()}
    if(!running){if(this.locked)return;
      if(this.g.length>=12){const m=this.mid(),j=this.fit(m);if(j>this.i||j<this.i&&m<this.budget*.55){if(this.tried?.has(j)&&j<this.i){this.lock();return}(this.tried??=new Set()).add(this.i);if(!this.go(j))this.lock()}else this.lock();return}
      if(this.n<24&&this.sum<900||this.g.length)return;const a=this.sum/this.n,s=this.slot;
      if(a>s*1.22&&this.i<last)this.go(this.i+(a>s*4.2?4:a>s*2.2?2:1));else if(++this.good>2)this.lock();else{this.n=this.sum=0}return}
    // in a run: the card over its budget for most of a second, or two bad seconds in a row, then wait for a quiet moment
    if(gpu!=null)this.hot=max(0,this.hot+(gpu>this.budget*1.35?1:-1.5));
    if(this.sum>1000){const a=this.sum/this.n;this.bad=a>max(27,this.slot*1.6)?this.bad+1:0;if(this.g.length>5)this.pace();this.n=this.sum=0}
    if(calm&&this.i<last&&(this.hot>30||this.bad>1))this.go(this.hot>30?max(this.i+1,this.fit(this.mid())):this.i+1)}
}

/* ---------- phones and tablets ----------
   Only the number of pixels gives way there, never what is in the picture, and never so far that it falls into blocks. Their browsers do not say how long the chip
   worked on a picture, so the time between pictures has to do: keep the full pace with as many pixels as it takes; where even the fewest are too many, half the
   pace, evenly, and a sharp picture. Tried out on the title and the select screen; during a run it only steps down, at a quiet moment. */
/** millions of pixels, best first. A phone screen has about a quarter of a million points: .72 are 1.75 pixels for each of them, .40 are 1.3 */
export const SHARP=[5.2,4.2,3.4,2.7,2.1,1.65,1.25,.95,.72,.53,.40];
/** how fast the chip is by its name, measured in Mali-G76 MC4 (a phone of 2020 for little money) */
export function power(n){let m;if(/apple/i.test(n))return 6;if(/immortalis/i.test(n))return 8;if(/xclipse/i.test(n))return 5;if(/tegra|nvidia/i.test(n))return 3;
  if(m=n.match(/adreno[^0-9]*(\d{3})/i)){const a=+m[1];for(const[k,v]of[[800,11],[740,9],[730,7],[720,3.5],[710,2],[700,1.4],[680,5],[660,5.5],[650,4.5],[640,3.2],[630,2.4],[620,1.3],[618,1],[610,.55],[600,.6],[540,1.7],[530,1.3],[512,.6]])if(a>=k)return v;return .35}
  if(m=n.match(/mali-g(\d+)[^0-9]*(\d+)?/i)){const g=+m[1],v={31:.12,51:.11,52:.26,57:.34,68:.36,71:.12,72:.15,76:.25,77:.34,78:.36,310:.3,510:.4,610:.5,615:.55,620:.55,710:.5,715:.6,720:.65,725:.7}[g]??(g>99?.5:.25);return v*(+m[2]||(g==52||g==57||g==31||g>300?2:4))}
  if(/mali|powervr|ge8|videocore|vivante/i.test(n))return .25;return 1}
export class Sharp extends Quality{
  constructor(set){super(set);this.power=1;this.half=false;this.fail=new Set();this.l=[];this.last=SHARP.length-1}
  /** the most pixels worth drawing: 2.6 for every point, or as many as the screen has */
  most(k){const p=innerWidth*innerHeight,d=min(devicePixelRatio||1,k);let i=SHARP.findIndex(m=>m<=p*d*d/1e6*1.04);return i<0?this.last:max(0,i-(i>0&&SHARP[i]<p*d*d/1e6*.8?1:0))}
  choose(choice){this.hand=choice!=='auto';const k=this.hand?[1.3,1.75,2.6][+choice]:2.6;this.top=this.most(k);this.half=false;this.fail.clear();this.edge=false;const want=.76*this.power**.8*(this.hand&&+choice==2?1.45:1);let i=SHARP.findIndex(m=>m<=want);if(i<0)i=this.last;
    this.i=max(this.top,i);this.locked=false;this.was_=0;this.set(SHARP[this.i]);this.clear(20)}
  clear(skip=8){super.clear(skip);this.l=[]}
  reopen(){if(this.edge){this.edge=false;this.i=max(this.top,this.i-1);this.set(SHARP[this.i])}this.locked=false;this.was_=0;this.clear(12)}
  /** a run asks for more than the title does: if one step more was too much there, begin one step lower */
  lock(){if(this.fail.has(this.i-1)&&this.i<this.last&&!this.edge&&!this.half){this.edge=true;this.i++;this.set(SHARP[this.i])}this.locked=true;this.clear(20)}
  settle(){this.locked=true;this.clear(20)}
  ok(){return true}
  go(i){i=max(this.top,min(this.last,i));if(i===this.i)return false;this.i=i;this.set(SHARP[i]);this.clear(10);return true}
  get step(){return max(1,floor(17.9/this.hz))*(this.half?2:1)}
  get every(){return this.step}set every(v){}
  get slot(){return max(this.hz*this.step,16.7)}
  pace(){}
  frame(ms,calm,running){if(!(ms>0)||ms>1000)return;if(this.skip>0){this.skip--;return}const T=this.slot,L=this.l;L.push(ms);this.sum+=ms;
    if(!running){if(this.locked)return;if(L.length<34&&this.sum<1100)return;
      // two hitches do not count: something may have been loading
      const b=[...L].sort((x,y)=>x-y);b.length=max(4,b.length-2);const a=b.reduce((x,y)=>x+y)/b.length,was=this.was_;this.was_=0;
      if(a<T*1.09){if(this.i>this.top&&!this.fail.has(this.i-1))this.go(this.i-1);else this.settle();return}
      this.fail.add(this.i);
      if(was&&a>was*.88&&this.i>this.top){this.fail.add(this.i-1);this.go(this.i-1);this.settle();return} // fewer pixels did not help: something else holds it back
      if(this.i<this.last){this.was_=a;this.go(this.i+(a>T*2.4?3:a>T*1.6?2:1));return}
      if(!this.half&&a>T*1.35){this.half=true;this.fail.clear();this.go(this.i-1);this.clear(12);return}
      this.settle();return}
    if(this.sum>1000){const a=this.sum/L.length;this.bad=a>max(23,T*1.38)?this.bad+1:0;this.sum=0;this.l=[]}
    if(calm&&this.bad>1){this.fail.add(this.i);this.bad=0;if(this.i<this.last)this.go(this.i+1);else if(!this.half){this.half=true;this.go(this.i-1);this.clear(10)}}}
}
