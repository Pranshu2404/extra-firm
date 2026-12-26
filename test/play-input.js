// Hands: relative drag for touch (the finger can rest anywhere, never over the block), absolute for a mouse, keys, gamepad.
const {min,max,abs,exp,hypot}=Math, clamp=(v,a,b)=>min(b,max(a,v));

export class Input{
  /** g: {active(): the run is moving, on(): a run is on, even if paused, perPixel(), camX(), tap(), pause()}  S: the block state whose tx we steer */
  constructor(S,g){this.S=S;this.g=g;this.touch=new Map();this.lead=null;this.mouse=null;this.grip=0;this.k={l:0,r:0};this.kt=0;this.dir=0;this.kn=0;this.pad=0;
    const on=(t,f,o)=>addEventListener(t,f,o),ui=e=>e.target?.closest?.('button,select,input,a,[role=button]');
    on('pointerdown',e=>{if(ui(e))return;if(!g.on()){g.tap(e);return}if(g.other?.(e))return;if(e.pointerType=='mouse'){this.hold(e.clientX);return}
      // a finger put down during the countdown already has hold of the block
      // the newest finger steers; when it lifts, an older one takes over without a jump, because only movement counts
      this.touch.set(e.pointerId,{x:e.clientX,t:e.timeStamp});this.lead=e.pointerId});
    on('pointermove',e=>{if(!g.on())return;if(e.pointerType=='mouse'&&g.other?.(e))return;if(e.pointerType=='mouse'){this.hold(e.clientX);return}const p=this.touch.get(e.pointerId);if(!p)return;
      const dx=e.clientX-p.x,dt=max(4,e.timeStamp-p.t);p.x=e.clientX;p.t=e.timeStamp;if(e.pointerId!==this.lead||!g.active())return;S.drive=null;
      // slow drags are precise, flicks reach across the board; the scale follows the thumb, not the screen size
      const v=abs(dx)/dt,s=innerWidth/clamp(innerWidth,300,430),gain=(1.22+.75*clamp((v-.25)/1.1,0,1))*(e.pointerType=='touch'?s:1);S.tx+=dx*g.perPixel()*gain},{passive:true});
    const up=e=>{if(this.touch.delete(e.pointerId)&&this.lead===e.pointerId){this.lead=[...this.touch.keys()].pop()??null}};on('pointerup',up);on('pointercancel',up);
    on('keydown',e=>{const k=e.key.toLowerCase();if(k=='arrowleft'||k=='a'){if(!this.k.l)this.k.l=++this.kn}else if(k=='arrowright'||k=='d'){if(!this.k.r)this.k.r=++this.kn}else if(k=='escape'||k=='p'){if(!e.repeat){if(g.on())g.pause();else if(k=='escape')g.tap(e)}return}else{if((k==' '||k=='enter')&&!e.repeat&&!ui(e)&&!g.on())g.tap(e);return}
      if(g.on())this.mouse=null;if(k.startsWith('arrow')&&!ui(e))e.preventDefault()});
    on('keyup',e=>{const k=e.key.toLowerCase();if(k=='arrowleft'||k=='a')this.k.l=0;if(k=='arrowright'||k=='d')this.k.r=0});
    on('blur',()=>this.release());document.addEventListener('contextmenu',e=>{if(!e.target?.closest?.('input,textarea'))e.preventDefault()})}
  release(){this.k.l=this.k.r=0;this.dir=0;if(this.S.drive)this.S.drive=0;this.touch.clear();this.lead=null}
  reset(){this.release();this.S.drive=null;this.mouse=null;this.grip=0;this.kt=0;this.S.slid=0}
  hold(x){this.mouse=x}
  /** Turn what the hands are doing into S.tx. rdt is real time: hands do not slow down in slow motion. */
  step(rdt){const S=this.S,g=this.g;
    // a cut or a tip moves the block's middle; the mouse keeps hold of the same spot and the offset melts away while it moves
    this.grip+=S.slid;S.slid=0;
    const d=this.k.r>this.k.l?1:this.k.l>this.k.r?-1:0;let a=0;if(navigator.getGamepads&&(this.pad>0||(this.poll=(this.poll||0)+1)%30==0)){for(const p of navigator.getGamepads())if(p){this.pad=1;const x=p.axes[0]||0;a=(p.buttons[15]?.pressed?1:0)-(p.buttons[14]?.pressed?1:0)||(abs(x)>.18?x:0);break}}
    // a key moves the block at once and at nearly full speed; holding it a moment longer adds the rest. A tap is a small, exact step.
    const dir=d||a;if(dir){const g=Math.sign(dir);if(this.dir!==g){this.dir=g;this.kt=0}this.kt+=rdt;this.mouse=null;S.drive=dir*(7.6+3.6*min(1,this.kt/.18))}
    else if(this.dir){this.dir=0;this.kt=0;if(S.drive)S.drive=0}
    else if(this.mouse!==null){S.drive=null;const w=(this.mouse-innerWidth/2)*g.perPixel()+g.camX();if(this.last!==undefined)this.grip*=exp(-min(.5,abs(w-this.last)*1.1));this.last=w;if(abs(this.grip)<.004)this.grip=0;S.tx=w+this.grip}}
}
