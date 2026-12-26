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
