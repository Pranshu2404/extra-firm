// Who is cooking: loads a chef when somebody asks for them, keeps a few ready, and says what the kitchen feels like with them in it.
import * as THREE from 'three';
import {buildChef} from './cast-rig.js';
import {buildFirst} from './cast-first.js';
import {Act} from './chef-act.js';
import {ORDER} from './cast-info.js';
import {LITE} from './lite.js';
/** back: colour and strength of the light behind them; red: how far the kitchen leans to red; tint: colour of their blades;
 *  wall, hood, shelf, fire: what their kitchen does to the lamps over the tiles, over the stove and on the shelves, and to the gas */
/** song: Julien's kitchen while his song plays: cold moonlight from above, deep crimson from behind */
export const MOOD={
  song:  {back:[1.55,.13,.09],k:1.75,red:.34,tint:[.62,1.20,.86],wall:[.24,.38,.86],hood:[1.45,.17,.13],shelf:[1.7,.34,.18],fire:[6.5,.9,.35],key:[.60,.80,1.28],kk:.66},
  taro:  {k:1,red:0,tint:[1,1,1]},
  pip:   {back:[1,.72,.36],k:1.05,red:0,  tint:[1.08,1.0,.80], wall:[1.16,1.06,.88],hood:[1.12,1.02,.84],shelf:[1.5,1.3,1.0],fire:[1,1,1]},
  daichi:{back:[.62,.78,1.25],k:1.0,red:0, tint:[.94,1.0,1.10], wall:[1,1,1],hood:[1,1,1],shelf:[1,1,1],fire:[1,1,1]},
  ume:   {back:[1.2,.50,.74],k:1.15,red:0, tint:[1.12,.86,1.0], wall:[.92,.72,.98],hood:[1.08,.68,.88],shelf:[1.5,.75,.95],fire:[1.1,.9,1]},
  bruno: {back:[1.3,.34,.20],k:1.35,red:.30,tint:[1.18,.86,.80],wall:[1.05,.66,.50],hood:[1.2,.62,.42],shelf:[1.4,.62,.4],fire:[3,1.1,.35]},
  kiln:  {back:[1.35,.42,.08],k:1.6,red:.52,tint:[1.42,.80,.36],wall:[.95,.42,.22],hood:[1.35,.46,.18],shelf:[1.8,.6,.2],fire:[9,2.4,.25]},
  julien:{back:[.10,1.05,.52],k:1.25,red:0, tint:[.62,1.20,.86], wall:[.46,.86,.76],hood:[.52,.92,.74],shelf:[.5,1.3,.9],fire:[.4,1.7,.7]}};
const script=s=>new Promise((ok,no)=>{const e=document.createElement('script');e.src=s;e.onload=()=>{e.remove();ok()};e.onerror=()=>{e.remove();no(new Error('missing '+s))};document.head.append(e)});
/** fetch the files of a chef; the page may already have started on the first one */
export const fetchChef=id=>(window.__cast??={})[id]??=Promise.all([script(`cast/${id}${LITE.on?'-s':''}.js`),id=='kiln'?0:script(`cast/${id}-skin${LITE.on?'-s':''}.js`)]).catch(e=>{delete window.__cast[id];throw e});

export class Cast{
  constructor(z,keep=3){this.z=z;this.keep=keep;this.have=new Map();this.jobs=new Map();this.cur=null;this.time=0}
  /** build them, or hand back the ones already standing by. ready(group) may compile shaders before anybody sees them */
  get(id,ready){if(this.have.has(id))return Promise.resolve(this.have.get(id));if(this.jobs.has(id))return this.jobs.get(id);
    const j=(async()=>{for(let i=0;;i++)try{await fetchChef(id);break}catch(e){if(i>1)throw e;await new Promise(r=>setTimeout(r,700*(i+1)))}
      await new Promise(r=>setTimeout(r,16));const c=(id=='taro'?buildFirst:buildChef)(id);delete window.__cast[id];c.group.position.set(0,-c.H.waist+.7,this.z);c.z0=this.z;
      for(let i=0;i<120;i++){if((c.tex||[]).every(t=>!t||t.image))break;await new Promise(r=>setTimeout(r,30))}
      c.finish?.();const o={id,chef:c,act:new Act(c),used:++this.time};o.act.update(1/60,new THREE.Vector3(0,0,-10));if(ready)await ready(c.group);this.have.set(id,o);return o})().finally(()=>this.jobs.delete(id));this.jobs.set(id,j);return j}
  /** put them behind the board */
  use(scene,o){if(this.cur===o)return o;if(this.cur)scene.remove(this.cur.chef.group);this.cur=o;o.used=++this.time;scene.add(o.chef.group);
    while(this.have.size>this.keep){let old=null;for(const x of this.have.values())if(x!==o&&(!old||x.used<old.used))old=x;if(!old)break;this.drop(old)}return o}
  drop(o){this.have.delete(o.id);o.chef.group.traverse(m=>{m.geometry?.dispose?.();m.skeleton?.dispose?.();const M=m.material;if(M&&!M.userData?.shared)for(const x of[].concat(M)){x.map?.dispose?.();x.dispose()}m.customDepthMaterial?.dispose()});for(const t of o.chef.tex||[])t?.dispose?.()}
}
export {ORDER};
