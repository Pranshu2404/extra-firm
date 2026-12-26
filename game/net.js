// Two friends, two screens. A room holds two people: one is the tofu, the other one the chef.
// The match is worked out on the tofu's side, so that dodging is as quick as when playing alone; the chef's side plays the same match a moment later
// (net-reel.js) and sends its cuts. They meet through the room server (server/worker.js); a match goes straight from one computer to the other where that is
// possible (net-direct.js), and through the server otherwise. All this exists only where the page says that there are rooms.
import {Line,newCode,tidy} from './net-line.js';
import {Direct} from './net-direct.js';
import {Reel,pack,unpack} from './net-reel.js';
import {stance,brief,MOST} from './atk-duel.js';
import {outline} from './play-block.js';
import {bounds} from './play-poly.js';
import {ORDER} from './cast-info.js';
const {min,max}=Math,now=()=>performance.now()/1000,other=s=>s=='tofu'?'chef':'tofu';
/** goes up whenever two versions of the game would no longer understand each other */
const VERSION=1;
/** is there a room server behind this page? */
export const rooms=()=>!!document.querySelector('meta[name=rooms]');
/** the room in the address of the page, when it was opened by a link */
export const invited=()=>{try{const c=tidy(new URLSearchParams(location.search).get('room'));return c.length>3?c:''}catch{return''}};

export class Online{
  /** g: {S, ui, duel(), special(), ready(): is the game loaded, fetch(chef,side): everything for a match, follow(chef), sung(): is the song here, song(): its second,
   *  start(host,song), stop(), lobby(), pause(on,why), clear(), stand(message), end(win,facts), out(why)} */
  constructor(g){this.g=g;this.at='';this.side='tofu';this.chef='taro';this.v=0;this.score=[0,0];this.run=0;this.reel=new Reel();this.rtt=.12;this.quick=[];this.slow=[];this.trips=this.slow;this.note='';this.blank();
    addEventListener('pagehide',e=>{if(this.at&&!e.persisted){this.line.say({k:'bye'});this.short.say({k:'bye'})}});
    this.line=new Line({here:n=>this.here(n),came:()=>{this.hello();this.show()},left:()=>this.gone(),full:()=>this.out('There are already two people in that room.'),twice:()=>this.out('You opened this room in another tab.'),lost:()=>this.lost(),heard:m=>this.heard(m)});
    this.short=new Direct({say:m=>this.line.say(m),heard:m=>this.heard(m,true),up:()=>{this.quick.length=0;this.asked=0},down:()=>{if(this.direct){this.direct=false;this.gap('slow')}}});
    setInterval(()=>this.watch(),500);document.addEventListener('visibilitychange',()=>this.look())}
  /** them: what is known about the other one. '' nobody there, wait: in the room but not heard of yet, load: still opening the game, here, away: looking at something else.
   *  set: the chef and side whose things are all here */
  blank(){this.them='';this.ready={me:false,them:false};this.set='';this.busy='';this.held='';this.over=true;this.asked=0;this.seen=0;this.mended=-9;this.direct=false}
  /** a match is going on */
  get on(){return this.at=='match'&&!this.over}
  /** it is worked out here */
  get host(){return this.side=='tofu'}
  /** it is played back here */
  get far(){return this.on&&!this.host}
  get code(){return this.line.code}
  get link(){return`${location.origin}/r/${this.code}`}

  /* ---------- the room ---------- */
  /** the game is loaded; the room has been waiting for it */
  arrive(){this.line.say({k:'is',is:this.state()});this.show();this.g.lobby();this.g.follow(this.chef);this.load()}
  create(){this.enter(newCode(),'tofu',1)}
  join(code){this.enter(tidy(code),'chef',0)}
  enter(code,side,v){if(this.at)this.leave();this.blank();this.at='room';this.v=v;this.side=side;this.chef=this.g.ui.chef;this.score=[0,0];this.run=0;this.met=this.known=false;this.note='';this.line.join(code);try{history.replaceState(null,'','?room='+code)}catch{}this.show();this.g.lobby();this.load()}
  leave(){if(!this.at)return;this.line.say({k:'bye'});this.quit()}
  quit(){this.line.leave();this.short.stop();this.at='';this.blank();try{history.replaceState(null,'',location.pathname)}catch{}this.g.ui.room=null;this.g.ui.inRoom()}
  /** the room is over for us, and why */
  out(why){this.quit();this.g.out(why)}
  state(){return document.hidden?'away':!this.g.ready()?'load':'here'}
  hello(){this.asked=0;this.line.say({k:'hi',ver:VERSION,me:this.line.me,v:this.v,chef:this.chef,s:this.side,score:this.score,run:this.on?this.run:0,held:this.held?1:0,ready:this.ready.me&&this.whole?1:0,is:this.state()})}
  look(){if(!this.at)return;this.line.say({k:'is',is:this.state()});if(document.hidden)this.pause(true)}
  here(n){if(!this.on)this.note='';if(n){if(!this.them)this.them='wait';this.hello()}else if(this.them)this.gone();this.show()}
  /** the friend's line is gone. Perhaps only for a moment */
  gone(){this.ready.them=false;this.them='';if(!this.on)this.note='';this.gap('them');this.show()}
  lost(){this.ready.them=false;if(!this.on)this.note='The rooms cannot be reached. Trying again.';this.gap('me');this.show()}

  /** the chef or the sides are changed, by either of the two. It counts for both, and both have to say again that they are ready */
  change(o){if(this.on)return;this.chef=o.chef||this.chef;this.side=o.side||this.side;this.v++;this.ready={me:false,them:false};this.note='';this.line.say({k:'lob',me:this.line.me,v:this.v,chef:this.chef,s:this.side});this.show();this.g.follow(this.chef);this.load()}
  /** what the other one says about chef and sides: the newer word counts; of two said in the same moment, that of the higher name */
  take(m){if(m.v<this.v||m.v==this.v&&(m.chef==this.chef&&m.s!=this.side||this.line.me>(m.me||'')))return;this.v=m.v;if(ORDER.includes(m.chef))this.chef=m.chef;this.side=other(m.s);this.ready={me:false,them:false};if(this.at=='room')this.g.follow(this.chef);this.load()}
  /** is everything here for the match that has been agreed? */
  get whole(){return this.set==this.chef+this.side}
  async load(){const want=this.chef+this.side;if(this.whole||this.busy==want||this.on)return;this.busy=want;let ok=false;try{ok=await this.g.fetch(this.chef,this.side)}catch(e){console.warn(e)}if(this.busy!=want)return;this.busy='';if(ok)this.set=want;this.show();if(this.whole&&this.ready.me)this.told()}
  /** Ready has been pressed */
  go(){if(!this.at||this.on||this.ready.me)return;this.ready.me=true;this.note='';this.asked=0;this.show();if(this.whole)this.told();else this.load()}
  told(){this.line.say({k:'rdy',v:this.v,song:this.g.sung()});this.begin()}

  /* ---------- the match ---------- */
  /** during a match all that is said goes one and the same way, so that it arrives in order */
  tell(m){if(!(this.direct&&this.short.say(m)))this.line.say(m)}
  /** both are ready: the tofu's side starts, and says so. If the direct line is just being made, that is worth a moment */
  begin(){if(this.at!='room'||!this.host||!this.ready.me||!this.ready.them||!this.whole)return;if(this.short.trying){clearTimeout(this.soon);this.soon=setTimeout(()=>this.begin(),200);return}
    const song=this.g.sung(),direct=this.short.open;this.run++;this.line.say({k:'go',run:this.run,v:this.v,song,direct});this.enterMatch(song,direct)}
  /** direct: straight from one computer to the other, or through the server; the same for both and for the whole match */
  enterMatch(song,direct){this.at='match';this.direct=!!direct&&this.short.open;this.trips=this.direct?this.quick:this.slow;this.rtt=this.trip(this.trips);this.held='';this.over=false;this.note='';this.next=0;this.ready={me:false,them:false};this.ids=this.cuts=this.bigs=0;this.o=null;this.reel.clear();this.seen=this.t0=now();this.met=true;
    if(!this.g.start(this.host,song)){this.at='room';this.over=true;this.line.say({k:'stop'})}else if(document.hidden)this.pause(true);this.show()}
  /** seconds until a cut made on this screen is known on the other one, on the clock of the picture that is shown here */
  get lag(){return min(.6,this.rtt+this.reel.behind)}

  heard(m,straight){this.seen=now();if(Array.isArray(m)){if(this.far)this.reel.add(unpack(m.slice(1)),this.seen);return}
    const f=this['on_'+m.k];if(f)f.call(this,m,straight);else if(this.far)this.g.duel().tell?.(m)}
  on_hi(m){if(m.ver!=VERSION){this.out('One of you has an older version of the game. Reload the page on both sides.');return}
    const back=this.them&&this.them!='wait';this.them=m.is||'here';this.known=true;if(!this.on)this.take(m);this.ready.them=!!m.ready&&m.v==this.v;this.score=[max(this.score[0],m.score?.[1]|0),max(this.score[1],m.score?.[0]|0)];if(!back)this.hello();
    // and now that they have met: can the two computers talk to each other without the server? One of them asks
    this.you=m.me||'';if(!back)this.reach();
    // somebody came back in the middle of a match: it goes on if both still know about it
    if(this.on){if(m.run!=this.run)this.cancel('Your friend had to start again. Press Ready for a new match.');else if(this.host&&(this.held||m.held)&&now()-this.mended>1.5)this.mend()}else this.begin();this.show()}
  on_is(m){this.them=m.is;this.show()}
  on_bye(){this.them='';this.ready.them=false;this.note='';if(this.on)this.cancel('');this.show()}
  on_lob(m){this.note='';if(this.on)this.cancel('');this.take(m);if(this.at=='match')this.back();this.show()}
  on_rdy(m){if(m.v!=this.v)return;this.ready.them=true;this.show();this.begin()}
  on_go(m){if(this.on||this.host||!this.ready.me||m.v!=this.v||!this.whole){this.line.say({k:'stop'});return}this.run=m.run;this.enterMatch(m.song,m.direct)}
  /** the other one has ended the match, or could not begin */
  on_stop(){this.ready={me:false,them:false};if(this.on)this.cancel('Your friend ended the match.');this.show()}
  on_pi(m,straight){const a={k:'po',t:m.t};if(!(straight&&this.short.say(a)))this.line.say(a)}
  /** how long the way there and back takes, for each of the two ways */
  on_po(m,straight){const l=straight?this.quick:this.slow;l.push(max(.002,now()-m.t));if(l.length>8)l.shift();if(l===this.trips)this.rtt=this.trip(l)}
  trip(l){return l.length?[...l].sort((a,b)=>a-b)[l.length>>2]:.12}
  on_sdp(m){this.short.take(m)}
  on_ice(m){this.short.take(m)}
  /** no winner: back to the room */
  cancel(why){this.over=true;this.held='';this.ready={me:false,them:false};this.back();this.note=why}
  /** somebody here has had enough of this match */
  stop(){if(this.on){this.tell({k:'stop'});this.cancel('')}else this.back()}

  /* on the tofu's side */
  /** the chef has cut. If none was ready the cut is sent back */
  on_c(m){if(!this.on||!this.host)return;const D=this.g.duel();this.cuts=m.i;if(this.held||!D.cut(+m.x||0,+m.h||0,{T:max(.35,D.A.T-min(MOST,max(0,+m.q||0))),h:{own:m.i}}))this.tell({k:'no',i:m.i})}
  on_s(m){if(!this.on||!this.host)return;this.bigs=m.n;if(!this.held)this.g.special()}
  /** new blades in the air */
  thrown(y,L){if(!this.on||!this.host)return;for(const h of L)h.id=++this.ids;this.tell({k:'h',y,l:L.map(brief)})}
  /** what they have done; told before it is done, so that the block still stands as it stood */
  landed(L){if(this.on&&this.host)this.tell({k:'l',t:Math.round(L[0].t*1e3)/1e3,i:L.map(h=>h.id),s:stance(this.g.S)})}
  bitten(b){if(this.on&&this.host)this.tell({k:'b',t:this.g.S.time,i:b.h?.id,s:stance(this.g.S)})}
  /** after every frame: where things stand, thirty times a second. t: the time of the frame (s) */
  shot(t){if(!this.on||!this.host||t<this.next-.004)return;this.next=max(this.next+1/30,t-.01);const S=this.g.S,D=this.g.duel(),b=bounds(outline(S));
    this.tell([0,...pack({r:t-this.t0,g:S.time,c:(b[0]+b[2])/2,d:S.d,n:D.n,f:D.fury,a:this.cuts,b:this.bigs,s:S.song?this.g.song():0})])}
  /** it is decided. win: for the tofu */
  finish(win){if(!this.on)return;if(this.host){const S=this.g.S;this.tell({k:'e',t:S.time,w:win?1:0,f:{cuts:S.cuts,near:S.near,thrown:S.thrown,took:S.took}})}this.count(win)}
  /** can the two computers talk to each other without the server? One of the two asks */
  reach(){if(!this.on&&!this.short.open&&this.line.me>this.you)this.short.call()}
  count(win){this.over=true;this.ready={me:false,them:false};this.score[win==this.host?0:1]++;this.reach();this.show()}

  /* on the chef's side */
  /** the picture for this moment. t: local time (s). Returns how much of the match goes by. No blade lands before the other side has said what came of it */
  film(rdt,t){const S=this.g.S;let hold=1e9;for(const h of S.hits)if(h.id)hold=min(hold,h.to??h.t);this.o=this.reel.at(t,rdt,hold);return this.o?min(.3,max(0,this.o.g-S.time)):0}
  /** the place of the block in the picture */
  lead(){const o=this.o,S=this.g.S;if(!o)return;const b=bounds(outline(S));S.led={x:S.x+o.c-(b[0]+b[2])/2,v:o.v||0}}
  say(m){this.tell(m)}
  end(m){if(!this.on)return;this.count(!!m.w);this.g.end(!!m.w,m.f)}

  /* ---------- breaks ---------- */
  /** either of the two may stop the clock, and either may let it go on */
  pause(p){if(!this.on||this.held)return;this.tell({k:'p',on:p?1:0});this.g.pause(p,p?'me':'')}
  on_p(m){if(!this.on||this.held)return;if(!m.on&&document.hidden){this.tell({k:'p',on:1});return}this.g.pause(!!m.on,m.on?'them':'')}
  /** the line is broken: everything stands still until it is mended */
  gap(who){if(!this.on||this.direct&&this.short.open&&who!='slow')return;if(!this.held)this.since=now();this.direct=false;this.held=who;this.g.pause(true,who=='me'?'line':who=='slow'?'slow':'gone')}
  /** both are back. The tofu's side says how things stand, the air is cleared, and on it goes */
  mend(){this.held='';this.direct=false;this.trips=this.slow;this.mended=now();const S=this.g.S,D=this.g.duel();this.g.clear();this.reel.clear();this.next=0;
    this.line.say({k:'y',t:S.time,d:S.d,n:D.n,f:D.fury,tw:D.twin,a:this.cuts,b:this.bigs,s:stance(S),cuts:S.cuts,near:S.near});this.g.pause(true,'');this.g.pause(false,'')}
  on_y(m){if(!this.far)return;this.held='';this.direct=false;this.trips=this.slow;this.rtt=this.trip(this.slow);this.g.clear();this.g.stand(m);this.reel.clear();this.o=null;this.g.pause(true,'');this.g.pause(false,'')}
  watch(){if(!this.at)return;const n=now();if(this.on&&this.held&&n-this.since>60){this.cancel('Your friend did not come back.');return}if(!this.line.open&&!this.direct)return;const p={k:'pi',t:n};if(this.on)this.tell(p);else if(this.them&&this.asked++<8){this.line.say(p);if(this.short.open)this.short.say(p)}if(!this.on)return;
    // nothing at all for a while although the line is said to be good; and when it is back, the two find together again
    if(!this.held&&n-this.seen>4)this.gap('slow');else if(this.held&&n-this.seen<1&&this.them)this.hello()}

  /* ---------- after a match ---------- */
  /** another one, same sides */
  again(){this.at='room';this.go()}
  swap(){this.back();this.change({side:other(this.side)});this.go()}
  /** to the room, to choose somebody else */
  back(){this.at='room';this.note='';this.g.stop();this.show();this.g.lobby();this.g.follow(this.chef);this.load()}

  /** what the page has to know (ui.js) */
  show(){if(!this.at)return;const u=this.g.ui;u.room={code:this.code,link:this.link,side:this.side,chef:this.chef,them:this.them,open:this.line.open,ready:{...this.ready},busy:!!this.busy,score:[...this.score],met:this.met,known:this.known,note:this.note};u.inRoom()}
}
