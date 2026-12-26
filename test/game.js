// Extra Firm: the glue. State, the frame, hit feedback, quality, pausing and recovery.
// What attacks when: waves.js. How the block moves and is cut: play-block.js. Cameras: play-cam.js. Endings: play-end.js.
import * as THREE from 'three';
import {knifeParts} from './cast-rig.js';
import {Cast,MOOD,ORDER,fetchChef} from './play-cast.js';
import {buildKitchen,buildEnv,envSoon,noiseTex} from './kitchen.js';
import {buildLights} from './lights.js';
import {FX} from './fx.js';
import {Post} from './post.js';
import {LITE,Straight} from './lite.js';
import {bakeRoom} from './lite-room.js';
import {tex as roomTex,U as roomU} from './room-mat.js';
import {Sound} from './audio.js';
import {UI} from './ui.js';
import * as T from './tofu.js';
import {newBlock,outline,matrix,carve,stepBlock,jiggle,gap,DEAD} from './play-block.js';
import {Director,WAVES,phaseAt,GOAL,leans,unsafe} from './waves.js';
import {Cameras,clamp,lerp,ss,ex} from './play-cam.js';
import {Input} from './play-input.js';
import {Quality,Sharp,Gate,GpuClock,card,power} from './play-quality.js';
import {Ready,meshes,shown} from './play-ready.js';
import {made} from './play-made.js';
import {buildDish} from './dish.js';
import {heat} from './fx-heat.js';
import {Tempo} from './play-tempo.js';
import {Blades} from './play-slash.js';
import {Ending,WIN} from './play-end.js';
import {Cook} from './atk.js';
import {INFO} from './cast-info.js';
import {DONE,stand} from './atk-duel.js';
import {Online,rooms,invited} from './net.js';
import {Song,Lobby,BEAT,T0,bar} from './song.js';
import {SongDirector,PARTS,again,warp,snap,DROP,BLOW,LAST} from './waves-song.js';
import {Shrine,OPEN} from './play-shrine.js';

const {min,max,sin,cos,PI,random,abs,exp,hypot,sign}=Math, V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), $=i=>document.getElementById(i);
const CHEFZ=-33.2, POSTER=200, zAt=d=>-26*d/GOAL, calm=matchMedia('(prefers-reduced-motion:reduce)').matches, touchy=LITE.on;
const snd=new Sound(), tempo=new Tempo(), ui=new UI({play,pause,title,choose,pick,flourish:()=>show_(),special:()=>cook?.special(),mute:m=>{snd.mute(m);if(!m&&!snd.c)snd.start();if(!m&&S.song&&!paused&&song.mute)song.play(song.t)},quality:q=>applyQ(q),pace:v=>{quality.limit=!touchy&&v!='full';quality.every=1;quality.pace();quality.reopen()},
  // the music for the last fight
  tune:()=>song.load(),
  // two friends on two screens (net.js)
  get net(){return net}});snd.on=!ui.muted;const song=new Song(snd),lobby=new Lobby(snd);
// sound may only begin with a touch or a key: the first one anywhere starts the music on the title
for(const e of['pointerdown','keydown'])addEventListener(e,()=>{if(snd.on&&!snd.c)snd.start();lobby.want(idle())},{capture:true,passive:true});
const idle=()=>S.mode=='load'||S.mode=='title'||S.mode=='pick';
const clean=()=>({cuts:0,near:0,pieces:1,shown:null,sh:0,flash:0,red:0,shT:0,shatter:0,pct:100,fix:null,j:[0,0,0,0],jv:[0,0,0],intro:0,wt:0,lt:0,zo:0,popT:0,slowT:0,hintT:0,due:null,dark:0,darkT:0,off:[],thrown:0,song:0,t0:0,end:0,pulse:0,beat:-1,rungT:-1,rang:0,skipped:0});
/** everything about the run; the block, the director and the endings all work on this one object */
const S={...newBlock(),...clean(),mode:'load',side:'tofu',id:ui.chef,W:WAVES[ui.chef],t:0,time:0,d:0,phase:-1,next:0,ev:[],hits:[],burns:[],fly:[],fin:0,ease:1,fails:0};

let R,chip,rdy,gate,clock,cast,cook,run0,scene,cam,cams,post,chef,act,kit,lights,fx,frags,tofu,tofuMat,dir,blades,input,ending,W=0,H=0,Q=2,scale=1,ready=false,paused=false,lost=false,fade=0,expo=1,from=null,tuned,back=0,shrine,net=null,clockAt=0;
const tofuZ=()=>zAt(S.d)+S.zo;
/** let the page paint and answer before the next heavy piece of work */
const breathe=()=>new Promise(r=>{let d=0;const go=()=>{if(!d){d=1;setTimeout(r,0)}};requestAnimationFrame(go);setTimeout(go,90)});
const stage=async(p,text)=>{ui.load(p,text);await breathe()};

/* ---------- loading ----------
   Everything that takes time runs side by side: files, the shapes of the kitchen (on another thread), shaders (built by the browser on
   threads of its own from the moment the thing they are for exists). The title opens as soon as what it shows is there; the rest is
   made ready behind it, see later(). */
async function boot(){
  if(rooms()){net=new Online(far);if(invited())net.join(invited())}
  await stage(.03,'Sharpening the knives');
  R=new THREE.WebGLRenderer({canvas:$('c'),antialias:LITE.on&&LITE.aa,powerPreference:'high-performance',stencil:false});LITE.R=R;R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFShadowMap;R.info.autoReset=false;
  R.debug.checkShaderErrors=!!window.HOLD; // asking whether a shader is all right makes the page wait for it: only in tests
  chip=card(R.getContext());gate=new Gate(R.getContext());clock=new GpuClock(R.getContext());
  scene=new THREE.Scene();scene.background=new THREE.Color(0x030202);scene.fog=new THREE.FogExp2(0x070504,.0125);scene.environmentIntensity=.85;cam=new THREE.PerspectiveCamera(51,1,.1,140);cams=new Cameras(cam,calm);
  lights=buildLights(scene);post=LITE.on?new Straight(R,lights):new Post(R);expo=post.fin?.uniforms?.expo?.value??1;rdy=new Ready(R,scene,cam);
  const guess=touchy||chip.small?1:chip.soft?0:2,jobs=[],soon=(L,o)=>jobs.push(rdy.build(L,o));Q=touchy?0:ui.q=='auto'?guess:+ui.q;if(touchy)quality.power=power(chip.raw);
  const shine=envSoon(R,rdy.px);passes(Q).forEach(p=>soon(...p));
  await stage(.08,'Laying out the kitchen');kit=buildKitchen(Q,null,await made('set'));scene.add(kit.group);if(LITE.on)bakeRoom(R,roomTex,roomU.uDet.value,lights.key);kit.shatter(0,0);scene.environment=buildEnv(R,shine);soon(meshes(kit.group,shown));
  await stage(.30,'Waking the chef');cast=new Cast(CHEFZ,touchy?2:3);const first=await cast.get(S.id);cast.use(scene,first);chef=first.chef;act=first.act;chef.lump.visible=false;soon(meshes(chef.group,shown));
  await stage(.42,'Pressing the tofu');fx=new FX(scene,scene.environment);{const K=knifeParts('fleche');fx.darts.use([[K.blade,K.steel],[K.fg,K.horn]])}
  T.skin(await made('skin'));const bump=noiseTex();bump.repeat.set(2,2);tofuMat=T.tofuMaterial(bump,true);tofu=new THREE.Mesh(T.tofuGeometry(S.poly),tofuMat);tofu.customDepthMaterial=T.tofuDepth();tofu.castShadow=tofu.receiveShadow=true;tofu.frustumCulled=false;tofu.matrixAutoUpdate=false;scene.add(tofu);
  frags=new T.Frags(scene,T.tofuMaterial(bump),bits);
  dir=new Director(S,random,cues);blades=new Blades({S,fx,act,snd,z:tofuZ,chefZ:CHEFZ});fx.onWater=(x,z,a)=>kit.ripple(x,z,a);
  input=new Input(S,{active:()=>S.mode=='play'&&!paused&&S.side!='chef',other:e=>S.side=='duo'&&cook.mine(e),perPixel:()=>cams.perPixel(),camX:()=>cams.x,tap:()=>{if(S.mode=='win'||S.mode=='dead')skip()},pause:()=>{if(S.mode!='play')return;if(!paused)pause(true);else if(document.body.dataset.s=='pause')ui.resume();else ui.screen('pause')},on:()=>S.mode=='play'});
  run0=dir;tuned=new SongDirector(S,random,cues);cook=new Cook({S,scene,cam,cams,fx,snd,ui,tofu,blades,kit,cues,z:tofuZ,active:()=>S.mode=='play'&&!paused&&!(S.intro>0),compile,won:()=>{cook.end();S.side='duo';win()}});
  ending=new Ending({back:()=>back,lights,cook,S,act,chef,fx,snd,ui,frags,cams,cam,tempo,kit,scene,mesh:tofu,zAt});
  shrine=new Shrine(kit,{lights,fx,cams});
  // small shaders all of them, and the title shows off with a slash after a second
  dress(first);const small=[tofu,...meshes(fx.root,o=>o.name!='fx-dart')];soon(small);soon(meshes(heat.scene),{scene:heat.scene});
  quality.limit=!touchy&&ui.pace!='full';quality.choose(ui.q,guess,chip.small||chip.soft?2:0);title();step(0);
  let there=false;Promise.all(jobs).then(()=>{there=true});while(!there){const[k,n]=rdy.count;ui.load(.5+.42*k/max(1,n),'Warming up the grill');await new Promise(r=>setTimeout(r,50))}
  await stage(.93,'Setting the table');for(const L of[meshes(kit.group,shown),meshes(chef.group,shown),small]){rdy.touch(L);await breathe()}rdy.touch(meshes(heat.scene),{scene:heat.scene});post.touch(Q,rdy.px);
  draw();ready=true;gate.lost();ui.load(1,'Ready');ui.ready(chip);window.ready=1;last=performance.now();requestAnimationFrame(loop);shine.dispose();if(window.desk&&snd.on){snd.start();lobby.want(true)}if(net?.at)net.arrive();later()}
/** the passes that make the finished picture, as lists for Ready.build */
const passes=q=>{const[a,b]=post.mats(q),o={scene:post.s,cam:post.cam};return[[a,o],[b,{...o,to:null}]]};
/** between two pictures, when there is time: never two heavy things in one frame */
const lull=()=>new Promise(r=>requestAnimationFrame(()=>setTimeout(r,S.mode=='play'?30:0)));
/** what only turns up later: cut faces, the last phase, the endings, the other levels of quality, the dish, the dining hall */
let run=0;
async function later(){
  const me=++run,on=()=>me==run&&!lost,slow=async L=>{for(const o of L){await lull();if(!on())return;rdy.touch([o]);quality.rest()}};
  const cut=new THREE.Mesh(new THREE.BoxGeometry(.3,.3,.3),frags.m);cut.castShadow=cut.receiveShadow=true;
  await rdy.build([cut]);await slow([cut]);if(!on())return;
  const rest=meshes(scene,o=>!rdy.done.has(o)&&o.name!='depth');await rdy.build(rest);await slow(rest);
  if(!touchy)for(const q of[1,0,2])if(q!=Q&&on()){await Promise.all(passes(q).map(p=>rdy.build(...p)));await lull();if(on()){post.touch(q,rdy.px);quality.rest()}}
  await spread(S.id);await summon();if(touchy||!on())return;
  await cook.ready();if(navigator.connection?.saveData)return;
  // the other chefs' files, one after another, so that choosing one takes a moment and not a download
  for(const id of ORDER){while(S.mode=='play')await new Promise(r=>setTimeout(r,1500));if(!cast.have.has(id))await fetchChef(id).catch(()=>{})}}
/** his dish, laid once out of sight: when it is served for real everything in it is known */
let laid=null;
async function spread(id){if(laid?.id===id)return;const old=laid,d=laid={id,...buildDish(id,[],frags.m)},L=meshes(d.group);await rdy.build(L);if(laid!==d)return;for(let i=0;i<L.length;i+=6){await lull();if(laid!==d)return;rdy.touch(L.slice(i,i+6));quality.rest()}old?.drop()}

/** what Julien keeps behind his wall, made ready while nobody is looking */
const summon=()=>S.id=='julien'?shrine.prepare(async L=>{await rdy.build(L);for(const o of L){await lull();rdy.touch([o]);quality.rest()}}):null;

/* ---------- changing the chef ---------- */
let want=null;
function dress(o){cast.use(scene,o);chef=o.chef;act=o.act;S.id=o.id;S.W=WAVES[o.id];const m=lights.mood=MOOD[o.id];fx.hands(chef);fx.tint(...m.tint);kit.mood?.(o.id);for(const g of[blades?.g,ending?.g])if(g){g.act=act;g.chef=chef}act.reset();act.update(1/60,V(0,0,-10));chef.lump.visible=false;cams.measure(chef);act.setQ?.(Q);chef.setQ?.(Q);snd.voice?.(o.id)}
const compile=async g=>{const L=meshes(g);await rdy.build(L);rdy.touch(L)};
/** bring somebody out; resolves to true when they are standing there */
async function pick(id){want=id;if(S.id==id&&cast.cur?.id==id){ui.shown(id);return true}ui.waiting(id);try{const o=await cast.get(id,compile);if(want!==id)return false;dress(o);S.flash=.22;show_();ui.shown(id);spread(id).then(summon);return true}catch(e){console.error(e);if(want===id){want=S.id;ui.missing(id)}return false}}
/** a move to say hello with */
function show_(){if(!act||S.mode!='pick')return;const th=(random()<.5?-1:1)*.35,d=.42;S.ev=[];if(act.duo){act.gridUp();dir.at(S.time+d,()=>{act.gridStrike();snd.swing(0,1);S.sh=max(S.sh,.35)})}else{act.windup('R',th,0,d);dir.at(S.time+d,()=>{act.strike('R',th,0);snd.swing(0);S.sh=max(S.sh,.25)})}}

/* ---------- quality and size ---------- */
const quality=touchy?new Sharp(setSharp):new Quality(setLevel);
/** phones: mp millions of pixels. What is in the picture stays the same */
function setSharp(mp){scale=mp;if(!R||!post)return;if(!lights.key.shadow.map){lights.shadow(quality.power>2.5?1024:768);kit.setQ?.(0);act?.setQ?.(0);chef?.setQ?.(0)}size()}
function setLevel(q,s){Q=q;scale=s;if(!R||!post)return;post.samples=[0,2,4][q];post.dof=q>0;lights.shadow([768,1536,2048][q]);kit.setQ?.(q);act?.setQ?.(q);chef?.setQ?.(q);size()}
function applyQ(q){if(R)quality.choose(q,touchy||chip.small?1:chip.soft?0:2,chip.small||chip.soft?2:0)}
function size(){W=innerWidth||1;H=innerHeight||1;const cap=[.65e6,1.25e6,2.2e6][Q];let d=min(devicePixelRatio||1,[1,1.5,2][Q]);d=min(d,Math.sqrt(cap/(W*H)))*scale;
  if(touchy)d=max(1,min(devicePixelRatio||1,2.6,Math.sqrt(scale*1e6/(W*H))));
  R.setPixelRatio(d);R.setSize(W,H,false);post.size(max(2,Math.floor(W*d)),max(2,Math.floor(H*d)));cam.aspect=W/H;cams.size(W,H);{const a=document.querySelector('.lock')?.getBoundingClientRect(),b=document.querySelector('.deck')?.getBoundingClientRect();if(a?.height&&b?.height)cams.safe={t:clamp(a.bottom/H,.12,.4),b:clamp(b.top/H,.5,.9),l:clamp(a.right/W,.2,.6)}}if(fx.dustM?.uniforms.px)fx.dustM.uniforms.px.value=H*d}

/* ---------- run control ---------- */
function clearRun(){if(shrine?.on)shrine.off();hush();cook?.end();dir=run0;S.side='tofu';ending?.clear();blades.clear();fx.clear();frags.clear();tempo.clear();dir.reset();input.reset();Object.assign(S,newBlock(),clean(),{fly:S.fly});rebuild();tofu.visible=true;act.reset();kit.shatter(0,0);chef.lump.visible=false;cams.snap=true;cams.off=[0,0];cams.roll=0}
/** from here on the song keeps the time. t0: where in it; d: whose table is played */
function sing(t0,d){S.song=1;S.ease=1;snd.under(true);lights.mood=MOOD.song;fx.air.low.value=1;fx.air.embM.uniforms.more.value=2.1;if(d){dir=d;S.W=PARTS;d.reset(t0);if(!t0){act.gone.fill(99);S.flash=.3;S.hintT=11}}else{S.time=S.t0=t0;cook.duel.snap=snap}if(net?.far)song.lead(t0);else song.play(t0,undefined,t0?.7:.012)}
/** and back to the kitchen's own time */
function hush(){if(cook)cook.duel.snap=null;if(!S.song)return;S.song=0;S.W=WAVES[S.id];song.stop(.5);snd.under(false);lights.mood=MOOD[S.id];lights.beat=act.beat=0;fx.air.low.value=0;fx.air.embM.uniforms.more.value=1;tempo.clear()}
/** the chefs, one at a time, on their own in their kitchen */
function choose(){if(!ready||lost)return;paused=false;back=0;clearRun();S.mode='pick';S.d=0;tofu.visible=false;from=null;fade=.7;snd.start();ui.screen('pick');quality.reopen();show_()}
function title(){if(!R)return;if(net?.at&&ready)net.leave();if(snd.c&&snd.held)snd.start();paused=false;back=0;clearRun();S.mode='title';S.d=POSTER;S.x=S.tx=.62;S.next=.9;from=null;fade=ready?1:0;ui.screen('title');quality.reopen()}
/** the same board from the other end */
async function serve(){const duo=ui.duo;if(cook.busy)return;if(!duo&&!cook.hall){cook.busy=1;ui.busy(true);await breathe();await cook.ready();ui.busy(false);cook.busy=0}deal(duo,ui.sung)}
/** duo: two people, seen from the tofu's end; far: one of them sits at another screen */
function deal(duo,sung,far=null){snd.start();clearRun();S.mode='play';S.ease=1;paused=false;quality.lock();cook.begin(chef,act,S.id,ui.foe,duo,far);dir=cook.duel;if(sung)sing(bar(23)-1.25);S.intro=S.len=1.25;if(far)S.count=3,S.countT=0;fade=1;cams.snap=true;ui.screen('play');ui.progress(0);ui.px=null;show();if(!duo)ui.msg('Cut it up before it reaches you',2600);ui.hint(true);S.hintT=5;last=performance.now()}
/** top: from the first note, whatever happened before */
function play(top){if(!ready||lost||want&&want!=S.id)return;if(ui.cook||ui.duo){serve();return}const was=S.mode,t0=top===true?0:back;snd.start();const z=tofuZ(),x=S.x,shot={p:cam.position.clone(),q:cam.quaternion.clone(),f:cam.fov,o:[...cams.off]};
  clearRun();S.mode='play';S.ease=1+.05*min(3,S.fails);paused=false;quality.lock();
  // from the poster the camera sweeps back down the board and the block with it; a restart cuts straight there
  if(ui.sung){sing(t0,tuned);from=t0?null:shot;S.intro=S.len=t0?.9:5.4;if(t0)fade=1}
  else if(was=='title'){from=shot;S.intro=S.len=1.55;S.zo=S.zo0=z;S.xo=x}else{from=null;S.intro=S.len=.75;fade=1}
  ui.screen('play');ui.progress(0);ui.px=null;show();ui.hint(true);S.hintT=max(S.hintT,4.6);last=performance.now()}
/** where the block is on screen, in css pixels from the left */
const blockX=()=>S.side=='chef'?cook.over(S.x+S.ox,1)[0]:W/2+(S.x+S.ox-cams.x)/cams.perPixel();
/** the block in the corner of the HUD and on the results card */
const show=()=>{S.shown=S.poly;ui.left(S.pct,S.poly)};
/** Resuming counts three, two, one with the world standing still, then eases in. The hand can already take hold. */
function pause(p,why){if(net?.on&&why===undefined){net.pause(p);return}if(p&&paused&&S.mode=='play'){ui.why(why);return}if(S.mode!='play'||p===paused||lost)return;paused=p;S.count=0;tempo.clear();ui.screen(p?'pause':'play');if(p){if(why)ui.why(why);input.release();if(S.song){song.stop(.02);snd.cancel();for(const h of S.hits)h.rung=0;S.rungT=-1;if(dir===tuned&&S.time<cracks())S.rang=0}snd.c?.suspend?.()}else{last=performance.now();snd.start();S.count=3;S.countT=0;
    // the song leads back in from a little before; the world waits until it gets to where it was. On the far side of a match all this comes with the pictures
    if(net?.far){if(S.song)song.lead(S.time)}else if(S.song)song.play(S.time-1.2,undefined,.9);else tempo.hit(1.2,0,.45)}}
function countdown(rdt){const n=3-Math.floor(S.countT/.4);S.countT+=rdt;if(n<1){S.count=0;return}if(n<=S.count){ui.pop(String(n));S.count=n-1||.5}}
function skip(){if(ending.skip()){S.skipped=1;rite(0);draw();return true}return false}
const rebuild=()=>{tofu.geometry.dispose();tofu.geometry=T.tofuGeometry(S.poly);S.pct=T.area(S.poly)/T.AREA0*100};
function win(){back=0;tempo.clear();S.end=S.time;S.took=S.time-S.t0;S.thrown=cook.duel.thrown;Object.assign(S,S.fix);S.mode='win';net?.finish(true);if(S.side=='tofu')S.fails=0;S.hits=[];S.ev=[];blades.clear();ui.hint(false);ui.hide();ui.screen('cine');ui.quiet?.(true);ending.start('win')}
function lose(){S.end=S.time;act.back?.();back=S.song&&S.side=='tofu'?again(S.time):0;if(S.song){tempo.clear();song.sink(S.side=='tofu'?.13:.34,1)}S.took=S.time-S.t0;S.thrown=cook.duel.thrown;Object.assign(S,S.fix);S.mode='dead';net?.finish(false);S.lt=0;if(S.side=='tofu')S.fails++;S.ev=[];ui.hint(false);ui.hide();ui.quiet?.(true);ending.start('lose')}

/* ---------- two screens (net.js) ---------- */
const far={S,ui,duel:()=>cook.duel,special:()=>cook.special(),ready:()=>ready&&!lost,sung:()=>ui.sung,song:()=>song.t,lobby:()=>{if(ready)choose()},follow:id=>ui.follow(id),stop:()=>{if(ready){back=0;clearRun();paused=false}},pause,
  /** everything a match with this chef needs on this side of the board */
  async fetch(id,side){if(!ready||!await pick(id))return false;if(side=='chef'&&!cook.hall){ui.busy(true);await breathe();await cook.ready();ui.busy(false)}if(id=='julien')await ui.music();return S.id==id},
  start(host,sung){if(!ready||lost||!host&&!cook.hall)return false;deal(host,sung,net);return true},
  /** nothing is in the air any more */
  clear(){for(const h of S.hits)h.dead=1;S.hits=[];S.ev=[];S.burns=[];S.due=null;S.led=null;blades.clear();S.darkT=0},
  /** the block as the other side describes it, after a break */
  stand(m){S.time=m.t;S.d=m.d;S.cuts=m.cuts;S.near=m.near;stand(S,m.s);rebuild();show();const E=cook.duel;E.news=[];E.sent=m.a;E.bigs=m.b;E.twin=m.tw||0;E.say('twin',m.tw>0?1:0)},
  end(won,f){S.fix=f;S.led=null;won?cook.leap():lose()},
  out(why){if(ready)title();ui.meet(why)}};

/* ---------- what the director asks for ---------- */
const hand=(l,i)=>!act.two?'R':l.blind?(l.hand??=l.x>act.x?'L':'R'):l.hand??=act.hand(l.th+(i%2?-.01:.01));
const cues={
  phase(i,p){if(p.msg)ui.msg(p.msg,S.song?1100:2600);S.darkT=p.dark?1:p.dim||0;if(p.dark&&S.dark<.3)snd.blow?.();if(p.burst||p.mix)act.xt=0;if(p.two&&!act.two)dir.at(S.time+.1,()=>{act.draw();snd.draw?.()})},
  windup(l,i,d){if(!l.blind)act.xt*=.5;if(l.w&&act.duo&&!i&&d>.15){act.gridUp();act.both=1}else act.windup(hand(l,i),l.th,l.x,d)},
  strike(h,i){if(h.w&&act.both){act.both=0;act.xt=clamp(h.x,-1.6,1.6);act.slam(h.x,h.w)}else act.strike(hand(h,i),h.th,h.x);if(!S.song||h.T>.9||h.big>.6)snd.swing(h.x/2.6,h.w?1:0)},
  rowUp(){act.windup('R',.25,0,S.song?.3:.4);if(!S.song)snd.charge(.46,7)},rowStrike(L){act.strike('R',L?.[0].th||.2,0);snd.swing(0,1)},
  row(L){L.forEach((h,i)=>{h.quiet=i%2;blades.fly(h)})},
  fumble(h){act.strike('R',h.th,h.x);blades.fly(h);dir.at(S.time+.12,()=>{act.oops();ui.pop('Oops!');snd.clatter?.()})},
  burn(b){b.out=1;const z=tofuZ();for(let i=0;i<3;i++)fx.burst(V(b.x,.2+i*.3,z+.3),V(0,2.2,.4),6,2.6,'sp');snd.hiss?.(1);resolve([b],null,[])},cold(b){b.out=1},
  stepTo(h,i){act.xt=clamp(h.x-(hand(h,i)=='L'?1:-1)*.9,-3,3)},
  slash(h){h.hang?blades.hang(h):blades.fly(h)},
  slashes(L){for(const h of L)blades.hang(h,false);if(S.song)blades.release(L);S.due=L[0];snd.charge(L[0].t-S.time,L.length)},
  gridUp(){act.gridUp()},gridStrike(){act.gridStrike();snd.swing(0,1);snd.cage()},cage(h){blades.cage(h)},
  shatterUp(){act.gridUp()},
  shatter(){act.gridStrike();snd.crash();S.sh=1.2;S.flash=max(S.flash,.5);S.shT=.001;act.lean=.16;act.zt=.9;cams.jolt(0,-3,4);tempo.hit(.08,.04);tempo.hit(.30,.32,.45);try{navigator.vibrate?.([50,30,70])}catch{}},
  /* what only the song asks for */
  knife(i){act.gone[i]=1;S.pulse=max(S.pulse,.35)},
  gather(i,n){act.windup('R',(i%2?-.3:.3),0,.12);blades.gather(n);S.pulse=max(S.pulse,.45);if(!i&&shrine.ready){S.sh=1.2;S.flash=max(S.flash,.4);cams.jolt(0,-3,4);try{navigator.vibrate?.([50,30,90])}catch{}}},
  hush(){S.darkT=1;S.still=1;act.gridUp();for(const f of fx.fires.l)if(f.on)fx.fires.end(f)},
  brace(){act.windup('R',.3,0,.12)},
  drop(){S.darkT=0;S.dark*=.25;S.still=0;act.gridStrike();S.sh=1.25;S.flash=max(S.flash,.55);if(!shrine.on)S.shT=.001;S.pulse=1.6;act.lean=.16;act.zt=.9;cams.jolt(0,-3,4);try{navigator.vibrate?.([50,30,70])}catch{}},
  finalUp(){act.gridUp()},finalStrike(){act.gridStrike();snd.swing(0,1)},
  arrive(L){for(const b of S.burns)if(!b.fire&&!b.shown){b.shown=1;blades.burn(b);snd.hiss?.(.5)}if(S.mode!='play')return;const g=L.find(h=>h.grid);if(L.some(h=>h.w)){S.sh=max(S.sh,.42);S.qv-=2.2;S.vd=max(S.vd,2.1);S.drop=max(S.drop,.001);cams.jolt(0,-1.6,1);kit.ripple(-4.4,tofuZ(),.8);snd.thud?.(.5)}if(S.due&&L.includes(S.due)){S.due=null;if(!S.song)snd.swing(0,1)}if(S.song)land(L);else snd.pass(g?0:(L[0].x-S.x)/2);kit.ripple(-4.4,tofuZ(),.25);resolve(L.filter(h=>!h.grid),g?.grid,L);if(L[0].final){S.flash=max(S.flash,.32);S.sh=max(S.sh,.75);kit.ripple(-4.4,tofuZ()-2,.6);tempo.hit(.05,.1);tempo.hit(.2,.4,.5)}},
  done(){if(S.mode=='play')win()}};

/** a landing in the song: everything in the room gives a little, as hard as the music does */
function land(L){const b=L[0].big||.35;shrine.hit(b);S.pulse=max(S.pulse,b);S.sh=max(S.sh,.10+.20*b);if(!calm&&b>.5)cams.fovk=-.007*b;if(b>.8)cams.jolt(0,-.5*b,.8*b)}
/** the second of the song at which the wall breaks */
const cracks=()=>shrine.ready?OPEN:DROP;
/** his shrine stands where the song says: from the gathering of the knives to the blow, or for as long as he lays the table for what is left of you */
function rite(rdt){const m=S.mode,h=WIN.hit;let t=null;if(S.song&&!cook.fp){if(m=='play')t=min(S.time,BLOW-.01);else if(S.end>OPEN&&!S.skipped)t=m=='dead'?min(song.t,BLOW-.01):m!='win'?null:ending.t<h?min(S.side=='tofu'?song.t:LAST+1,BLOW-.01):BLOW+ending.t-h}
  shrine.step(rdt,t,{x:S.x+S.ox,beat:S.pulse,across:m=='win'&&ending.t>WIN.cut-.05})}
/** the beat itself, and the sounds that have to be on their way before they are due */
function pulse(rdt,t){const n=Math.floor((t-T0)/BEAT+1e-6),P=PARTS[max(0,S.side=='tofu'?S.phase:t<DROP?4:7)]||PARTS[4],L=song.lag+.09;
  if(n!=S.beat){S.beat=n;const one=(n-2)%4==0;S.pulse=max(S.pulse,P.heat*(one?.62:.30));if(one&&P.heat>1&&!calm)cams.fovk=-.010}
  S.pulse*=exp(-6.2*rdt);const k=calm?min(.4,S.pulse):S.pulse;lights.beat=act.beat=k;fx.air.beat.value=k;
  if(S.mode=='play'&&!paused&&!S.count){for(const h of S.hits)if(!h.rung&&h.t-t<L){h.rung=1;if(S.rungT!==h.t){S.rungT=h.t;const w=max(.001,song.when(h.t));if(h.final)snd.strike(w);else snd.pass((h.x-S.x)/2,w,.45+.45*min(1,h.big||.6))}}
    const X=cracks();if(dir===tuned&&!S.rang&&t<X&&X-t<L){S.rang=1;snd.crash(song.when(X))}
    // on the other side of the board the drop is a present: the big move is ready
    if(dir!==tuned&&!S.rang&&t>=DROP){S.rang=1;cook.duel.fury=1;S.flash=max(S.flash,.5);S.sh=1;S.pulse=1.5;ui.msg(`${INFO[S.id].x} is ready`,1500)}}
  else if(S.mode=='win'&&S.rang<2&&BLOW-t<L){S.rang=2;snd.bonk(song.when(BLOW))}}
/** A group of slashes lands on the block: cut it, or feel how close it was. */
function resolve(lines,grid,hits=[]){
  if(S.god)return;lines=lines.flatMap(l=>l.w?[{x:l.x-l.w/2,th:l.th},{x:l.x+l.w/2,th:l.th}]:[l]);const z=tofuZ();frags.slash(grid?[]:lines,z-3,z+7);const r=carve(S,lines,grid),next=min(9,...S.hits.map(h=>h.t-S.time)),burst=!!S.W[max(0,S.phase)].burst;
  if(!r){let c=9,b=null;for(const l of lines){const g=gap(S,l);if(g<c){c=g;b=l}}if(c<.17&&!S.fin&&!b.row){S.near++;close(b,c,next)}return}
  S.cuts++;S.pieces+=r.frags.length;for(const f of r.frags)if(T.area(f)>.012)S.off.push(f.map(q=>[...q]));rebuild();ui.px=blockX();show();const kc=T.centroid(r.keep),lost=r.lost,main=lines[0],nx=main?cos(main.th):1,ny=main?-sin(main.th):0;
  r.frags.forEach((f,i)=>{const c=T.centroid(f),dx=c[0]-kc[0],dy=c[1]-kc[1],s=sign(dx*nx+dy*ny)||1,l=hypot(dx,dy)||1;
    // one clean cut: the piece is eased off its face and gravity does the rest; a dicing throws the cubes apart
    if(grid)frags.add(f,0,0,z,[dx/l*(1.1+random()*1.5),.9+max(0,dy/l)*1.5+random(),.3+random()*1.3],[(random()-.5)*4,(random()-.5)*3,-dx/l*(1+random()*2)]);
    else frags.add(f,0,0,z,[nx*s*(1.0+random()*.7),max(0,ny*s)*.8+.35+random()*.5,.35+random()*.6],[(random()-.5)*.8,(random()-.5)*1.2,-nx*s*(1.1+random()*1.2)])});
  // wet crumbs along the cut itself
  const n=min(40,9+lost*42|0),y=clamp(kc[1],.1,1.4),p=main&&!grid?V(main.x+y*Math.tan(main.th),y,z+.2):V(kc[0],y,z+.2);fx.burst(p,V(0,1.7,.9),n,5);fx.burst(p,V(0,2.1,1.2),n*.6|0,5.2,'dr');
  S.qv-=min(3.2,1.2+lost*3);S.j[3]=min(.9,S.j[3]+.4+lost*.6);S.sh=max(S.sh,.34+lost*.5);S.flash=max(S.flash,.05);cams.jolt(-nx*sign(kc[0]-S.x||1)*1.2,-.8,1.6);
  // the bite: a dead stop, then a breath. Shorter in the last phase, where the next slash is already on its way
  tempo.hit(burst?.05:.07+min(.05,lost*.1),.02);tempo.hit(burst?.09:.15+min(.12,lost*.25),.28,burst?.16:.26);snd.cut(lost);try{navigator.vibrate?.(lost>.3?[26,24,50]:18)}catch{}
  if(S.side!='tofu')cook.hit(lost);if(!net?.far&&T.area(S.poly)<(S.side=='chef'?DONE:DEAD))lose()}
/** a near miss is the best moment in the game: a flinch, a few drops, the air of it. Never slow anything down if the next slash is close. */
function close(l,c,next){snd.close();if(S.side=='chef'){if(S.t>S.popT){S.popT=S.t+1.6;ui.pop('So close')}return}const o=outline(S);let b=null,k=9;for(const q of o){const d=abs((q[0]-l.x)*cos(l.th)-q[1]*sin(l.th));if(d<k){k=d;b=q}}const s=sign(S.x-l.x-.6*Math.tan(l.th))||1;
  fx.burst(V(b[0],max(.12,b[1]*.9),tofuZ()+.4),V(-s*.8,1.5,1.4),4,1.8,'dr');S.kv+=s*.7;S.j[3]=max(S.j[3],.35);cams.jolt(s*.9,0,0);cams.fovk=-.014*(1-c/.17);
  if(S.t>S.popT){S.popT=S.t+1.1;ui.pop('Close!',blockX());try{navigator.vibrate?.(8)}catch{}}if(next>.34&&S.t>S.slowT&&!S.W[max(0,S.phase)].burst){S.slowT=S.t+2.2;tempo.hit(.05,.34,.24)}}
/** something happened to an offcut */
function bits(kind,p,v){const near=clamp(1-abs(p.z-tofuZ())/16,0,1);if(kind=='water'){kit.ripple(p.x,p.z,.7);fx.burst(V(p.x,-.7,p.z),V(0,3,0),14,3,'dr');snd.plop(near)}
  else if(kind=='slice'){fx.burst(V(p.x,max(.1,p.y),p.z),V(0,1.6,.6),7,3);fx.burst(V(p.x,max(.1,p.y),p.z),V(0,1.8,.6),4,3,'dr')}
  else{snd.thud(min(.28,v*.03)*near);if(v>3.4)fx.burst(V(p.x,.06,p.z),V(0,.8,0),3,2,'dr')}}

/* ---------- attract mode: slashes that never come near the block ---------- */
function attract(){const z=zAt(S.d),b=T.bounds(S.poly);let L=null;for(let i=0;i<40&&!L;i++){const n=random()<.35?2:1,c=leans(n,random).map((th,k)=>({th,dt:k*.16,x:0}));
    // well clear of the block, mostly on the far side of it from the lens, leaning away
    for(const h of c){h.x=random()<.72?-1.0-random()*1.4:2.35+random()*.5;h.th=sign(h.x)*abs(h.th)*.9}
    if(c.every(h=>{const[u,v]=unsafe(S.poly,h,.42);return S.x<u||S.x>v}))L=c}
  if(!L)return;const t0=S.time+.4;act.xt=(random()-.5)*1.2;L.forEach((h,i)=>{Object.assign(h,{T:1.25,t:t0+h.dt+1.25,tell:t0+h.dt,show:1});dir.at(t0+h.dt-(i?.16:.34),()=>act.windup(hand(h,i),h.th,h.x,i?.13:.28));dir.at(t0+h.dt-.05,()=>act.strike(hand(h,i),h.th,h.x));dir.at(t0+h.dt,()=>{dir.add(h);blades.fly(h)})})}

/* ---------- the frame ---------- */
const m4=new THREE.Matrix4(),look=V();
function placeBlock(dt){const m=matrix(S),yaw=clamp(S.vx*.007,-.06,.06),s=1-.42*S.q,a=cos(yaw),b=sin(yaw),z=tofuZ();tofu.position.set(S.x+S.ox,S.drop,z);tofu.matrix.set(m[0]*a,m[2]*a,b*s,m[4], m[1],m[3],0,m[5], -m[0]*b,-m[2]*b,a*s,z, 0,0,0,1);tofu.matrixWorldNeedsUpdate=true}
function jelly(dt){const j=S.j,v=S.jv,n=max(1,Math.ceil(dt/.008)),h=dt/n;for(let i=0;i<n;i++){v[1]+=(-210*j[1]-7*v[1])*h;j[1]+=v[1]*h}j[1]=clamp(j[1],-.3,.3);j[3]*=exp(-3.4*dt);j[0]=S.k*.6;j[2]=S.q*.2;T.jelly.uJ.value.set(j[0],j[1],j[2],j[3]);T.jelly.uJT.value=S.t}
function step(rdt){
  rdt=rdt>0?min(rdt,.1):0;S.t+=rdt; // a first frame can claim to be older than the last one: time never runs backwards
  const mode=S.mode,play=mode=='play';let k,dt;
  if(play&&net?.far){dt=net.film(rdt,clockAt-song.rest);k=rdt?min(1.6,dt/rdt):1;if(S.song){if(net.o)song.follow(net.o.s);pulse(rdt,S.time+dt)}}
  else if(S.song&&(play||mode=='win'&&S.side=='tofu'&&!S.skipped)){const t=song.tick(rdt);dt=max(0,play?t-S.time:warp(t)-ending.t);k=rdt?min(1.6,dt/rdt):1;pulse(rdt,play?S.time+dt:t)}
  else{k=tempo.step(rdt);dt=rdt*k;if(S.song)pulse(rdt,song.tick(rdt))}
  if(play){
    if(S.count)countdown(rdt);if(S.side!='chef')input.step(rdt);
    if(S.intro>0){S.intro=max(0,S.intro-rdt);const u=ss(0,1,1-S.intro/S.len);S.zo=(S.zo0||0)*(1-u);if(S.xo){S.x=S.xo*(1-u);S.tx=S.x}if(!S.intro){S.zo=0;S.xo=0}}
    dir.tick(dt,!(S.intro>0));if(S.hintT>0&&(S.hintT-=dt)<=0)ui.hint(false);ui.progress(S.d);
    // slow motion is a gift: the block keeps answering the hand at nearly full speed
    if(net?.far)net.lead();
    if(S.mode=='play')stepBlock(S,dt,S.side=='chef'||k<.06?dt:rdt*lerp(k,1,.65),{land(v,d){snd.thud(min(.4,v*.08));if(v>1.6)fx.burst(V(S.x+d*.3,.04,tofuZ()+.3),V(0,.7,.3),6,2.4,'dr');S.sh=max(S.sh,min(.3,v*.06))}})}
  else if(mode=='title'){S.time+=dt;dir.pump();jiggle(S,dt);if(S.time>=S.next){attract();S.next=S.time+3.1}}
  else if(mode=='dead'){S.time+=dt;dir.pump()}
  else if(mode=='pick'){S.time+=dt;dir.pump()}
  if(S.mode=='play'||mode=='title')placeBlock(dt);
  blades.step(dt);
  if(S.shT>0){S.shT+=dt;const u=S.shT;S.shatter=1-exp(-u*3.2)*cos(u*5)*(u<1?1-u*.6:.4*exp(-(u-1)*4));kit.shatter(S.shatter+(S.song&&u>.6?.07*min(1.2,S.pulse):0),u)}
  rite(rdt);S.red+=((S.shT>0?1:S.song?.32:0)-S.red)*ex(2,dt);S.dark+=((S.mode=='play'?S.darkT:0)-S.dark)*ex(S.darkT?7:3,rdt);scene.environmentIntensity=.85*(1-.74*S.dark);lights.dark=S.dark;kit.lamps(S.dark);S.flash*=exp(-9*rdt);if(S.flash<.002)S.flash=0;S.sh=max(0,S.sh-rdt*1.6);cams.fovk*=exp(-9*rdt);fade=max(0,fade-rdt*2.6);
  // the picture: who looks where, what falls, where we stand
  const run=S.mode=='play'||S.mode=='title';look.copy(tofu.position);if(cook.on)cook.step(dt,rdt);if(S.mode=='dead')look.set(S.x,0,ending.z??tofuZ());if(mode=='pick')look.set(ui.look[0]*7,1.2-ui.look[1]*3,CHEFZ+15);if(!cook.fp)act.update(dt,look);
  if(S.mode=='win'||S.mode=='dead'){ending.step(dt,rdt);if(S.mode=='win')S.wt=ending.t;else S.lt=ending.real}
  jelly(dt);frags.update(dt,cam.position.z,S.mode=='play'?{outline:outline(S),z:tofuZ(),vx:S.vx*k}:null);
  if(!cook.fp)chef.detail(S.mode=='play'&&!(S.intro>0)&&!(LITE.on&&S.d>190));
  if(mode=='pick'){chef.group.rotation.y=ui.turn(rdt);cams.show(ui.stage(),S.t,S.id)}else chef.group.rotation.y=0;
  if(cook.fp){if(!cook.view(rdt,dt)&&S.mode=='leap')got()}else if(run)shoot(rdt,k);cams.after(rdt,S);lights.follow(cam,cook.fp);fx.update(dt,S.t);fx.stepTrails(dt,S.red);
  lights.update(S.t,S.red,act.x);kit.update(S.t,cam);const f=post.fin.uniforms,d=post.df?.uniforms;if(d){d.foc.value=cams.f.d;d.rng.value=cams.f.r;d.amt.value=cams.f.a}
  f.red.value=S.red*.55;f.fl.value.setScalar(calm?S.flash*.25:S.flash);f.ca.value=.018+S.sh*.045+S.flash*.09;if(f.expo)f.expo.value=expo*(1-ss(0,1,fade));
  snd.tick(S.side!='tofu'?S.d<130?0:S.d<225?1:2:max(0,S.phase),S.mode=='play'&&!paused&&!(S.fin&&!S.hits.length&&S.d>=GOAL-1),S.d/GOAL)}
/** it got there: from here on it is the scene everybody knows, seen from the side */
function got(){cook.end();S.x=S.tx=0;act.startle();for(let i=0;i<66;i++)act.update(1/60,V(0,2.4,CHEFZ+5));S.flash=.9;S.sh=1;win();ending.t=WIN.cut-.001;ending.first=false}
/** cameras of the run itself and of the title */
const p0=V(),q0=new THREE.Quaternion();
function shoot(rdt){cams.off[0]=cams.off[1]=0;if(S.mode=='title'){cams.title(S,tofuZ());return}
  cams.play(rdt,S,tofuZ());if(!(S.intro>0))return;const u=1-S.intro/S.len;
  if(from){const e=ss(0,1,u),a=ss(0,.9,u);p0.copy(cam.position);q0.copy(cam.quaternion);const f=cam.fov;cam.position.lerpVectors(from.p,p0,e);cam.position.y+=1.5*sin(e*PI);cam.quaternion.slerpQuaternions(from.q,q0,a);cam.fov=lerp(from.f,f,e)+7*sin(e*PI);cams.off[0]=from.o[0]*(1-e);cams.off[1]=from.o[1]*(1-e)}
  else cam.position.z+=1.3*(1-ss(0,1,u))}
function draw(){if(lost)return;R.info.reset();clock.begin();post.render(scene,cam,S.t);clock.end()}

let last=0,man=false;
/* F3 */
const tally={n:0,t:0,w:0,g:[]};
function count(ms,gp){const c=tally;c.n++;c.t+=ms;c.w=max(c.w,ms);if(gp)c.g.push(gp);if(c.t<500)return;if(ui.counting){const g=c.g.sort((a,b)=>a-b),q=$('c');ui.stats(`${Math.round(1000*c.n/c.t)} fps, slowest ${c.w.toFixed(0)} ms${g.length?`, card ${g[g.length>>1].toFixed(1)} ms`:''}\n${q.width} × ${q.height}, ${touchy?(q.width/W).toFixed(2)+' a point':['low','medium','high'][Q]+(scale<1?` at ${Math.round(scale*100)}%`:'')}\n${chip.name||'unknown card'}`)}c.n=c.t=c.w=0;c.g=[]}
let turn=0;
function loop(now){requestAnimationFrame(loop);if(man)return;quality.tick(now);if(paused||lost||document.hidden){last=max(last,now);return}
  lobby.want(idle(),S.song?.2:.5);
  // on a fast screen not every refresh needs a picture: never in the menus, in a run only if somebody wants that. And hardly any while another window is in front of the installed game
  const every=(quality.limit||S.mode=='title'||S.mode=='pick'?quality.step:quality.every)*(window.desk&&!document.hasFocus()?3:1);if(every>1&&++turn%every)return;
  if(!gate.open())return; // two pictures are still on their way: wait, so the next one shows the hand as it is and not as it was
  const ms=max(0,now-last);last=max(last,now);
  if(innerWidth!=W||innerHeight!=H)size();
  // long frames are taken in short steps; below 16 fps the game slows down rather than skipping ahead (a song does not wait, so with one playing it keeps up)
  const t0=window.TEST?performance.now():0;let t=min(S.song?.25:.0625,ms/1000);const n=max(1,Math.ceil(t/.0175));clockAt=now/1000;for(let i=0;i<n;i++){song.rest=t*(1-(i+1)/n);step(t/n)}song.rest=0;net?.shot(clockAt);draw();gate.sent();const gp=clock.poll();count(ms,gp);window.TEST?.(ms,performance.now()-t0);
  // a face that fills the screen says nothing about how a run will go
  if(S.mode!='pick'||ms>45)quality.frame(ms,!S.hits.some(h=>h.t-S.time<.5)&&!S.ev.length,S.mode!='title'&&S.mode!='pick'&&!(S.intro>0),gp)}

/* ---------- interruptions ---------- */
const leave=()=>{if(S.mode=='play'&&!net?.on)pause(true)}; // also stops a countdown that is under way
document.addEventListener('visibilitychange',()=>{if(document.hidden)leave();else last=performance.now()});addEventListener('blur',leave);addEventListener('pagehide',leave);
addEventListener('resize',()=>{if(ready&&(paused||S.mode=='title')&&!lost){size();if(paused){cams.after(0,S);draw()}}});
$('c').addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;gate.lost();clock.lost();if(net?.on)net.pause(true);if(S.mode=='play'){paused=true;ui.screen('pause')}});
$('c').addEventListener('webglcontextrestored',async()=>{ // the graphics card forgot everything: light, targets, shaders
  scene.environment=buildEnv(R);if(LITE.on){LITE.shadow(lights.key,lights.key.shadow.mapSize.x);bakeRoom(R,roomTex,roomU.uDet.value,lights.key)}else{lights.key.shadow.map?.dispose();lights.key.shadow.map=null}lost=false;rdy.done=new WeakSet();laid?.drop();laid=null;size();
  const L=meshes(scene,shown);await Promise.all([rdy.build(L),...passes(Q).map(p=>rdy.build(...p))]);rdy.touch(L);last=performance.now();draw();later()});

/* test hooks: step the clock by hand */
window.__G={S,step,draw,play,title,choose,pick,win,lose,resolve,skip,pause,launch:f=>dir.launch(f),applyQ:q=>applyQ(q),snd,get act(){return act},get chef(){return chef},get cam(){return cam},get cams(){return cams},get kit(){return kit},get fx(){return fx},get post(){return post},get R(){return R},get scene(){return scene},get lights(){return lights},get frags(){return frags},get tofu(){return tofu},get dir(){return dir},get input(){return input},get ending(){return ending},get quality(){return quality},get rdy(){return rdy},get chip(){return chip},get laid(){return laid},card(n){chip=n},tempo,snd,ui,manual(v=true){man=v},
  get cook(){return cook},song,get tuned(){return tuned},get shrine(){return shrine},get net(){return net},lobby,sing,serve,jump(d){S.d=d;S.phase=phaseAt(d,S.W)-1;if(S.W[S.phase]?.two)act.draw?.();S.next=S.time+.3;S.intro=0;S.zo=0;S.xo=0},run(s,h=1/60){for(let i=0;i<s/h;i++)step(h)}};
boot().catch(e=>{console.error(e);ui.fail('This browser could not start 3D graphics. Try the latest Chrome, Safari or Firefox.')});
