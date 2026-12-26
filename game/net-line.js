// The line between two friends: a WebSocket to the room server (server/worker.js of the web version). What one of them says the other one hears, in the
// same order. If the connection breaks it is picked up again, and the seat in the room is kept.
const LETTERS='ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // nothing that looks like something else
/** a new room: five letters that are easy to read out */
export const newCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(5)),b=>LETTERS[b%LETTERS.length]).join('');
/** a code as somebody typed it, or as it came in a link */
export const tidy=s=>{const m=String(s||'').toUpperCase().match(/(?:ROOM=|\/R\/)([A-Z0-9]{4,8})/);return m?m[1]:String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8)};
/** who this is, for as long as the tab is open: whoever reloads the page gets their own seat back */
const whoami=()=>{const n=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>b.toString(36).padStart(2,'0')).join('');try{return sessionStorage.getItem('extrafirm.me')||(i=>(sessionStorage.setItem('extrafirm.me',i),i))(n())}catch{return n()}};

const BEAT=9000, DEAD=15000; // ms: a sign of life this often; nothing heard for that long means the line is dead
export class Line{
  /** on: here(n) we are in, and so are n others; came(); left(); full(); twice() the room was opened in another tab; heard(message); lost() */
  constructor(on){this.on=on;this.code='';this.w=null;this.me=whoami();this.n=0;this.last=0;
    addEventListener('online',()=>this.look());document.addEventListener('visibilitychange',()=>{if(!document.hidden)this.look()});addEventListener('pagehide',()=>{const w=this.w;if(w){this.drop();if(this.code)this.again()}});addEventListener('pageshow',()=>this.look());
    setInterval(()=>this.beat(),3000)}
  get open(){return this.w?.readyState==1&&this.in}
  join(code){this.leave();this.code=code;this.n=0;this.dial()}
  /** hang up for good */
  leave(){this.code='';clearTimeout(this.t);this.drop()}
  drop(){const w=this.w;this.w=null;this.in=false;if(w){w.onopen=w.onmessage=w.onclose=w.onerror=null;try{w.close(1000)}catch{}}}
  dial(){clearTimeout(this.t);this.drop();if(!this.code)return;let w;try{w=this.w=new WebSocket(`${location.protocol=='http:'?'ws':'wss'}://${location.host}/room/${this.code}?me=${this.me}`)}catch{this.again();return}
    this.last=performance.now();w.onmessage=e=>{if(w!==this.w)return;this.last=performance.now();this.take(e.data)};w.onclose=e=>{if(w!==this.w)return;this.w=null;const was=this.in;this.in=false;if(e.code==4001){this.code='';this.on.twice();return}if(was)this.on.lost();this.again()}}
  /** and again, a little later every time */
  again(){clearTimeout(this.t);this.t=setTimeout(()=>this.dial(),[200,500,1000,2000,3000][Math.min(4,this.n++)]);if(this.n==3)this.on.lost()}
  take(m){if(m=='!')return;if(m[0]=='#'){if(m.startsWith('#in')){this.in=true;this.n=0;this.on.here(+m.slice(4)||0)}else if(m=='#came')this.on.came();else if(m=='#left')this.on.left();else if(m=='#full'){this.leave();this.on.full()}return}
    let o;try{o=JSON.parse(m)}catch{return}this.on.heard(o)}
  say(o){if(this.w?.readyState==1)this.w.send(JSON.stringify(o))}
  beat(){const w=this.w,n=performance.now();if(!w)return;if(n-this.last>DEAD){const was=this.in;this.drop();if(was)this.on.lost();this.dial();return}if(w.readyState==1&&n-(this.sent||0)>BEAT){this.sent=n;w.send('?')}}
  /** somebody has come back to the page, or to the internet: is the line still good? */
  look(){if(!this.code)return;const w=this.w;if(!w||w.readyState>1){this.n=0;this.dial();return}if(w.readyState==1){this.last=Math.max(this.last,performance.now()-DEAD+3500);this.sent=performance.now();try{w.send('?')}catch{}}}
}
