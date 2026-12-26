// A fight written to a song: what lands on which beat, how far the block has come by then, and what the kitchen does meanwhile.
// The song is never touched; everything here bends to it. Times are seconds of the song. No rendering and no sound in here.
import {Director,GOAL,aim,aimRow,aimFinal,leans,unsafe,fair} from './waves.js';
import {range} from './play-block.js';
import {bar,BEAT,HALF as E} from './song.js';
const {min,max,abs}=Math, H=(react,speed,margin)=>({react,speed,margin});

/* ---------- the form of it ---------- */
/** a part of the fight: from: bar it starts at; msg; H: how much of a player it asks for; pick: the most demanding of this many fair throws; want: how often a cut has to be dodged.
 *  go: where a new try may begin. heat: how hard the kitchen breathes with the beat */
export const PARTS=[
  {from:0, msg:'He is waiting for the music',        H:H(.36,4.4,.13),want:.9,pick:1,heat:.15,dim:.42,go:1},
  {from:3, msg:'Every strike lands on the beat',     H:H(.36,4.5,.13),want:.9,pick:1,heat:.3,glow:.62},
  {from:11,msg:'Here come the drums',                H:H(.34,5.0,.11),want:.86,pick:1,heat:.55,glow:.8},
  {from:19,msg:'Breathe',                            H:H(.36,4.6,.12),want:.9,pick:1,heat:.15,dim:.55,glow:.6,go:1},
  {from:23,msg:'One on every beat',                  H:H(.34,5.3,.11),want:.84,pick:2,heat:.8,glow:.92},
  {from:31,msg:'Harder now',                         H:H(.33,5.6,.10),want:.84,pick:2,heat:.9},
  {from:39,msg:'The shrine opens',                    H:H(.34,5.0,.12),want:.8,pick:1,heat:.2,dim:.35},
  {from:43,msg:'',                                   H:H(.32,6.4,.085),want:.88,pick:3,heat:1.25,glow:1.12},
  {from:58,msg:'',                                   H:H(.32,6.1,.095),want:.7,pick:1,heat:1.4,glow:1.15},
  {from:59,msg:'',                                   H:H(.32,6.1,.095),want:.7,pick:1,heat:.3}].map((p,i)=>({...p,at:bar(p.from),burst:1,i}));
export const partAt=t=>{let i=0;while(i<PARTS.length-1&&t>=PARTS[i+1].at-1e-6)i++;return i};
/** where a new try begins after getting to second t: never further back than it has to be */
export const RESTART=[0,bar(18,4),bar(34,4)];
export const again=t=>RESTART.filter(s=>s<=t-2).pop()||0;
/** the drop: one breath of silence, then everything at once. blow: the big hit the block saves itself for */
export const DROP=bar(43), HUSH=bar(42), LAST=bar(59), BLOW=bar(61);

/* ---------- the chart ---------- */
/** {t: lands, T: flight, k: kind, n: how many at once, o: what is special about it, big: how hard it hits (0..1)} */
export const CHART=[];
const put=(k,e,o={})=>CHART.push({t:bar(k,e),at:[k,e],k:'cut',n:1,T:4*E,big:.4,...o});
/** a roll of the drums: knives go by on both sides, so that the eye is free for the row they lead up to */
const ROLL={k:'wide',T:2.5*E,big:.5};
// the motif, once every two bars: a whole row. Between them its answers, one blade each
for(const[k,l]of[[3,[]],[4,[0]],[5,[]],[6,[0,7]],[7,[4]],[8,[0,4,7]],[9,[4]],[10,[0,4,7]]]){if(k%2)put(k,0,{k:'row',T:(k<7?6:5)*E,big:.8,m:k<7?.40:.32});for(const e of l)put(k,e,e==7?ROLL:{T:(k<7?6:5)*E,big:.35})}
// the drums come in: only where one is struck, with a small roll every fourth bar
const PULSE=[[0,3,6],[0,2,5,7],[0,1.5,5,7],[0,5.5,6.5,7,7.5]],PULSE2=[[0,3,6],[0,2,4,5,7],[0,1.5,3.5,5,7],[0,3,5.5,6.5,7,7.5]];
for(let i=0;i<8;i++)for(const e of(i<4?PULSE:PULSE2)[i%4]){const k=11+i,one=e==0;put(k,e,i%4==3&&e>4?ROLL:one&&i%4==0?{k:'row',T:5*E,big:.85,m:.26}:{n:one&&i>3?2:1,T:(i<4?4.5:4)*E,big:one?.6:.4})}
// everything falls away: one last row, then a few that fade before they arrive
put(19,0,{k:'row',T:5*E,big:.9,m:.26,glow:.85});for(const[k,l]of[[21,[0,3.5]],[22,[0,4,7]]])for(const e of l)put(k,e,e==7?ROLL:{T:5*E,o:{fade:.56},big:.3});
// the wall of sound: one on every beat. It swells in two-bar waves: they break on the second beat of the first bar and the first of the second.
// From bar 31 a big drum marks the start of every wave as well, and then that is where the heavy ones land
for(let k=23;k<39;k++){const late=k>30,odd=k%2,top=late?0:2;for(const e of k==38?[0,2,4,5,6,7]:late&&!odd?[0,2,4,6,7]:[0,2,4,6]){const T=(late?3.5:4)*E;
  if(late&&e==7&&k%4==2&&k<38){put(k,e,ROLL);continue}
  if(odd&&e==top)put(k,e,k%4==3?{k:'row',T:5*E,big:1,m:late?.18:.22}:{k:'slab',T:4.5*E,big:.95,o:{w:late?.46:.38}});
  else{const crest=odd?late&&e==2:e==0;put(k,e,{n:crest||late&&!odd&&e==4?2:1,T,big:crest?.75:e%4?.4:.5,o:k>=35&&e==2&&!odd?{burn:.55}:k>=27&&k<31&&e==4?{fade:.5}:{}})}}}
// the drop, then all of the percussion: four bars that come round four times, the last of them a roll
put(43,0,{k:'fin',T:6*E,big:1.4,F:{n:17,m:.17}});
const CYC=[[0,2,3,4,6,7],[0,2,3,4,5,6,7],[0,1.5,2.5,3.5,4,5,6,7],[0,1,2,3,4,5.5,6,6.5,7,7.5]];
for(let k=43;k<58;k++){const c=(k-43)%4,r=(k-43)/4|0;for(const e of CYC[c]){if(k==43&&e==0)continue;const T=(e%1?2.5:3)*E;
  if(c==3&&e>5||k==57&&e>5){put(k,e,{...ROLL,big:.7});continue}
  if(e==0&&c==0){put(k,e,{k:'row',T:4.5*E,big:1.15,m:.17});continue}
  if(e==0&&c==2&&r){put(k,e,{k:'slab',T:3.5*E,big:1.05,o:{w:.42}});continue}
  put(k,e,{n:e==0||c==1&&(e==5||r>1&&e==2)||c==2&&e==5?2:1,T,big:e==0?.95:e%1?.5:.7,o:{hang:r%2&&c!=3?1:undefined}})}}
// the last bar: a wall, the roll goes by on both sides, and one more wall on the very end of it
put(58,0,{k:'fin',T:5*E,big:1.3,F:{n:22,m:.16}});for(const e of[3.5,6,6.5,7,7.5])put(58,e,{...ROLL,big:.7});
put(59,0,{k:'fin',T:6*E,big:1.6,F:{n:26,m:.15},end:1});
CHART.sort((a,b)=>a.t-b.t);
/** the ticks of the quiet part: on every one a knife leaves the ring and waits in the air */
export const TICKS=[[39,[0,2,5,5.5,6,6.5,7]],[40,[0,1,2,3.5,5,7]],[41,[0,2,5]]].flatMap(([k,l])=>l.map(e=>bar(k,e)));
/** before the first note the ring is empty: one knife a beat */
export const FILL=Array.from({length:14},(_,i)=>bar(0,2*(i<4?i:i<8?i-1:i-2))+(i==4||i==9?E/2:0));

/* ---------- how far the block has come ---------- */
// cm a second, by the bar. It nearly stops in the silence and is thrown forward by the drop
const V=[[0,.9],[bar(3),1.2],[bar(11)-.05,1.45],[bar(11)+.1,2.15],[bar(19),2.15],[bar(19,2),.8],[bar(23)-.05,.8],[bar(23)+.15,2.95],[bar(39),2.95],[bar(39,1),1.0],[HUSH,.95],[HUSH+.12,.10],[DROP-.01,.10],[DROP+.05,9],[DROP+.55,4.0],[bar(58),3.9],[LAST,3.6]];
const STEP=.05,TAB=(()=>{const n=Math.ceil(LAST/STEP)+2,a=new Float32Array(n),v=t=>{let i=0;while(i<V.length-2&&t>=V[i+1][0])i++;const[a,b]=V[i],[c,d]=V[i+1];return b+(d-b)*min(1,max(0,(t-a)/(c-a)))};for(let i=1;i<n;i++)a[i]=a[i-1]+STEP*(v((i-1)*STEP)+v(i*STEP))/2;const k=GOAL/(a[Math.floor(LAST/STEP)]+(a[Math.floor(LAST/STEP)+1]-a[Math.floor(LAST/STEP)])*(LAST/STEP%1));return a.map(x=>x*k)})();
export const travel=t=>{const i=min(TAB.length-2,max(0,Math.floor(t/STEP)));return min(GOAL,TAB[i]+(TAB[i+1]-TAB[i])*min(1,max(0,t/STEP-i)))};

/* ---------- the ending, in time ---------- */
// second of the song -> second of the ending as it is written in play-end.js: a long look, a slow crouch, and the leap that lands on the blow
const W=[[LAST,0],[bar(59,4),.28],[bar(60),.62],[bar(60,4),1.12],[bar(60,5),1.30],[BLOW,1.92],[BLOW+.12,1.93],[BLOW+.42,2.06],[BLOW+.75,2.38],[bar(61,6),3.27],[bar(62,2),4.15]];
export const warp=t=>{const n=W.length;if(t>=W[n-1][0])return W[n-1][1]+t-W[n-1][0];let i=0;while(i<n-2&&t>=W[i+1][0])i++;const[a,b]=W[i],[c,d]=W[i+1];return b+(d-b)*max(0,(t-a)/(c-a))};
/** the nearest half beat to second t, but not before `from`: cuts thrown by hand land on the grid as well */
export const snap=(t,from=-9)=>{const o=bar(0);let k=Math.round((t-o)/E);while(o+k*E<from)k++;return o+k*E};

/* ---------- the director ---------- */
const LEAD=.36;
/** Same promises as the ordinary one: whatever is thrown, there is a way through for a person. But when it lands is not up to it. */
export class SongDirector extends Director{
  /** t0: second of the song to begin at */
  reset(t0=0){super.reset();const S=this.S;S.time=t0;S.d=travel(t0);S.next=1e9;this.q=CHART.filter(c=>c.t-c.T-LEAD>=t0-.02).sort((a,b)=>a.t-a.T-b.t+b.T);this.i=0;this.marks=[...TICKS.map((t,i)=>({t,f:'gather',i,n:TICKS.length})),{t:HUSH,f:'hush'},{t:DROP-.13,f:'brace'},{t:DROP,f:'drop'},...FILL.map((t,i)=>({t,f:'knife',i}))].filter(m=>m.t>=t0).sort((a,b)=>a.t-b.t);this.m=0}
  get ph(){return PARTS[max(0,this.S.phase)]}
  /** the harmless ones ask nothing of anybody */
  air(){return super.air().filter(h=>!h.wide)}
  tick(dt){const S=this.S;S.time+=dt;S.d=travel(S.time);const p=partAt(S.time);if(p!=S.phase){S.phase=p;this.say('phase',p,PARTS[p])}
    while(this.m<this.marks.length&&this.marks[this.m].t<=S.time){const m=this.marks[this.m++];this.say(m.f,m.i,m.n)}
    while(this.i<this.q.length&&this.q[this.i].t-this.q[this.i].T-LEAD<=S.time)this.begin(this.q[this.i++]);
    this.pump();if(!S.hits.length&&!S.ev.length&&S.time>=LAST+(S.fin?0:.5)&&!S.over){S.over=1;this.say('done')}}
  /** harmless: past the edge of the board, leaning away */
  wide(c,t0){const r=this.r,s=(this.side=-(this.side||1)),h={t:c.t,T:c.T,x:s*(2.95+.55*r()),th:s*(.05+.35*r()),dt:0,tell:t0,wide:1};const[a,b]=range(this.S.poly),[u,v]=unsafe(this.S.poly,h,.1);if(v>a&&u<b)h.x+=s*1.2;return h}
  /** of many lines the two that frame the way out are the brightest */
  frame(L){let a=null,b=null,p=-1e9,q=1e9;for(const h of L){const[u,v]=unsafe(this.S.poly,h);h.glow=.72;if(v<=L.gap+.01&&v>p){p=v;a=h}if(u>=L.gap-.01&&u<q){q=u;b=h}}if(a)a.glow=1.7;if(b)b.glow=1.7}
  begin(c){const S=this.S,r=this.r,ph=PARTS[partAt(c.t)],t0=c.t-c.T,now=()=>S.time,mark=L=>{for(const h of L){h.T=c.T;h.big=c.big;h.t=c.t;h.glow=c.glow||ph.glow||1}return L};
    if(c.end)S.fin=.5;
    if(c.k=='fin'){this.at(t0-.02,()=>{let L=null;for(let i=0;i<40;i++){L=aimFinal(S,c.t,r,c.F);if(fair(S.poly,S.x,S.vx||0,now(),this.air(),L.map(h=>({...h,tell:t0})),ph.H))break}mark(L);this.frame(L);for(const h of L){Object.assign(h,{tell:t0,hang:1,final:1});this.add(h)}if(c.end)S.fin=1;this.say('slashes',L,{type:'hang',final:1,T:c.T,gap:L.gap,c})});return}
    if(c.k=='wide'){this.at(t0,()=>{const h=mark([this.wide(c,t0)])[0];this.add(h);this.say('slash',h,1)});return}
    if(c.k=='row'){this.at(t0-LEAD,()=>this.say('rowUp',LEAD));this.at(t0-.05,()=>{const L=aimRow(S,t0,c.T,now(),this.air(),r,{...ph.H,margin:(c.m||.17)-.04})||[this.wide(c,t0)];mark(L);this.say('rowStrike',L);for(const h of L)this.add(h);this.at(t0,()=>this.say('row',L))});return}
    const dense=c.T<3.6*E,L=leans(c.n,r,false,this.last).map(th=>({th:c.k=='slab'?th*.5:th,dt:0,o:Object.fromEntries(Object.entries(c.o||{}).filter(q=>q[1]!==undefined))}));this.last=Math.sign(L[L.length-1].th)||this.last;
    this.at(max(S.time,t0-(dense?.2:.32)),()=>this.say('windup',{...L[0],...L[0].o,x:S.x},0,dense?.18:.28));
    this.at(t0-.05,()=>{let A=null,l=L;while(!A&&l.length){A=aim(S,l,t0,c.T,now(),this.air(),r,ph.want,ph);if(!A)l=l.slice(0,-1)}
      A=mark(A||[this.wide(c,t0)]);for(const h of A)this.add(h);this.say('strike',A[0],0);this.at(t0,()=>A.forEach((h,i)=>this.say('slash',h,i)))})}
}
