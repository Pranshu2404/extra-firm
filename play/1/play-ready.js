// Gets things ready for the graphics card without holding up the page. A shader takes a moment to build, a mesh or a picture a
// moment to arrive on the card; at the wrong time either is a hitch, and in this game a hitch gets the player cut.
//   build(list)  has the shaders made on the browser's own other threads. Nothing waits for it
//   touch(list)  draws things once into a picture of a few pixels, so that all they need is on the card
import * as THREE from 'three';
const LAYER=7, FLIP={[THREE.FrontSide]:THREE.BackSide,[THREE.BackSide]:THREE.FrontSide,[THREE.DoubleSide]:THREE.DoubleSide};
/** everything below g that gets drawn */
export const meshes=(g,want=()=>true)=>{const L=[];g.traverse(o=>{if((o.isMesh||o.isPoints||o.isLineSegments)&&o.material&&want(o))L.push(o)});return L};
/** is it on show, counting everything it hangs from */
export const shown=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true};
const wait=ms=>new Promise(r=>setTimeout(r,ms));

export class Ready{
  /** call once the lights are in the scene: how many there are is part of every shader */
  constructor(R,scene,cam){this.R=R;this.scene=scene;this.cam=cam;this.px=new THREE.WebGLRenderTarget(8,8,{type:THREE.HalfFloatType});this.eye=new THREE.PerspectiveCamera(50,1,.1,200);this.eye.layers.set(LAYER);this.done=new WeakSet();scene.traverse(o=>{if(o.isLight)o.layers.enable(LAYER)})}
  /** how many shaders there are, and how many of them are finished */
  get count(){const P=this.R.info.programs||[];let k=0;for(const p of P)if(p.isReady())k++;return[k,P.length]}
  /** to: where they will be drawn (null: the screen itself). resolves when they are finished, or after ms in any case */
  async build(L,{to=this.px,scene=this.scene,cam=this.cam,ms=15000}={}){
    if(!L.length)return;const R=this.R,was=R.getRenderTarget(),open=new Set(),go=l=>{if(l.length)for(const m of R.compile({traverse:f=>l.forEach(f),traverseVisible(){}},cam,scene))open.add(m)};
    try{R.setRenderTarget(to);go(L);const fog=scene.fog;scene.fog=null;go(L.filter(o=>o.castShadow).map(o=>this.shade(o)));scene.fog=fog}catch(e){console.warn(e)}R.setRenderTarget(was);
    // a material that was thrown away in the meantime counts as finished
    for(const t=performance.now();performance.now()-t<ms;await wait(12)){for(const m of open){const p=R.properties.get(m).currentProgram;if(!p||p.isReady())open.delete(m)}if(!open.size)return}}
  /** the same thing as it is drawn into the shadow map */
  shade(o){const m=[].concat(o.material)[0],d=o.customDepthMaterial||new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:m.map||null,alphaMap:m.alphaMap||null,alphaTest:m.alphaTest||0});d.side=m.shadowSide??FLIP[m.side];return Object.create(o,{material:{value:d}})}
  touch(L,{to=this.px,scene:S=this.scene}={}){
    const R=this.R,back=[],tops=new Set(),set=(o,k,v)=>{if(o[k]!==v){back.push([o,k,o[k]]);o[k]=v}};
    for(const o of L){let p=o;for(;;){set(p,'visible',true);if(!p.parent||p.parent===S)break;p=p.parent}if(!p.parent)tops.add(p);
      set(o,'frustumCulled',false);o.layers.enable(LAYER);if(o.isInstancedMesh&&!o.count)set(o,'count',1);if(o.geometry.isInstancedBufferGeometry&&!o.geometry.instanceCount)set(o.geometry,'instanceCount',1);this.done.add(o)}
    for(const p of tops)S.add(p);const was=R.getRenderTarget();
    try{R.setRenderTarget(to);R.render(S,this.eye)}catch(e){console.warn(e)}R.setRenderTarget(was);
    for(const p of tops)S.remove(p);while(back.length){const[o,k,v]=back.pop();o[k]=v}for(const o of L)o.layers.disable(LAYER)}
}
