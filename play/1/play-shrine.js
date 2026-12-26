// Julien's shrine, in time with his song. When the knives begin to gather (bar 39) the room comes apart; with every knife a lantern lights; in the
// silence it opens its eyes; at the drop everything burns, and so it stays until the tofu's head meets his (bar 61). All of it follows from the
// second of the song and nothing else, so a restart, a pause or a slow computer always finds it as it should be.
import {buildShrine} from './room-shrine.js';
import {made} from './play-made.js';
import {MOOD} from './play-cast.js';
import {bar} from './song.js';
import {TICKS,DROP,HUSH,LAST,BLOW} from './waves-song.js';
const {min,max,sin,exp,PI}=Math, ss=(a,b,x)=>{x=min(1,max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
/** the moment the wall gives */
export const OPEN=bar(39);
/** what the lamps of the kitchen do meanwhile: before the fire, and in it */
const DIM={back:[.5,.42,.22],k:1.6,red:.30,wall:[.24,.38,.5],hood:[.7,.4,.25],shelf:[1.0,.4,.2],fire:[3,1.4,.6],key:[.62,.80,.95],kk:.55},
      BURN={back:[1.6,.46,.10],k:2.6,red:.22,wall:[.9,.35,.15],hood:[2.0,.62,.18],shelf:[1.8,.5,.16],fire:[8,2,.3],key:[1.20,.55,.29],kk:.60};
/** at the end of every four bars it leans down for a look */
const LEAN=[46,50,54].map(k=>[bar(k,2),bar(k+1,1.5)]);

/** where everything stands at second t of the song; null: there is nothing to see */
export function at(t){const u=t-OPEN,b=t-BLOW;if(u<=0||b>1.6)return null;
  const out=ss(0,.7,b);let lit=0,low=0;for(const a of TICKS)lit+=ss(a-.03,a+.10,t);for(const[a,z]of LEAN)if(t>a&&t<z)low+=2.3*sin(PI*(t-a)/(z-a))**2;
  return{u,lit:lit/TICKS.length*(1-out),wake:ss(HUSH+.12,HUSH+.95,t)*(1-ss(0,.25,b)),
    fire:t<DROP?.05*ss(HUSH,DROP,t):(1-exp(-(t-DROP)*8))*(1-.50*ss(LAST+.9,LAST+2.1,t)+.60*ss(bar(60,3),BLOW,t))*(1-ss(-.02,.45,b)),
    low:low+3*ss(bar(58,3),LAST,t)*(1-ss(LAST+.3,LAST+2,t)),turn:.045*u,
    // the pieces hang in the air for a moment before they go, and are back before the camera has come round to the front
    k:b>0?1-ss(.18,1.12,b):ss(.05,2.3,u),dim:ss(0,1,u)*(1-out),wide:ss(.3,3.4,u)*(1-out),
    // it breathes in: everything that glows swells with it
    air:t<DROP?ss(HUSH+.6,DROP-.05,t)**2:0}}

export class Shrine{
  /** kit: the kitchen, g: {lights, fx, cams} */
  constructor(kit,g){this.kit=kit;this.g=g;this.o=null;this.on=false;this.bolt=0;this.lx=0;this.mood={...MOOD.song};for(const k in this.mood)if(Array.isArray(this.mood[k]))this.mood[k]=[...this.mood[k]]}
  get ready(){return!!this.o}
  /** fetch its shapes and put it behind the wall, out of sight. show(meshes) gets it onto the graphics card */
  prepare(show){return this.job??=made('shrine').then(async S=>{const o=buildShrine(S);this.kit.group.add(o.group);o.hang(this.kit.lanterns);await show(o.meshes);this.o=o}).catch(e=>{console.warn(e);this.job=null})}
  /** a blow that shakes even this place. b: how hard */
  hit(b){if(this.on&&b>1)this.bolt=max(this.bolt,min(1,(b-.75)*1.5))}
  /** dt: seconds of real time; t: second of the song, or null when it has no business here. x: where the block is, beat: how hard the room breathes,
   *  across: the camera looks across the board and not along it */
  step(dt,t,{x=0,beat=0,across=false}={}){const s=t==null||!this.o?null:at(t);if(!s){if(this.on)this.off();return}
    const{lights,fx,cams}=this.g,m=this.mood,A=MOOD.song,f=min(1,s.fire);if(!this.on){this.on=true;this.bolt=0;this.lx=x;document.body.classList.add('shrine')}
    this.kit.part(s.k,s.u);this.bolt*=exp(-5.5*dt);this.lx+=(min(1,max(-1,x/2.4))-this.lx)*(1-exp(-4*dt));
    const now=s.u;this.o.set({lit:s.lit,wake:s.wake,fire:s.fire,low:s.low,turn:s.turn,beat:.10+.55*min(1.2,beat)+.75*s.air,bolt:this.bolt*(.55+.45*sin(now*63)*sin(now*41)),look:[this.lx,-.35],across});
    for(const k in DIM){const a=A[k],b=DIM[k],c=BURN[k];if(Array.isArray(a))for(let i=0;i<3;i++)m[k][i]=(a[i]+(b[i]-a[i])*s.dim)*(1-f)+c[i]*f;else m[k]=(a+(b-a)*s.dim)*(1-f)+c*f}
    lights.mood=m;fx.air.shrine(s.k,s.dim,f);cams.open=s.wide}
  off(){this.on=false;const{lights,fx,cams}=this.g;this.kit.part(0,0);this.o.hide();fx.air.shrine(0,0,0);cams.open=0;if(lights.mood===this.mood)lights.mood=MOOD.song;document.body.classList.remove('shrine')}
}
