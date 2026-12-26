// What room-work.js makes on threads of its own. The page starts them before this file is even here (window.__made); where there
// are no such threads, the work is done here instead.
import {LITE} from './lite.js';
const small=()=>Promise.all([import('./room-set.js'),import('./room-lite.js')]).then(([m,l])=>l.lighten(m.buildSet({full:1})));
const here={set:()=>LITE.on?small():import('./room-set.js').then(m=>m.buildSet()),skin:()=>import('./tofu-skin.js').then(m=>m.skinData()),shrine:()=>import('./room-shrine-set.js').then(m=>m.shapes())},job={};
const start=n=>new Promise((ok,no)=>{const w=new Worker(new URL('./room-work.js',import.meta.url),{type:'module',name:LITE.on&&n=='set'?'lite':n});w.onmessage=e=>{ok(e.data);w.terminate()};w.onerror=e=>{e.preventDefault?.();w.terminate();no(e)};setTimeout(no,12000)});
/** resolves with 'set' (the shapes of the kitchen), 'skin' (of the tofu) or 'shrine' */
export const made=n=>job[n]??=(window.__made?.[n]||start(n)).catch(()=>here[n]());
