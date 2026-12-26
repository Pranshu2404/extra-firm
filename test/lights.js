// Light rig for everything that moves (chef, block, offcuts). The room's own light is baked; this file also sets the
// strength and colour of each baked light group, so both always agree.
import * as THREE from 'three';
import {U,SHADOW} from './room-mat.js';
import {setQuality} from './kitchen.js';
import {LITE} from './lite.js';
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
export const KEY=2.75, KEYC=[1,.865,.72];
export function buildLights(scene){
  const key=new THREE.DirectionalLight(0xffffff,KEY);key.color.setRGB(...KEYC);key.position.set(-6,24,-3);key.target.position.set(0,0,-13);key.castShadow=true;
  const c=key.shadow.camera;c.left=-SHADOW.w/2;c.right=SHADOW.w/2;c.top=SHADOW.h/2;c.bottom=-SHADOW.h/2;c.near=4;c.far=4+SHADOW.d;key.shadow.bias=-.0004;key.shadow.normalBias=.03;key.shadow.radius=3;
  const hemi=new THREE.HemisphereLight(0xffe2c0,0x3a2517,.34);
  const hood=new THREE.PointLight(0xffb870,150,28,2);hood.position.set(0,9.4,-37.8);           // rim from behind the chef
  const gas=new THREE.PointLight(0x3d86ff,9,12,2);gas.position.set(0,.9,-37.4);
  const face=new THREE.SpotLight(0xffe3c2,520,46,.42,.8,2);face.position.set(-5,13,-17);face.target.position.set(0,6.5,-33);
  const fill=new THREE.PointLight(0xfff2e2,48,22,2);fill.position.set(-1.6,5.4,8);             // travels with the camera: lifts the face of the block we look at
  scene.add(key,key.target,hemi,hood,gas,face,face.target,fill);
  const one=[1,1,1],set=(u,k,a,m=one)=>u.value.set(a[0]*k*m[0],a[1]*k*m[1],a[2]*k*m[2]);
  const home=gas.position.clone(),blue=gas.color.clone(),far=gas.distance;
  return{key,hemi,hood,gas,face,fill,mood:null,dark:0,beat:0,lent:null,
    /** something on the board glows: {at, c, d, k(t)}, standing at p. The gas flame far behind lends its lamp, because the number of
     *  lights is part of every shader: one more, and all of them would have to be built again on the spot */
    lend(l,p){this.lent=l;if(l){gas.position.set(p.x+l.at[0],p.y+l.at[1],p.z+l.at[2]);gas.color.set(l.c);gas.distance=l.d}else{gas.position.copy(home);gas.color.copy(blue);gas.distance=far}},
    shadow(size){const q=size>=2048?2:size>=1536?1:0;key.shadow.radius=q+1;setQuality(q);if(LITE.on){if(key.shadow.mapSize.x!=size||!key.shadow.map)LITE.shadow(key,size)}else if(key.shadow.mapSize.x!=size){key.shadow.mapSize.set(size,size*1.5);key.shadow.map?.dispose();key.shadow.map=null}},
    follow(cam,cook){if(cook)fill.position.set(cam.position.x+2.4,cam.position.y+1.6,cam.position.z+5.2);else fill.position.set(cam.position.x-1.7,cam.position.y+1.5,cam.position.z+.4)},
    update(t,k,chefX){const fl=1+.10*Math.sin(t*23)+.07*Math.sin(t*37),m=this.mood,d=this.dark,on=1-.95*d;k=Math.max(k,m?m.red:0);gas.intensity=this.lent?this.lent.k(t):9*fl*(1+3*d);const KC=m?.key||KEYC,kk=m?.kk||1,b=this.beat;key.color.setRGB(...KC);U.uChef.value.x=chefX;U.uRed.value=k;key.intensity=KEY*kk*(1-.90*d);hemi.intensity=.34*(1-.72*d);face.intensity=520*(1-.80*d);fill.intensity=48*(1-.62*d);
      set(U.uLK,KEY*kk*on,KC);set(U.uLT,20*on,[1,.88,.74],m?.wall);set(U.uLH,95*(1-.18*k)*(1-.9*d)*(1+.55*b),[1,.80,.58],m?.hood);set(U.uLF,16*fl*(1+1.6*d),[.22,.50,1.25],m?.fire);set(U.uLS,11*(1-.86*d)*(1+.9*b),[1,.66,.36],m?.shelf);set(U.uLU,9*on,[1,.82,.62]);
      hood.color.setRGB(1,.60-.34*k,.34-.27*k);hood.intensity=150*(1+k*.45);if(m?.back){const u=.72;hood.color.r+=(m.back[0]-hood.color.r)*u;hood.color.g+=(m.back[1]-hood.color.g)*u;hood.color.b+=(m.back[2]-hood.color.b)*u;hood.intensity*=m.k*(1+.9*b)}face.target.position.x=chefX;face.color.setRGB(1,.80-.10*k,.60-.16*k)}}
}
