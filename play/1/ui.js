// Interface: loading, title, HUD, messages, pause, results. No rendering of the 3D scene in here.
import {cue} from './audio.js';
import {ORDER,INFO,FOES} from './cast-info.js';
const $=i=>document.getElementById(i), root=document.documentElement, body=document.body;
const calm=matchMedia('(prefers-reduced-motion:reduce)'), mouse=matchMedia('(hover:hover) and (pointer:fine)');
export const RANKS=[[90,'Extra firm'],[70,'Firm'],[45,'Medium'],[20,'Soft'],[0,'Silken']];
export const rank=p=>RANKS.find(r=>p>=r[0])[1];
const store={get(k,d){try{const v=JSON.parse(localStorage.getItem('extrafirm.'+k));return v??d}catch{return d}},set(k,v){try{localStorage.setItem('extrafirm.'+k,JSON.stringify(v))}catch{}}};
const pc=p=>p>=99.95?'100':p.toFixed(1), many=(n,one,more)=>`${n||'no'} ${n==1?one:more}`, cap=s=>s[0].toUpperCase()+s.slice(1);
/** the word on a slab of tofu. It is there twice, once for each half, and the page is told how wide it is (in letters' heights), so that it always fits */
const pen=document.createElement('canvas').getContext('2d'), measure=e=>{pen.font=`100px ${getComputedStyle(root).getPropertyValue('--show')}`;const w=pen.measureText(e.querySelector('b').textContent).width/100;e.style.setProperty('--w',w.toFixed(2));e.classList.toggle('long',w>7.6)};
const say=(id,t)=>{const e=$(id);for(const b of e.querySelectorAll('b'))b.textContent=t;measure(e)};document.fonts?.ready.then(()=>document.querySelectorAll('.pri').forEach(measure));
const QUALITY=[['auto','Auto'],['2','High'],['1','Medium'],['0','Low']], PACE=[['full','Full speed'],['quiet','Quiet']];
const bestText=b=>b.t?`cut up in ${b.t.toFixed(1)} s`:b.l?`down to ${Math.round(b.l)}%`:b.p?`${pc(b.p)}% left`:`${b.d} cm`;

/* ---------- drawing the tofu flat ---------- */
const WHOLE=[[-.5,0],[.5,0],[.5,1.5],[-.5,1.5]];
const box=p=>{const x=p.map(q=>q[0]),y=p.map(q=>q[1]);return[Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)]};
/** Turn and shift a piece so that it stands inside the outline of the whole block. */
const seat=P=>{for(let k=0;k<2;k++){const b=box(P);if(b[2]-b[0]<=1.01&&b[3]-b[1]<=1.51)break;P=P.map(([x,y])=>[-y,x])}const b=box(P),s=Math.min(1,1/(b[2]-b[0]||1),1.5/(b[3]-b[1]||1));return P.map(([x,y])=>[(x-(b[0]+b[2])/2)*s,(y-b[1])*s])};
/** The game re-centres what is left after a cut and may tip it over. Find how it fits back into the piece it was cut from
    (the placement sharing the most edge), so the drawing shows the very corners that were lost. */
function refit(N,O){const n=N.length,m=O.length,e=.03,len=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]),dir=(P,i)=>{const a=P[i],b=P[(i+1)%P.length];return Math.atan2(b[1]-a[1],b[0]-a[0])};
  const off=(p,j)=>{const a=O[j],b=O[(j+1)%m];return((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]))/(len(a,b)||1)};
  let best=null,top=0,all=0;for(let i=0;i<n;i++)all+=len(N[i],N[(i+1)%n]);const turns=[0];for(let i=0;i<n;i++)for(let j=0;j<m;j++)turns.push(dir(O,j)-dir(N,i));
  for(const t of turns){if(t&&top>all*.4)break;const c=Math.cos(t),s=Math.sin(t),R=N.map(([x,y])=>[x*c-y*s,x*s+y*c]);
    for(const v of R)for(const o of O){const M=R.map(p=>[p[0]+o[0]-v[0],p[1]+o[1]-v[1]]);if(!M.every(p=>O.every((_,j)=>off(p,j)>-e)))continue;
      let k=0;for(let i=0;i<n;i++){const a=M[i],b=M[(i+1)%n];if(O.some((_,j)=>Math.abs(off(a,j))<e&&Math.abs(off(b,j))<e))k+=len(a,b)}if(k>top+.01){top=k;best=M}}}
  return best}
const n3=v=>+v.toFixed(3), path=P=>P&&P.length>2?'M'+P.map(p=>`${n3(p[0])} ${n3(-p[1])}`).join('L')+'Z':'';
const BACK=[.2,.13];                                   // where the far edge of a slab sits, seen from the front right
const mix=(a,b,t)=>'#'+[0,1,2].map(i=>Math.round(a[i]+(b[i]-a[i])*t).toString(16).padStart(2,'0')).join('');
/** a flat shape as a slab: the front, plus every side that faces us, lit from above */
function slab(P,d=BACK,front='#f3ead8'){let s='';for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],nx=b[1]-a[1],ny=a[0]-b[0],l=Math.hypot(nx,ny)||1;if((nx*d[0]+ny*d[1])/l<.004)continue;
    s+=`<path d="${path([a,b,[b[0]+d[0],b[1]+d[1]],[a[0]+d[0],a[1]+d[1]]])}" fill="${mix([176,160,134],[255,251,243],Math.max(0,Math.min(1,.5+.5*ny/l)))}"/>`}
  return s+`<path d="${path(P)}" fill="${front}"/>`}
/** n small cubes in a heap, always the same heap, standing on y = 0 */
const HEAP=[[-.36,0],[.02,0],[.38,0],[-.2,.26],[.18,.27],[.6,.02],[-.02,.53],[-.6,.03],[.4,.25],[.16,.8],[-.42,.29],[.86,0],[.36,.52],[-.22,.55],[-.88,0],[.62,.28]];
function heap(n){const c=HEAP.slice(0,Math.max(3,Math.min(HEAP.length,n))).map(([x,y],i)=>{const a=Math.sin(i*7.3+1)*.3,s=.15,co=Math.cos(a)*s,si=Math.sin(a)*s;return{x,y,i,P:[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[u*co-v*si+x,u*si+v*co+y+.17])}});
  return c.sort((a,b)=>a.y-b.y||b.x-a.x).map(q=>`<g class="cube" style="animation-delay:${.12+q.y*.5+q.i*.022}s">${slab(q.P,[.11,.075])}</g>`).join('')}

export class UI{
  constructor(h){this.h=h;this.chef=store.get('chef','taro');if(!INFO[this.chef])this.chef='taro';this.side=store.get('side','tofu');this.foe=Math.min(2,store.get('foe',0)|0);const old=store.get('best',null);this.bests=store.get('bests',null)??(old?{taro:old}:{});this.sel=this.chef;this.look=[0,0];this.muted=store.get('muted',false);this.q=store.get('quality','auto');this.pace=store.get('pace','full');this.known={tofu:store.get('knows',false),chef:store.get('knows.chef',false),duo:false};this.d=0;this.p=100;this.poly=null;
    // which way somebody is playing decides whether focus rings show
    this.by=mouse.matches?'mouse':'touch';const by=b=>{if(this.by==b)return;this.by=b;if(body.dataset.s=='title'&&!$('play').disabled)$('ltext').textContent=this.control()};
    addEventListener('keydown',e=>{if(!e.metaKey&&!e.ctrlKey&&!e.altKey){root.dataset.in='key';if(e.key!='Escape')by('key')}},true);addEventListener('pointerdown',e=>{root.dataset.in='touch';by(e.pointerType=='mouse'?'mouse':'touch')},true);
    // nothing on the page scrolls, zooms or selects under a dragging thumb
    addEventListener('touchmove',e=>{if(!e.target.closest?.('.card'))e.preventDefault()},{passive:false});for(const t of['gesturestart','gesturechange','dblclick'])document.addEventListener(t,e=>e.preventDefault(),{passive:false});
    $('play').onclick=()=>this.go();$('again').onclick=()=>this.go();$('fight').onclick=()=>this.go();$('chefs').onclick=()=>this.room?h.net.back():h.choose();$('retry').onclick=()=>{cue('flush');if(this.room){h.net.swap();return}h.play(this.top)};this.tune={s:''};$('back').onclick=()=>h.title();$('hello').onclick=()=>h.flourish();this.faces();
    addEventListener('keydown',e=>{if(e.repeat||(e.key!='Enter'&&e.key!=' ')||e.target.closest?.('button,select,textarea,input,dialog'))return;const s=body.dataset.s;if(s=='title'||s=='result'||s=='pick'){e.preventDefault();this.go()}});
    addEventListener('keydown',e=>{if(body.dataset.s!='pick')return;const k=e.key;if(k=='ArrowRight'||k=='ArrowLeft'){e.preventDefault();document.activeElement?.blur?.();const n=ORDER.length,i=ORDER.indexOf(this.sel);for(let j=1;j<n;j++){this.choose(ORDER[(i+(k=='ArrowRight'?j:n-j))%n]);break}}else if(k=='Escape')h.title()});
    $('snd').onclick=$('snd2').onclick=()=>{this.muted=!this.muted;store.set('muted',this.muted);this.sound();h.mute(this.muted)};this.sound();
    // wood knocks when it is pressed (the slabs of tofu are heard in slice), and ticks when the marker comes to it
    document.addEventListener('click',e=>{const b=e.target.closest?.('button');if(!b)return;if(!b.closest('#faces')&&b.id!='special'&&!b.matches('.pri'))cue('knock');if(e.detail&&!b.matches('.pri'))b.blur()}); // after a click with the mouse the keys belong to the game again, not to that button
    let on=null;const over=e=>{const b=e.target.closest?.('button');if(b==on)return;on=b;if(b&&!b.disabled&&b.id!='special'&&(e.type=='pointerover'?e.pointerType=='mouse':root.dataset.in=='key'))cue('tick')};addEventListener('pointerover',over);addEventListener('focusin',over);
    // settings go round: every press is the next one, the arrow keys go both ways
    const dial=(ids,list,get,set)=>{const show=()=>{const t=(list.find(q=>q[0]==get())||list[0])[1];for(const i of ids){const e=$(i),b=e.lastElementChild;if(b.textContent!=t){b.textContent=t;this.again(e,'flip')}e.setAttribute('aria-label',`${e.firstElementChild.textContent}: ${t}`)}};
      const step=k=>{const i=Math.max(0,list.findIndex(q=>q[0]==get()));set(list[(i+k+list.length)%list.length][0]);show()};for(const i of ids){$(i).onclick=()=>step(1);$(i).onkeydown=e=>{const k={ArrowRight:1,ArrowLeft:-1}[e.key];if(k){e.preventDefault();e.stopPropagation();cue('knock');step(k)}}}show()};
    let later;dial(['gfx','gfx2'],QUALITY,()=>this.q,v=>{this.q=v;store.set('quality',v);clearTimeout(later);later=setTimeout(()=>h.quality(v),260)});
    // full screen: the browser's, or the window of the installed game (window.desk, see desktop/preload.js)
    const desk=window.desk,can=desk||!matchMedia('(pointer:coarse)').matches&&document.fullscreenEnabled,F=[$('full'),$('full2')],name=on=>{for(const b of F)b.textContent=on?'Leave full screen':'Full screen'};
    for(const b of F){b.hidden=!can;b.onclick=async e=>{if(e.detail)b.blur();if(desk){desk.full();return}try{if(document.fullscreenElement)await document.exitFullscreen();else{await root.requestFullscreen({navigationUI:'hide'});await navigator.keyboard?.lock?.(['Escape'])}}catch{}}}
    if(desk){$('exit').hidden=false;$('exit').onclick=()=>desk.quit();desk.onfull(name)}else document.addEventListener('fullscreenchange',()=>{const on=!!document.fullscreenElement;name(on);if(!on&&body.dataset.s=='play')h.pause(true)});
    // how many pictures a second: as many as anybody needs, or as many as the screen can show. Phones and tablets decide by themselves
    {const hand=matchMedia('(pointer:coarse)').matches;for(const i of['pace','pace2'])$(i).hidden=hand;dial(['pace','pace2'],PACE,()=>this.pace,v=>{this.pace=v;store.set('pace',v);h.pace(v)})}
    addEventListener('keydown',e=>{if(e.key!='F3'||e.repeat)return;e.preventDefault();$('fps').hidden=!$('fps').hidden});
    $('resume').onclick=()=>this.resume();$('fok').onclick=()=>{this.slice('fok');setTimeout(()=>$('fast').close(),200)};$('pausebtn').onclick=()=>h.pause(true);$('quit').onclick=()=>{cue('flush');this.room?h.net.stop():h.title()};this.friends();
    $('copy').onclick=()=>this.copy();
    // the hint has done its job once the player has really moved the block; after that it never comes back
    let x0=null;const moved=()=>{if(body.dataset.s=='play'&&this.d>2&&!this.known[this.side]){this.known[this.side]=true;if(!this.duo)store.set(this.cook?'knows.chef':'knows',true);setTimeout(()=>this.hint(false),600)}};
    addEventListener('pointerdown',e=>x0=e.clientX);addEventListener('pointermove',e=>{if(x0==null)x0=e.clientX;else if(Math.abs(e.clientX-x0)>70)moved()});addEventListener('keydown',e=>{if(/^(Arrow(Left|Right)|[adAD])$/.test(e.key))moved()});
    $('special').onclick=()=>h.special?.();$('mini').innerHTML=`<path class="ghost" vector-effect="non-scaling-stroke" d="${path(WHOLE)}"/><path class="gone"/><path class="solid"/>`;this.left(100,WHOLE);this.showBest();this.screen(body.dataset.s)}

  /* ---------- choosing a chef ---------- */
  get cook(){return this.side=='chef'}
  get duo(){return this.side=='duo'}
  get key(){return this.cook?`${this.chef}@${this.foe}`:this.chef}
  get best(){return this.bests[this.key]||null}
  faces(){const F=$('faces');F.innerHTML='';for(const id of ORDER){const b=document.createElement('button');b.dataset.id=id;b.innerHTML=`<i style="background-image:url(cast/${id}-face.webp)"></i>`;b.style.setProperty('--k',INFO[id].c);b.onclick=e=>{if(e.detail)b.blur();this.choose(id)};F.append(b)}
    for(const b of $('side').children)b.onclick=e=>{if(e.detail)b.blur();if(this.side!=b.dataset.v)this.again(b,'flip');if(this.room){if(this.side!=b.dataset.v)this.h.net.change({side:b.dataset.v});return}this.side=b.dataset.v;store.set('side',this.side);this.fill()};for(const b of $('foes').children)b.onclick=e=>{if(e.detail)b.blur();if(this.foe!=b.dataset.v)this.again(b,'flip');this.foe=+b.dataset.v;store.set('foe',this.foe);this.fill()};
    // drag anywhere beside the words to turn the chef round
    let on=null,x=0,v=0,yaw=0,idle=0;const P=$('pick');addEventListener('pointerdown',e=>{if(body.dataset.s!='pick'||e.target.closest?.('button,.sheet'))return;on=e.pointerId;x=e.clientX;v=0});
    addEventListener('pointermove',e=>{if(body.dataset.s!='pick')return;if(e.pointerType!='touch')this.look=[(e.clientX/innerWidth-.5)*2,(e.clientY/innerHeight-.35)*2];if(e.pointerId!==on)return;const d=(e.clientX-x)*.0085;x=e.clientX;yaw+=d;v=.6*v+.4*d*60;idle=0},{passive:true});
    const up=e=>{if(e.pointerId===on)on=null};addEventListener('pointerup',up);addEventListener('pointercancel',up);
    this.turn=dt=>{if(on==null){yaw+=v*dt;v*=Math.exp(-dt*3);idle+=dt;if(idle>1.6&&Math.abs(v)<.05)yaw+=(Math.round(yaw/6.2832)*6.2832-yaw)*(1-Math.exp(-dt*1.6))}return yaw};this.face0=()=>{yaw=0;v=0};this.fill()}
  /** the fight with the last one is written to music, which is fetched when he is first looked at. s: '' not asked for yet, look: on its way, in: here, no: did not arrive */
  get sung(){return this.chef=='julien'&&this.tune.s=='in'}
  music(){const T=this.tune;if(T.s=='in')return true;T.s='look';return T.job??=this.h.tune().then(()=>{T.s='in';return true},e=>{T.s='no';console.warn(e);return false}).finally(()=>{T.job=null})}
  async bring(){const T=this.tune;if(T.s=='look')return;await this.music();if(!this.soon)return;
    // somebody has pressed Start meanwhile. Without a connection he fights like the others rather than not at all
    this.soon=false;$('fight').disabled=false;say('fight','Start');T.skip=T.s=='no';this.go();T.skip=false}
  /** words and pictures for whoever is selected */
  fill(){const id=this.sel,I=INFO[id],c=this.cook,duo=this.duo,P=$('pick'),touch=this.by=='touch';P.style.setProperty('--c',I.c);body.style.setProperty('--c',I.c);P.classList.toggle('cook',c);$('plevel').textContent=duo?'Two players':c?I.x:I.l;$('pname').firstElementChild.textContent=I.n;$('pname').lastElementChild.textContent=I.t;$('psay').textContent=I.say[0];
    $('pfight').textContent=I.f+(I.n=='Julien'?' Every strike lands on the beat.':'');if(id=='julien'&&!this.tune.s&&body.dataset.s=='pick')this.bring();if(!this.soon)say('fight','Start');for(const b of $('side').children)b.setAttribute('aria-pressed',b.dataset.v==this.side);for(const b of $('foes').children)b.setAttribute('aria-pressed',b.dataset.v==this.foe);
    if(duo)$('pfight').textContent=touch?'One screen, two people. The tofu drags along the bottom half, the chef swipes across the top half.':'One keyboard, one mouse. The tofu dodges with the arrow keys, the chef cuts with the mouse. Space is the big move.';
    if(c)$('pfight').textContent=`${I.w} Big move: ${I.xt[0].toLowerCase()+I.xt.slice(1).replace('the tofu can’t','the tofu can’t')}.`;
    if(this.room){this.lobby();return}
    const b=this.bests[c?`${id}@${this.foe}`:id];$('pbest').textContent=duo?`${I.x}: ${I.xt[0].toLowerCase()+I.xt.slice(1)}`:b?`Your best: ${bestText(b)}`:c?`${FOES[this.foe]} tofu, not beaten yet`:'Not beaten yet';
    for(const f of $('faces').children){const k=f.dataset.id,q=this.bests[c?`${k}@${this.foe}`:k],won=!!(q&&(c?q.t:q.p));f.setAttribute('aria-pressed',k==id);f.classList.toggle('won',won);f.setAttribute('aria-label',`${INFO[k].n}, ${INFO[k].l}${won?', beaten':''}`)}}
  choose(id){if(id==this.sel&&!$('pick').classList.contains('waiting')){this.h.flourish();return}this.sel=id;this.soon=false;if(this.tune.s=='no')this.tune.s='';cue('tap');this.face0();if(this.room){this.h.net.change({chef:id});return}this.fill();this.h.pick(id)}
  /** the friend has chosen somebody else */
  follow(id){if(this.sel!=id){this.sel=id;this.face0()}this.fill()}
  waiting(id){$('pick').classList.add('waiting');$('fight').disabled=true;$('wait').textContent=`Bringing out ${INFO[id].n}`}
  shown(id){this.chef=this.sel=id;store.set('chef',id);$('pick').classList.remove('waiting');$('fight').disabled=false;this.fill()}
  /** the other side takes a moment to set up the first time */
  busy(on){$('pick').classList.toggle('waiting',on);$('fight').disabled=on;$('wait').textContent='Opening the dining room'}
  missing(id){$('wait').textContent=`${INFO[id].n} could not be loaded. Check your connection and pick again.`;this.sel=this.chef}
  /** how much room the chef has beside the words */
  stage(){const w=innerWidth,H=innerHeight,s=document.querySelector('.sheet'),side=w>=H;return{w,H,h:side?H:Math.max(H*.3,H-s.offsetHeight+18),side:side?Math.max(.35,1-(s.offsetWidth-30)/w):0,top:side?0:50}}

  /* ---------- title ---------- */
  /** p runs from .1 to 1 once the code is here; the page itself moves the bar while files arrive */
  load(p,t){const k=.45+.55*p;$('play').style.setProperty('--p',k*100+'%');say('play',`Loading ${Math.round(k*100)}%`);$('ltext').textContent=t;clearInterval(window.__net)}
  /** the browser draws with the small chip in the processor, or with none at all: say so, and how to change it. Only on Windows, where the page cannot ask for the better card by itself */
  tip(c){const e=$('chip'),win=/Windows/.test(navigator.userAgent),d=$('fast');e.hidden=!!window.desk||!(c?.soft||c?.small&&win&&this.by!='touch');$('title').classList.toggle('tip',!e.hidden);if(e.hidden)return;const n=c.name||'the built-in graphics chip';
    e.firstElementChild.textContent=c.soft?'No graphics card in use, so the game will be slow.':`This browser draws with ${n}.`;e.lastElementChild.textContent=c.soft?'Turn it on':'Use a faster card';
    $('fhead').textContent=c.soft?'Turn the graphics card on':'Use the faster graphics card';$('fwhy').textContent=c.soft?'This browser is drawing the game with the processor alone. That is very slow, and usually it is one switch:':`This browser is drawing the game with ${n}, the small chip inside the processor. If this PC also has a bigger graphics card, Windows can hand the game to that one:`;
    const L=c.soft?['Open your browser’s settings and search them for “graphics acceleration”.','Turn it on and restart the browser.','Open the game again.']:['Open Windows Settings, then System, Display, Graphics.','Find your browser in the list, or add it, and set it to High performance.','Close every window of the browser, then open the game again.'];$('fsteps').replaceChildren(...L.map(t=>{const l=document.createElement('li');l.textContent=t;return l}));
    $('fnote').textContent=c.soft?'':'If there is no second card, set Graphics to Auto. The game then finds the best picture that still runs smoothly.';e.lastElementChild.onclick=()=>d.showModal()}
  /** what F3 shows; asked for only while it is up */
  get counting(){return !$('fps').hidden}
  stats(t){$('fps').textContent=t}
  ready(chip){this.tip(chip);$('play').disabled=false;say('play','Play');$('ltext').textContent=this.control();body.dataset.ready='';if(body.dataset.s=='title')$('play').focus({preventScroll:true})}
  /** say what went wrong instead of leaving a stuck progress bar */
  fail(t){$('ltext').textContent=t;$('play').hidden=true}
  control(){return this.duo&&body.dataset.s!='title'?(this.by=='touch'?'Tofu: drag down here. Chef: swipe up there.':'Tofu: arrow keys. Chef: mouse.'):this.cook&&body.dataset.s!='title'?{mouse:'Drag across the tofu to cut it',touch:'Swipe across the tofu to cut it',key:'Arrows aim, up and down tilt, space cuts'}[this.by]:{mouse:'Move the mouse, or use the arrow keys',touch:'Drag left and right to move',key:'Use the left and right arrow keys'}[this.by]}
  sound(){for(const[b,t]of[['snd','sndt'],['snd2','sndt2']]){$(b).setAttribute('aria-pressed',!this.muted);$(t).textContent=this.muted?'Sound off':'Sound on'}}
  showBest(){const n=ORDER.filter(k=>this.bests[k]?.p>0).length,b=this.bests[this.chef];$('best').textContent=n?`${n} of ${ORDER.length} chefs beaten`:b?`Your best: ${bestText(b)}`:''}
  go(){const s=body.dataset.s;if(this.room&&s!='title'){this.goRoom(s);return}if(s=='title'?$('play').disabled:s=='pick'?$('fight').disabled:s!='result'||performance.now()-this.at<350)return;
    // his music is still on its way, or did not arrive the first time: begin the moment it is here
    if(s=='pick'&&this.sel=='julien'&&this.tune.s!='in'&&!this.tune.skip){this.soon=true;$('fight').disabled=true;say('fight','One moment');this.bring();return}
    document.activeElement?.blur?.();cue('flush');this.slice({title:'play',pick:'fight',result:'again'}[s]);if(s=='title'){this.h.choose();return}if(s=='result'&&this.next){const id=this.next;this.next=null;this.h.choose();this.choose(id);return}this.h.play()}
  /** the main button is cut in two. The screen it is on fades a moment later */
  slice(id){const b=$(id),p=b.closest('.scr');cue('slice');b.classList.add('cut');p?.classList.add('going');setTimeout(()=>{b.classList.remove('cut');p?.classList.remove('going')},520)}
  screen(s){const was=body.dataset.s;if(s!='pick')this.soon=false;$('count').classList.remove('go');body.classList.remove('quiet');body.dataset.s=s;{const on=s=='play'||s=='pause'||s=='cine'||s=='result';body.classList.toggle('cook',(this.cook||this.duo)&&on);body.classList.toggle('duo',this.duo&&on)}if(s=='pick'){this.sel=this.chef;this.face0();this.fill()}const on={title:'title',pick:'pick',play:'hud',pause:'pause',result:'result'}[s];for(const i of['title','pick','hud','pause','result'])$(i).inert=i!=on;
    // focus never stays behind on a button that is no longer there
    const f={title:'play',pick:'fight',pause:'resume',result:'again'}[s],a=document.activeElement;if(s=='play'){if(a&&a!=body)a.blur()}else if(f&&(was!=s||a==body)&&!$(f).disabled)$(f).focus({preventScroll:true});
    if(s=='pause')this.why('');if(s=='pause')$('pinfo').textContent=`${Math.floor(this.d)} of 300 cm, ${Math.round(this.p)}% left`;if(s=='title'){this.hint(false);this.hide()}}

  /* ---------- in play ---------- */
  progress(d){this.d=d;if(this.md!=null&&d>this.md)this.hide();const k=Math.min(1,d/300);$('fill').style.transform=`scaleX(${k})`;$('head').style.transform=`translateX(${k*100}%)`}
  /** p = percent left; poly = its outline, so the block in the corner is cut the same way you were */
  left(p,poly){const e=$('left'),[,gone,solid]=$('mini').children,was=this.p,old=this.poly,cut=p<was-.05;this.p=p;this.raw=poly;
    this.poly=!poly?[[-.5,0],[.5,0],[.5,.015*p],[-.5,.015*p]]:cut&&old&&refit(poly,old)||seat(poly);
    const n=p>=99.95?100:Math.min(99,Math.max(1,Math.round(p)));$('lnum').firstChild.nodeValue=n;e.setAttribute('aria-label',n+'% of the tofu left');solid.setAttribute('d',path(this.poly));
    if(cut){gone.setAttribute('d',path(old));this.again(e,'hit');this.again($('hurt'),'go');this.pop(`−${Math.max(1,Math.round(was-p))}%`,this.px,1)}else{gone.setAttribute('d','');e.classList.remove('hit')}}
  /** restart a one-shot animation */
  again(e,c){e.classList.remove(c);void e.offsetWidth;e.classList.add(c)}
  msg(t,ms=2300){const e=$('msg');for(const s of e.children)s.textContent=t;clearTimeout(this.mt);e.classList.remove('off');this.again(e,'on');this.md=this.d+ms/1000*300/56;this.mt=setTimeout(()=>this.hide(),ms*2.5)}
  hide(){const e=$('msg');clearTimeout(this.mt);this.md=null;if(!e.classList.contains('on'))return;e.classList.add('off');e.classList.remove('on');this.mt=setTimeout(()=>e.classList.remove('off'),420)}
  /** a word by the tofu; x = where it is on screen in px, when known. A single digit is the count before play resumes */
  pop(t,x,lost){if(/^\d$/.test(t)){$('count').textContent=t;this.again($('count'),'go');return}const e=$('pop');e.textContent=t;e.classList.toggle('lost',!!lost);e.style.left=x==null?'50%':Math.max(64,Math.min(innerWidth-64,x))+'px';this.again(e,'go')}
  hint(on){const e=$('hint');if(on&&this.known[this.side])return;if(on)e.lastElementChild.textContent=this.control();e.classList.toggle('on',on)}
  /** hide everything that belongs to playing: from the leap onward, and once you are diced. Any screen() brings it back */
  quiet(on=true){body.classList.toggle('quiet',!!on);if(on){this.hint(false);this.hide()}}
  resume(){if(body.dataset.s!='pause'||$('pause').classList.contains('held'))return;this.slice('resume');this.h.pause(false)}
  /** playing the chef: cuts ready (a fraction is the one coming back) out of n, and how far along the big move is */
  cuts(k,n){const e=$('cuts');if(e.children.length!=n)e.innerHTML='<i></i>'.repeat(n);for(let i=0;i<n;i++){const v=Math.max(0,Math.min(1,k-i)),c=e.children[i];if(c.v!==v){c.v=v;c.style.setProperty('--k',v.toFixed(2));c.classList.toggle('full',v>=1)}}}
  fury(k,name){const e=$('special');if(name)e.lastElementChild.textContent=name;k=Math.min(1,k);if(e.k===k)return;e.k=k;e.firstElementChild.style.setProperty('--k',k.toFixed(3));if(k>=1!==e.classList.contains('on')){e.classList.toggle('on',k>=1);if(k>=1)cue('count',1)}}
  /** the line a cut would take, for keys; p: [x0,y0,x1,y1] in px, or null */
  aim(p){const l=$('aim').firstElementChild;l.classList.toggle('on',!!p);if(p)['x1','y1','x2','y2'].forEach((k,i)=>l.setAttribute(k,p[i].toFixed(1)))}
  /** the swipe itself, drawn as it is made: points [x,y] in px, a = how strong */
  trail(P,a){const e=$('aim').lastElementChild;if(!P||P.length<2||a<=0){e.style.opacity=0;return}const L=[],R=[];for(let i=0;i<P.length;i++){const p=P[Math.max(0,i-1)],q=P[Math.min(P.length-1,i+1)],dx=q[0]-p[0],dy=q[1]-p[1],l=Math.hypot(dx,dy)||1,w=4.5*Math.sin(Math.PI*Math.min(1,(i+.6)/P.length));L.push(`${(P[i][0]-dy/l*w).toFixed(1)} ${(P[i][1]+dx/l*w).toFixed(1)}`);R.unshift(`${(P[i][0]+dy/l*w).toFixed(1)} ${(P[i][1]-dx/l*w).toFixed(1)}`)}e.setAttribute('d','M'+L.join('L')+'L'+R.join('L')+'Z');e.style.opacity=a}

  /* ---------- results ---------- */
  /** what is left, inside the outline of the whole block */
  shape(poly){const s=$('shape'),[u,v]=BACK,P=poly&&poly.length?(poly===this.raw&&this.poly)||seat(poly):null;s.setAttribute('viewBox','-.52 -1.65 1.24 1.68');
    s.innerHTML=`<path class="ghost" d="${path(WHOLE)}M-.5 -1.5l${u} ${-v}h1l${-u} ${v}M${.5+u} ${-1.5-v}v1.5L.5 0"/>`+(P?slab(P):'')}
  /** the board as a ruler: n cubes heaped where it ended, the chef's hat at the far end, an earlier best if it was further */
  ruler(d,n,b){const m=b&&!b.p&&b.d>d?b.d:0;$('ruler').innerHTML=[0,1,2,3,4,5,6].map(i=>`<b style="left:${i/6*100}%"></b>`).join('')+'<i id="rfill"></i><svg class="hat" viewBox="0 0 25 24"><path d="M2.6 1.6h19.8l-2 21.900H4.600Z" fill="#f3ead8"/><path d="M7.700 2l.9 15M12.500 2v15M17.300 2l-.9 15M4.200 18.200h16.600" stroke="#b9ab94" stroke-width="1.100" fill="none"/></svg>'+
    `<svg id="heap" viewBox="-1.08 -1.300 2.170 1.330" style="left:clamp(60px,${n3(d/3)}%,calc(100% - 62px))">${heap(n)}</svg>`+(m<40?'<span style="left:0">0</span>':'')+(m>250?'':'<span style="right:0">300 cm</span>')+(m?`<span class="best" style="left:clamp(38px,${n3(m/3)}%,calc(100% - 38px))">best ${m}</span>`:'')}
  result(r){if(this.room){this.match(r);return}$('chefs').textContent='Chefs';$('again').disabled=false;if(this.cook){this.served(r);return}if(this.duo){this.versus(r);return}const win=r.win,p=r.p,b=this.best,I=INFO[this.chef],c=document.querySelector('.card'),set=(i,t)=>{$(i).textContent=t};
    const better=win?(!b||!b.p||p>b.p+1e-6):(!b||(!b.p&&r.d>b.d)),k=RANKS.findIndex(q=>p>=q[0]),cubes=r.pieces||r.cuts+1;
    // winning is graded like tofu; losing names the dish you are now cut for
    const v=win?RANKS[k][1]:r.d<100?'Garnish':r.d<200?'Side dish':'Main course';
    c.classList.remove('hit');c.classList.toggle('wait',!calm.matches);c.classList.toggle('lost',!win);
    set('rtitle',win?'Tofu left':'Diced at');set('runit',win?'%':'cm');set('rrank',v.replace(' ','\n'));$('rrank').classList.toggle('short',v.length<5||/ /.test(v));
    set('rnext',win?(p>=99.95?'Not a single cut':k?`${(RANKS[k-1][0]-p).toFixed(1)}% short of ${RANKS[k-1][1].toLowerCase()}`:'The top grade'):`You are now ${I.d[0].toLowerCase()+I.d.slice(1)}`);set('rsaid',I.say[win?2:1]);
    set('rbest',better?(b?`New best, up from ${b.p?pc(b.p)+'%':b.d+' cm'}`:win?'Your first win':'Your first try'):`Your best: ${bestText(b)}`);$('rbest').classList.toggle('new',better&&!!b);$('rbest').hidden=!win&&!better&&!b.p;
    set('rstats',cap(`${many(r.cuts,'cut','cuts')}, ${many(r.near,'close shave','close shaves')}`));
    $('retry').textContent='Same chef again';this.top=undefined;$('ruler').hidden=win;if(win)this.shape(r.poly);else this.ruler(r.d,cubes,b);
    if(better){this.bests[this.key]=win?{p,d:300}:{p:0,d:r.d};store.set('bests',this.bests);this.showBest()}
    // a win opens the door to the next chef who has not been beaten yet
    this.next=null;if(win){const i=ORDER.indexOf(this.chef),n=[...ORDER.slice(i+1),...ORDER.slice(0,i)].find(q=>!(this.bests[q]?.p>0));this.next=n||null;}say('again',this.next?`Next: ${INFO[this.next].n}`:'Play again');$('retry').hidden=!this.next;
    // lost to the song: carry on from the last quiet place in it, or take it from the first note
    if(r.back){const s=Math.round(r.back);say('again',`Again from ${s/60|0}:${String(s%60).padStart(2,'0')}`);set('retry','From the first note');$('retry').hidden=false;this.top=true}
    const row=(a,n)=>'■'.repeat(a)+'□'.repeat(n-a),tally=`${many(r.cuts,'cut','cuts')}, ${many(r.near,'close shave','close shaves')}`;
    this.text=win?`Extra Firm: ${pc(p)}% of my tofu made it past ${I.n} (${v.toLowerCase()})\n${row(Math.max(1,Math.round(p/10)),10)} ${tally}`:`Extra Firm: ${I.n} turned me into ${I.d.toLowerCase()}, ${300-r.d} cm short\n${row(Math.min(5,Math.floor(r.d/50)),6)} ${tally}`;
    $('rcopy').classList.remove('on');set('copy','Copy result');this.at=performance.now();cue('ending',win);this.screen('result');
    set('rsay',`${win?`${v}. ${pc(p)}% of the tofu left.`:`Diced at ${r.d} of 300 cm. ${v}.`} ${$('rnext').textContent}. ${$('rbest').textContent}.`);
    const goal=win?p:r.d,num=q=>set('rnum',win?pc(q):Math.round(q)),bar=q=>{if(!win)$('rfill').style.transform=`scaleX(${q/300})`};
    if(calm.matches){num(goal);bar(goal);return}
    // count up, then the cubes land (if you lost) and the seal comes down
    const id=this.run=(this.run||0)+1,t0=performance.now()+260,ms=950,late=win?180:680;let shown=-1;num(0);bar(0);
    const f=()=>{if(id!=this.run||body.dataset.s!='result')return;const q=Math.max(0,Math.min(1,(performance.now()-t0)/ms)),x=q<1?goal*(1-(1-q)**2.6):goal;num(x);bar(x);const s=Math.floor(x/goal*18);if(s!=shown&&q>0){shown=s;cue('count',q)}if(q<1){requestAnimationFrame(f);return}
      setTimeout(()=>{if(id!=this.run)return;c.classList.remove('wait');this.again(c,'hit');if(!win)cue('dice',cubes);setTimeout(()=>{if(id!=this.run)return;cue('stamp',win);try{navigator.vibrate?.(30)}catch{}},late)},140)};f()}
  /** the chef's side of it: how long the tofu lasted, or how much of it got through */
  served(r){const win=!r.win,b=this.best,I=INFO[this.chef],c=document.querySelector('.card'),set=(i,t)=>{$(i).textContent=t},t=r.time||0,l=r.win?r.p:0;
    const better=win?(!b||!b.t||t<b.t-.04):(!b||(!b.t&&l<b.l)),q=[.62,.85,1][this.foe],v=win?(t<24*q?'Iron chef':t<34*q?'Head chef':t<45*q?'Line cook':'Dish washer'):l>66?'Bonked':l>33?'Headache':'So close';
    c.classList.remove('hit');c.classList.toggle('wait',!calm.matches);c.classList.remove('lost');set('rtitle',win?'Cut up in':'Tofu that got you');set('runit',win?'s':'%');set('rrank',v.replace(' ','\n'));$('rrank').classList.toggle('short',true);
    set('rnext',win?`Served: ${I.d[0].toLowerCase()+I.d.slice(1)}`:'It hit you right between the eyes');set('rsaid',I.say[win?1:2]);set('rbest',better?(b?`New best, before that ${bestText(b)}`:win?'Your first win':'Your first try'):`Your best: ${bestText(b)}`);$('rbest').classList.toggle('new',better&&!!b);$('rbest').hidden=false;
    set('rstats',cap(`${many(r.cuts,'hit','hits')} from ${many(r.thrown||0,'cut','cuts')}, ${FOES[this.foe].toLowerCase()} tofu`));$('ruler').hidden=true;this.shape(win?null:r.poly);if(better){this.bests[this.key]=win?{t}:{l};store.set('bests',this.bests)}
    this.next=null;say('again','Play again');$('retry').hidden=true;this.text=win?`Extra Firm: as ${I.n} I cut up ${FOES[this.foe].toLowerCase()} tofu in ${t.toFixed(1)} s (${v.toLowerCase()})`:`Extra Firm: ${Math.round(l)}% of the tofu got past ${I.n} and hit me in the head`;
    $('rcopy').classList.remove('on');set('copy','Copy result');this.at=performance.now();cue('ending',win);this.screen('result');set('rsay',`${win?`Cut up in ${t.toFixed(1)} seconds`:`${Math.round(l)}% of the tofu got you`}. ${v}. ${$('rbest').textContent}.`);
    const goal=win?t:l,num=q=>set('rnum',win?q.toFixed(1):pc(q));if(calm.matches){num(goal);return}const id=this.run=(this.run||0)+1,t0=performance.now()+260,ms=850;num(0);let shown=-1;
    const f=()=>{if(id!=this.run||body.dataset.s!='result')return;const q=Math.max(0,Math.min(1,(performance.now()-t0)/ms)),x=q<1?goal*(1-(1-q)**2.6):goal;num(x);const s=Math.floor(q*16);if(s!=shown&&q>0){shown=s;cue('count',q)}if(q<1){requestAnimationFrame(f);return}setTimeout(()=>{if(id!=this.run)return;c.classList.remove('wait');this.again(c,'hit');setTimeout(()=>{if(id==this.run)cue('stamp',win)},180)},140)};f()}
  /** two people: who won, and by how much */
  versus(r){const I=INFO[this.chef],c=document.querySelector('.card'),set=(i,t)=>{$(i).textContent=t},t=r.time||0;c.classList.remove('hit','lost');c.classList.toggle('wait',!calm.matches);this.next=null;$('retry').hidden=true;$('ruler').hidden=true;
    set('rtitle',r.win?'The tofu wins with':`${I.n} wins after`);set('rnum',r.win?pc(r.p):t.toFixed(1));set('runit',r.win?'%':'s');set('rrank',r.win?'Tofu\nwins':'Chef\nwins');$('rrank').classList.add('short');set('rnext',r.win?`${r.d} cm and still standing`:`Served: ${I.d[0].toLowerCase()+I.d.slice(1)}`);set('rsaid',I.say[r.win?2:1]);$('rbest').hidden=true;set('rstats',cap(`${many(r.cuts,'hit','hits')} from ${many(r.thrown||0,'cut','cuts')}`));this.shape(r.win?r.poly:null);
    say('again','Rematch');this.text=r.win?`Extra Firm: two players, and the tofu got past ${I.n} with ${pc(r.p)}% left`:`Extra Firm: two players, and ${I.n} cut up the tofu in ${t.toFixed(1)} s`;$('rcopy').classList.remove('on');set('copy','Copy result');this.at=performance.now();cue('ending',true);this.screen('result');set('rsay',this.text);const id=this.run=(this.run||0)+1;setTimeout(()=>{if(id!=this.run)return;c.classList.remove('wait');this.again(c,'hit');setTimeout(()=>{if(id==this.run)cue('stamp',true)},180)},500)}
  /* ---------- two friends, two screens (net.js) ---------- */
  /** the way in: a button on the title, and a card with a new room or the code of one. Hidden where there is no room server */
  friends(){const M=$('meet'),F=$('friend'),on=!!document.querySelector('meta[name=rooms]'),shut=()=>M.close();F.hidden=!on;$('title').classList.toggle('two',on);if(!on)return;
    {const c=new URLSearchParams(location.search).get('room');if(c)$('how').textContent=`Your friend is waiting for you in room ${c.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8)}. One of you is the tofu, the other one is the chef.`}
    F.onclick=()=>this.meet();$('mno').onclick=shut;$('mnew').onclick=()=>{this.slice('mnew');cue('flush');setTimeout(()=>{shut();this.h.net.create()},260)};
    $('mcode').oninput=e=>{const c=e.target;$('merr').textContent='';const v=/ROOM=|\/R\//i.test(c.value)?c.value:c.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8);if(v!=c.value)c.value=v};
    $('mform').onsubmit=e=>{e.preventDefault();const v=$('mcode').value,m=v.toUpperCase().match(/(?:ROOM=|\/R\/)([A-Z0-9]{4,8})/),c=m?m[1]:v;if(c.length<4){$('merr').textContent='The code has five letters. Your friend sees it in the room.';$('mcode').focus();return}shut();this.h.net.join(c)}}
  /** why: what went wrong with the last room */
  meet(why=''){$('merr').textContent=why;$('mcode').value='';if(!$('meet').open)$('meet').showModal();$('mnew').focus({preventScroll:true})}
  /** something in the room has changed: who is there, who plays what, who is ready */
  inRoom(){const R=this.room;body.classList.toggle('inroom',!!R);$('back').lastElementChild.textContent=R?'Leave room':'Title';$('quit').textContent=R?'End the match':'Quit to title';if(!R){this.side=store.get('side','tofu');this.label('fight','Start',false);return}
    this.side=R.side;const s=body.dataset.s;if(s=='pick')this.fill();else if(s=='result')this.waits()}
  get friendly(){const R=this.room,they=R.side=='tofu'?'the chef':'the tofu';if(!R.open)return R.note||'Opening the room.';
    return R.them==''?(R.note||(R.known?'Your friend has left. The room stays open for them.':'Send your friend the link. When they open it, they are in this room with you.')):R.them=='load'||R.them=='wait'?'Your friend is opening the game.':R.note||(R.them=='away'?'Your friend is in another tab or app right now.':R.ready.them?'Your friend is ready.':R.ready.me?'Waiting for your friend to press Ready.':`Your friend is here and plays ${they}.`)}
  /** the words of the select screen while in a room */
  lobby(){const R=this.room,I=INFO[this.sel],touch=this.by=='touch';$('plevel').textContent=R.score[0]+R.score[1]?`You ${R.score[0]}, your friend ${R.score[1]}`:'Two players, two screens';
    $('pfight').textContent=R.side=='tofu'?`You are the tofu: get across the board and hit your friend in the head. ${{mouse:'Move the mouse, or use the arrow keys.',touch:'Drag left and right to move.',key:'Use the left and right arrow keys.'}[this.by]}`:`You are ${I.n}. ${I.w} Big move: ${I.xt[0].toLowerCase()+I.xt.slice(1)}.`;
    $('rcode').textContent=R.code;$('rfriend').textContent=this.friendly;$('roomline').dataset.is=!R.open||!R.them?'no':R.ready.them?'yes':'here';
    for(const f of $('faces').children){f.setAttribute('aria-pressed',f.dataset.id==this.sel);f.classList.remove('won')}
    const share=touch&&navigator.share;this.label('fight',!R.them?(this.told>performance.now()?'Link copied':share?'Send link':'Copy link'):R.ready.me?'Waiting':'Ready',!R.open||!!R.them&&R.ready.me)}
  label(id,t,off){const b=$(id);if(b.querySelector('b').textContent!=t)say(id,t);b.disabled=off;b.classList.toggle('waits',t=='Waiting')}
  /** the main button in a room, before and after a match */
  goRoom(s){const R=this.room,N=this.h.net,b=s=='pick'?'fight':s=='result'?'again':'';if(!b||$(b).disabled||s=='result'&&performance.now()-this.at<350)return;document.activeElement?.blur?.();
    if(s=='pick'&&!R.them){this.invite();return}if(s=='result'&&!R.them){N.back();return}cue('flush');this.slice(b);if(s=='pick')N.go();else N.again()}
  async invite(){const R=this.room,done=()=>{this.told=performance.now()+2200;this.lobby();setTimeout(()=>{if(this.room&&body.dataset.s=='pick')this.fill()},2300)};if(this.by=='touch'&&navigator.share){try{await navigator.share({title:'Extra Firm',text:`Play Extra Firm with me, room ${R.code}`,url:R.link});return}catch(e){if(e.name=='AbortError')return}}
    try{await navigator.clipboard.writeText(R.link);done();return}catch{}const t=$('rlink');t.hidden=false;t.value=R.link;t.focus({preventScroll:true});t.select();try{if(document.execCommand('copy')){t.hidden=true;done()}}catch{}}
  /** the pause screen says who has stopped the clock. Without a line there is nothing to resume */
  why(w){const held=w=='line'||w=='gone'||w=='slow',T={them:['Paused','Your friend has stopped the clock.'],line:['One moment','The connection broke. Trying to get it back.'],gone:['One moment','Your friend’s connection broke. Waiting for them to come back.'],slow:['One moment','Nothing is coming through from your friend. Waiting.']}[w];$('pause').classList.toggle('held',held);$('resume').disabled=held;$('ptitle').textContent=T?T[0]:'Paused';if(T)$('pinfo').textContent=T[1]}
  /** a match between two screens is over: r.win is the tofu's */
  match(r){const R=this.room,me=R.side,won=r.win==(me=='tofu'),I=INFO[this.chef],c=document.querySelector('.card'),set=(i,t)=>{$(i).textContent=t},t=r.time||0,dish=`${I.d[0].toLowerCase()+I.d.slice(1)}`;c.classList.remove('hit','lost');c.classList.toggle('wait',!calm.matches);$('ruler').hidden=true;
    set('rtitle',r.win?(me=='tofu'?'You got through with':'The tofu got through with'):me=='tofu'?'Cut up after':'You cut it up in');set('rnum',r.win?pc(r.p):t.toFixed(1));set('runit',r.win?'%':'s');set('rrank',won?'You\nwin':'You\nlose');$('rrank').classList.add('short');
    set('rnext',r.win?(me=='tofu'?`Your friend is hit right between the eyes`:'It hit you right between the eyes'):me=='tofu'?`Your friend serves you as ${dish}`:`Served: ${dish}`);set('rsaid',I.say[r.win?2:1]);set('rstats',cap(`${many(r.cuts,'hit','hits')} from ${many(r.thrown||0,'cut','cuts')}`));this.shape(r.win?r.poly:null);
    this.next=null;set('retry','Swap sides');$('retry').hidden=false;$('chefs').textContent='Room';this.text=won?`Extra Firm: I beat my friend as ${me=='tofu'?'the tofu':I.n}, ${r.win?`with ${pc(r.p)}% of the tofu left`:`in ${t.toFixed(1)} s`}`:`Extra Firm: my friend beat me as ${me=='tofu'?I.n:'the tofu'}`;$('rcopy').classList.remove('on');set('copy','Copy result');
    this.at=performance.now();cue('ending',won);this.screen('result');this.waits();set('rsay',`${won?'You win':'You lose'}. ${$('rnext').textContent}. ${$('rbest').textContent}`);const id=this.run=(this.run||0)+1;setTimeout(()=>{if(id!=this.run)return;c.classList.remove('wait');this.again(c,'hit');setTimeout(()=>{if(id==this.run)cue('stamp',won)},180)},500)}
  /** on the results card: the score between the two, and what the other one is up to */
  waits(){const R=this.room;$('rbest').hidden=false;$('rbest').classList.toggle('new',R.ready.them);$('rbest').textContent=`You ${R.score[0]}, your friend ${R.score[1]}. ${!R.them?'Your friend has left.':R.ready.them?'Your friend wants a rematch!':R.ready.me?'Waiting for your friend.':''}`;this.label('again',!R.them?'Back to the room':R.ready.me?'Waiting':'Rematch',!!R.them&&R.ready.me);$('retry').hidden=!R.them||R.ready.me}
  async copy(){const b=$('copy'),done=t=>{b.textContent=t;clearTimeout(this.ct);this.ct=setTimeout(()=>{b.textContent='Copy result'},1800)};
    try{await navigator.clipboard.writeText(this.text);done('Copied');return}catch{}
    // some frames refuse the clipboard: try the old way, and failing that show the text to copy by hand
    const t=$('rcopy');t.value=this.text;t.classList.add('on');t.focus({preventScroll:true});t.select();let ok=false;try{ok=document.execCommand('copy')}catch{}
    if(ok){t.classList.remove('on');b.focus({preventScroll:true});done('Copied')}else done('Select and copy')}
}
