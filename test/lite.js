// The picture on phones and tablets.
//
// A phone packs three pixels into the space where a monitor has one, and has about a tenth of the power to fill them. What looks rich there is
// a sharp picture, not many passes over a soft one. So on a touch screen
//   - everything is drawn once, straight onto the screen, with smooth edges (MSAA). Every surface brings the film look of post.js along (look())
//   - only the big lamp with the shadow is worked out at every pixel. The other four are worked out at the corners of the triangles
//   - reflections come from one small cube with softer and softer copies, shadows from four soft looks into the depth picture
//   - light that is added on top (slashes, glow, embers) is laid over the finished colours the way a screen adds light
// Nothing in this file does anything on a computer: LITE.on is false there and every other file goes its usual way.
import * as THREE from 'three';
const Qs=new URLSearchParams(location.search),{CustomBlending,AdditiveBlending,NormalBlending,OneFactor,ZeroFactor,OneMinusSrcColorFactor,OneMinusSrcAlphaFactor,DstColorFactor}=THREE;
const V=(...a)=>({value:a.length>1?new THREE['Vector'+a.length](...a):a[0]});
export const LITE={on:window.PHONE??matchMedia('(pointer:coarse)').matches,aa:Qs.get('aa')!=='0',
  /** shared by every shader: lk exposure, saturation, what a flash adds; cub the room, ei how bright; sm the depth picture of the big lamp */
  u:{uLk:V(1,1,0),uCub:V(null),uEI:V(1),uSM:V(null),uSt:V(1/768,1/1152),uSi:V(1/18,1/48,1/42),uSw:{value:new THREE.Matrix3()},
    // the lamps as they stand in the room: the big one, hood, gas, the one that travels with the camera, the one on his face, sky and ground
    uShM:{value:new THREE.Matrix4()},uKd:V(0,1,0),uKc:V(1,1,1),uL0:V(0,0,0,1),uL1:V(0,0,0,1),uL2:V(0,0,0,1),uL3:V(0,0,0,1),uC0:V(0,0,0),uC1:V(0,0,0),uC2:V(0,0,0),uC3:V(0,0,0),uFd:V(0,0,1),uFc:V(0,0),uHs:V(0,0,0),uHg:V(0,0,0)}};
const CC=THREE.ShaderChunk;

/* ---------- the film look: film() in post.js, as a formula that is cheap enough for every pixel (largest miss 2 steps of 255 in greys) ---------- */
export const LOOK_GL=`uniform mediump vec3 uLk;
mediump vec3 look(mediump vec3 c){c=min(max(c,vec3(0.))*(vec3(.7931,.8092,.8912)*uLk.x)+uLk.z,vec3(60.));c=mix(c,vec3(dot(c,vec3(.2126,.7152,.0722))),.0355);
  mediump vec3 r=sqrt(c);c=clamp(r*(2.2033*r+.7474)/(r*(2.2149*r+.0432)+1.)-.0505,0.,1.);mediump float l=dot(c,vec3(.2126,.7152,.0722)),t=min(1.,l*1.6);
  return clamp((l+(c-l)*(uLk.y*(1.1097-.1604*t)))*(1.+vec3(-.0552,-.0032,.0473)*(1.-t)),0.,1.);}
mediump vec3 glow(mediump vec3 c){c=max(c,vec3(0.))*uLk.x;return 1.-exp(-c*(1.4+.8*min(c,vec3(8.))));}
mediump vec3 cover(mediump vec3 c){return min(c*1.1/(c+.28),vec3(1.));}
`;

/** the same lamps for shaders that are not three's: at the corners, in the room. d: where most of the light in front comes from, r: its colour, back: what comes from behind him */
export const LAMPS_GL=`uniform vec4 uL0,uL1,uL2,uL3;uniform vec3 uC0,uC1,uC2,uC3,uFd,uHs,uHg;uniform vec2 uFc;
vec4 lampAt(vec4 l,vec3 P){vec3 d=l.xyz-P;float q=dot(d,d),i=inversesqrt(q),k=q/(l.w*l.w);k=clamp(1.-k*k,0.,1.);return vec4(d*i,k*k/max(q,.01));}
void lamps(vec3 P,vec3 N,out vec3 d,out vec3 r,out vec3 back){vec4 a=lampAt(uL0,P),b=lampAt(uL1,P),c=lampAt(uL2,P),e=lampAt(uL3,P);back=uC0*(a.w*clamp((dot(N,a.xyz)+.18)*.72,0.,1.))+uC1*(b.w*clamp((dot(N,b.xyz)+.18)*.72,0.,1.));
  vec3 x=uC2*c.w,y=uC3*(e.w*smoothstep(uFc.x,uFc.y,dot(e.xyz,uFd))),s=x+y;d=c.xyz*dot(x,vec3(.3333))+e.xyz*dot(y,vec3(.3333));r=s/max(dot(s,vec3(.3333)),1e-4);}
`;
/** and the shadow of the big one; p: the place in its depth picture */
export const SUN_GL=`uniform highp sampler2DShadow uSM;uniform highp vec2 uSt;
float sunShadow(highp vec3 p){highp vec2 a=uSt*vec2(.62,1.45),b=uSt*vec2(1.45,-.62);highp float z=p.z-.0006;return .25*(texture(uSM,vec3(p.xy+a,z))+texture(uSM,vec3(p.xy-a,z))+texture(uSM,vec3(p.xy+b,z))+texture(uSM,vec3(p.xy-b,z)));}
`;

/* ---------- how light falls: three's own code with everything taken out that this game has no use for on a phone ---------- */
const LAMPS_V=`
#if defined(STANDARD) && NUM_POINT_LIGHTS>0
varying vec3 vLd,vLr,vLi;
struct PointLight{vec3 position;vec3 color;float distance;float decay;};uniform PointLight pointLights[NUM_POINT_LIGHTS];
#if NUM_SPOT_LIGHTS>0
struct SpotLight{vec3 position;vec3 direction;vec3 color;float distance;float decay;float coneCos;float penumbraCos;};uniform SpotLight spotLights[NUM_SPOT_LIGHTS];
#endif
vec4 lampAt(vec3 p,vec3 P,float far){vec3 d=p-P;float q=dot(d,d),l=sqrt(q),k=l/far;k*=k;k=clamp(1.-k*k,0.,1.);return vec4(d/l,k*k/max(q,.01));}
#endif`;
const LAMPS=`
#if defined(STANDARD) && NUM_POINT_LIGHTS>0
{ // lamp 0 hangs behind the chef, 1 is the gas, 2 travels with the camera; the spot is the one on his face
  vec3 P=mvPosition.xyz,N=vNormal;vec3 back=vec3(0.),D=vec3(0.),C=vec3(0.);float fr=1.-abs(dot(N,normalize(P)));fr*=fr*fr*.30;
  #pragma unroll_loop_start
  for(int i=0;i<NUM_POINT_LIGHTS;i++){{vec4 a=lampAt(pointLights[i].position,P,pointLights[i].distance);vec3 c=pointLights[i].color*a.w;if(UNROLLED_LOOP_INDEX<2){float nl=dot(N,a.xyz);back+=c*(clamp((nl+.20)*.70,0.,1.)+fr*clamp(nl+.35,0.,1.));}else{D+=a.xyz*dot(c,vec3(.3333));C+=c;}}}
  #pragma unroll_loop_end
  #if NUM_SPOT_LIGHTS>0
  {vec4 a=lampAt(spotLights[0].position,P,spotLights[0].distance);float s=smoothstep(spotLights[0].coneCos,spotLights[0].penumbraCos,dot(a.xyz,spotLights[0].direction));vec3 c=spotLights[0].color*(a.w*s);D+=a.xyz*dot(c,vec3(.3333));C+=c;}
  #endif
  vLi=back;vLd=D;vLr=C/max(dot(C,vec3(.3333)),1e-4);
}
#endif`;
const LIGHTS_BEGIN=`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
geometryClearcoatNormal = clearcoatNormal;
#endif
IncidentLight directLight;
#if NUM_POINT_LIGHTS > 0
{ float n_ = max( length( vLd ), 1e-4 ); directLight.direction = vLd / n_; directLight.color = vLr * n_; directLight.visible = true;
RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); }
#endif
#if NUM_DIR_LIGHTS > 0
DirectionalLight directionalLight;
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
DirectionalLightShadow directionalLightShadow;
#endif
#pragma unroll_loop_start
for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
directionalLight = directionalLights[ i ];
getDirectionalLightInfo( directionalLight, directLight );
#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
directionalLightShadow = directionalLightShadows[ i ];
directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
#endif
RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
}
#pragma unroll_loop_end
#endif
vec3 iblIrradiance = vec3( 0.0 );
vec3 irradiance = vec3( 0.0 );
#if NUM_POINT_LIGHTS > 0
irradiance += vLi;
#endif
#if NUM_HEMI_LIGHTS > 0
irradiance += getHemisphereLightIrradiance( hemisphereLights[ 0 ], geometryNormal );
#endif
vec3 radiance = vec3( 0.0 );
vec3 clearcoatRadiance = vec3( 0.0 );`;
const ENV=`
vec3 cubeAt(vec3 v,float r){return textureLod(uCub,(vec4(v,0.)*viewMatrix).xyz,r*5.).rgb*uEI;}
vec3 getIBLIrradiance(const in vec3 n){return PI*cubeAt(n,1.);}
vec3 getIBLRadiance(const in vec3 v,const in vec3 n,const in float r){return cubeAt(mix(reflect(-v,n),n,r*r),r);}
`;
// highlights by Karis' formula for phones, written so that half precision is enough (1-nh*nh is the length of a cross product); what is reflected twice is left out
const PHYS=`
struct PhysicalMaterial { vec3 diffuseColor; float roughness; vec3 specularColor; float specularF90; float dispersion;
#ifdef USE_CLEARCOAT
float clearcoat; float clearcoatRoughness; vec3 clearcoatF0; float clearcoatF90;
#endif
#ifdef IOR
float ior;
#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
float hot(vec3 l,vec3 v,vec3 n,float r){vec3 h=normalize(l+v),x=cross(n,h);float a=r*r,m=clamp(dot(n,h),0.,1.)*a,p=a/(dot(x,x)+m*m+1e-4),lh=clamp(dot(l,h),0.,1.);return min(p*p*RECIPROCAL_PI/(max(.1,lh*lh)*(a*4.+2.)),80.);}
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) { return material.specularColor * hot( lightDir, viewDir, normal, material.roughness ); }
#ifdef USE_CLEARCOAT
vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) { return material.clearcoatF0 * hot( lightDir, viewDir, normal, material.clearcoatRoughness ); }
#endif
vec2 DFGApprox( const in vec3 normal, const in vec3 viewDir, const in float roughness ) { float nv = saturate( dot( normal, viewDir ) ); vec4 r = roughness * vec4( - 1, - 0.0275, - 0.572, 0.022 ) + vec4( 1, 0.0425, 1.04, - 0.04 ); float a = min( r.x * r.x, exp2( - 9.28 * nv ) ) * r.x + r.y; return vec2( - 1.04, 1.04 ) * a + r.zw; }
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) { vec2 f = DFGApprox( normal, viewDir, roughness ); return specularColor * f.x + specularF90 * f.y; }
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
	clearcoatSpecularDirect += saturate( dot( geometryClearcoatNormal, directLight.direction ) ) * directLight.color * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifndef CLOTH
	reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	#endif
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) { reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor ); }
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
	clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef CLOTH
	reflectedLight.indirectDiffuse += ( material.diffuseColor + .045 ) * irradiance * RECIPROCAL_PI;
	#else
	vec3 f = EnvironmentBRDF( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.roughness );
	reflectedLight.indirectSpecular += radiance * f;
	reflectedLight.indirectDiffuse += material.diffuseColor * irradiance * ( RECIPROCAL_PI * ( 1.0 - max( f.r, max( f.g, f.b ) ) ) );
	#endif
}
#define RE_Direct				RE_Direct_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
`;
/** four soft looks into the depth picture. uSM is read with a comparison, so the chip blends four neighbours at each of them by itself */
const SHADOW=`
#if NUM_DIR_LIGHT_SHADOWS > 0
uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
varying highp vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
struct DirectionalLightShadow { highp float shadowIntensity; highp float shadowBias; highp float shadowNormalBias; highp float shadowRadius; highp vec2 shadowMapSize; }; // the same precision as in the program for the corners, or the two do not fit together
uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
#endif
uniform highp sampler2DShadow uSM;uniform highp vec2 uSt;uniform highp vec3 uSi;uniform mat3 uSw;
float getShadow( sampler2D m, vec2 size, float I, highp float bias, float radius, highp vec4 c ) { highp vec3 p = c.xyz; p.z += bias; if ( any( greaterThan( abs( p - .5 ), vec3( .5 ) ) ) ) return 1.;
	highp vec2 a = uSt * vec2( .62, 1.45 ), b = uSt * vec2( 1.45, -.62 );
	return .25 * ( texture( uSM, vec3( p.xy + a, p.z ) ) + texture( uSM, vec3( p.xy - a, p.z ) ) + texture( uSM, vec3( p.xy + b, p.z ) ) + texture( uSM, vec3( p.xy - b, p.z ) ) ); }
`;
/** the same for the chefs: a disc of fixed size on their clothes, held along the surface (softSh in cast-rig.js) */
export const SOFT_GL=`
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS>0
uniform highp mat4 directionalShadowMatrix[NUM_DIR_LIGHT_SHADOWS];
float softSh(sampler2D m,highp mat4 M,highp vec4 c,highp float bias,float I){highp vec3 p=c.xyz;if(any(greaterThan(abs(p-.5),vec3(.5))))return 1.;
  vec3 a=uSw*gN;float k=smoothstep(.34,-.02,a.z);p+=vec3(a.xy,-a.z)*uSi*(.012+.24*k);vec2 sl=a.xy*((1.-k)*uSi.z*float(SHR)/max(a.z,.15));highp vec2 sc=uSi.xy*float(SHR);highp float z=p.z-uSi.z*.018,lim=uSi.z*.45;
  #define TAP(X,Y) texture(uSM,vec3(p.xy+vec2(X,Y)*sc,z+clamp(dot(sl,vec2(X,Y)),-lim,lim)))
  return .25*(TAP(.30,.72)+TAP(-.72,.30)+TAP(-.30,-.72)+TAP(.72,-.30));}
#endif
`;

if(LITE.on){
  const D=CC.lights_pars_begin,cut=(a,b)=>D.slice(D.indexOf(a),D.indexOf(b,D.indexOf(a)));
  CC.lights_pars_begin='uniform bool receiveShadow;\nuniform vec3 ambientLightColor;\n#if NUM_DIR_LIGHTS > 0\nstruct DirectionalLight { vec3 direction; vec3 color; };\nuniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];\nvoid getDirectionalLightInfo( const in DirectionalLight d, out IncidentLight light ) { light.color = d.color; light.direction = d.direction; light.visible = true; }\n#endif\n#if NUM_HEMI_LIGHTS > 0\nstruct HemisphereLight { vec3 direction; vec3 skyColor; vec3 groundColor; };\nuniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];\nvec3 getHemisphereLightIrradiance( const in HemisphereLight h, const in vec3 n ) { return mix( h.groundColor, h.skyColor, 0.5 * dot( n, h.direction ) + 0.5 ); }\n#endif\n';
  CC.logdepthbuf_pars_vertex=LAMPS_V;CC.logdepthbuf_vertex=LAMPS;CC.logdepthbuf_pars_fragment='\n#if defined(STANDARD) && NUM_POINT_LIGHTS>0\nvarying vec3 vLd,vLr,vLi;\n#endif\n';CC.logdepthbuf_fragment='';
  // moving a corner with its bones: one bone after the other into one matrix. Four of them side by side do not fit into the chip's registers, and that alone made it eight times as slow
  CC.skinning_pars_vertex='#ifdef USE_SKINNING\nuniform mat4 bindMatrixInverse;uniform highp sampler2D boneTexture;\nvoid bone(inout mat4 B,float i,float w){int s=textureSize(boneTexture,0).x,j=int(i)*4,x=j%s,y=j/s;B+=mat4(texelFetch(boneTexture,ivec2(x,y),0),texelFetch(boneTexture,ivec2(x+1,y),0),texelFetch(boneTexture,ivec2(x+2,y),0),texelFetch(boneTexture,ivec2(x+3,y),0))*w;}\n#endif\n';
  CC.skinbase_vertex='#ifdef USE_SKINNING\nmat4 bones_=mat4(0.);bone(bones_,skinIndex.x,skinWeight.x);bone(bones_,skinIndex.y,skinWeight.y);bone(bones_,skinIndex.z,skinWeight.z);bone(bones_,skinIndex.w,skinWeight.w);\n#define boneMatX bones_\n#endif\n';
  CC.skinnormal_vertex='#ifdef USE_SKINNING\nobjectNormal=mat3(bindMatrixInverse)*(mat3(bones_)*objectNormal);\n#endif\n';CC.skinning_vertex='#ifdef USE_SKINNING\ntransformed=(bindMatrixInverse*vec4((bones_*vec4(transformed,1.)).xyz,1.)).xyz;\n#endif\n';
  CC.lights_fragment_begin=LIGHTS_BEGIN;CC.lights_physical_pars_fragment=PHYS;CC.shadowmap_pars_fragment='#ifdef USE_SHADOWMAP\n'+SHADOW+'#endif\n';
  CC.cube_uv_reflection_fragment='';CC.envmap_common_pars_fragment='uniform samplerCube uCub;uniform float uEI;\n';CC.envmap_physical_pars_fragment=ENV;
  CC.lights_fragment_maps='\niblIrradiance += getIBLIrradiance( geometryNormal );\n#ifndef CLOTH\nradiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );\n#endif\n#ifdef USE_CLEARCOAT\nclearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );\n#endif\n';
  CC.fog_pars_fragment='#ifdef USE_FOG\nuniform vec3 fogColor;varying highp float vFogDepth;uniform highp float fogDensity;\n#endif\n';CC.fog_fragment='#ifdef USE_FOG\n{float g=fogDensity*vFogDepth;gl_FragColor.rgb=mix(fogColor,gl_FragColor.rgb,exp(-g*g));}\n#endif\n';
  CC.lights_physical_fragment=CC.lights_physical_fragment.replace(/vec3 dxy[^;]*;\s*float geometryRoughness[^;]*;/,'').replace(/material\.\w+ \+= geometryRoughness;/g,'').replace(/0\.0525/g,'.07');
  CC.colorspace_fragment='';CC.tonemapping_fragment=''}

/* ---------- every shader of the game passes through here once: the film look goes on at its end ----------
   Light on top of a finished colour: in post.js it is added before the film look, which leaves less and less of it the brighter the ground is. Here it is laid
   over the way two projectors add up, 1-(1-a)(1-b), with a curve that comes out the same over the dark wall, the board and white cloth */
const kind=m=>{if(m.isMeshDepthMaterial||m.isMeshDistanceMaterial||m.colorWrite===false||m.userData.raw)return 0;const b=m.blending;
  if(b==AdditiveBlending||b==CustomBlending&&m.blendSrc==OneFactor&&m.blendDst==OneFactor)return 3; // only adds light
  if(b==CustomBlending&&m.blendSrc==DstColorFactor)return 5; // light on a surface: multiplies
  if(b==CustomBlending&&m.blendSrc==OneFactor)return 4; // adds light and covers
  return m.transparent?2:1};
const END=[,'gl_FragColor.rgb=look(gl_FragColor.rgb);','gl_FragColor.rgb=look(gl_FragColor.rgb);',
  'gl_FragColor=vec4(glow(gl_FragColor.rgb*LA),1.);',
  '{float a=clamp(gl_FragColor.a,0.,1.),k=sqrt(1.-a);vec3 c=mix(glow(gl_FragColor.rgb),cover(gl_FragColor.rgb),a);float l=dot(c,vec3(.34,.46,.20));gl_FragColor=vec4(c-(c-l)*(.55*k),1.-k*(1.-l*k));}',
  'gl_FragColor=vec4(min(pow(1.+max(gl_FragColor.rgb,vec3(0.)),vec3(.5))-1.,vec3(1.)),1.);'];
LITE.kind=kind;
/** s: what three hands to onBeforeCompile, m: the material */
LITE.fit=(s,m)=>{const k=m.userData.lite??=kind(m);Object.assign(s.uniforms,LITE.u,m.userData.un0);if(!k)return;let f=s.fragmentShader;
  const end=END[k].replace('LA',m.blending==AdditiveBlending?'gl_FragColor.a':'1.');
  if(!f.includes('uLk;'))f=LOOK_GL+f;if(m.userData.cloth)f='#define CLOTH\n'+f;
  // places, pictures' coordinates and noise stay exact; from the lamps on everything is colour and direction, which these chips work out twice as fast in half precision
  if(f.includes('#include <lights_physical_fragment>'))f=f.replace('#include <cube_uv_reflection_fragment>','precision mediump float;\n#include <cube_uv_reflection_fragment>').replace(/void\s+main\s*\(\s*\)\s*\{/,'precision highp float;\nvoid main() {').replace('#include <lights_physical_fragment>','precision mediump float;\n#include <lights_physical_fragment>');
  if(f.includes('#include <dithering_fragment>'))f=f.replace('#include <dithering_fragment>',end);
  else if(!m.userData.looks)f=f.replace(/void\s+main\s*\(\s*(void)?\s*\)/,'void main_()')+`\nvoid main(){main_();${end}}`;
  s.fragmentShader=f;
  if(k==3){m.blending=CustomBlending;m.blendSrc=OneFactor;m.blendDst=OneMinusSrcColorFactor}if(k>2){m.blendSrcAlpha=ZeroFactor;m.blendDstAlpha=OneFactor}else if(k==2&&m.blending==NormalBlending){m.blending=CustomBlending;m.blendSrc=THREE.SrcAlphaFactor;m.blendDst=OneMinusSrcAlphaFactor;m.blendSrcAlpha=ZeroFactor;m.blendDstAlpha=OneFactor}};
if(LITE.on){const P=THREE.Material.prototype;P.onBeforeCompile=function(s){LITE.fit(s,this)};P.customProgramCacheKey=function(){return'lite'+(this.userData.lite??=kind(this))}}

/* ---------- what shiny things see: the room as a small cube, made ahead of time (tools: phone/cube.mjs). Each next copy is as soft as a rougher surface ---------- */
const STEPS=6,SIDE=128;
const half=THREE.DataUtils.toHalfFloat;
function cube(size,steps,at){ // at(face, level, x, y, n) -> [r, g, b]
  const lv=[];for(let l=0,n=size;l<steps;l++,n>>=1)lv.push(Array.from({length:6},(_,f)=>{const d=new Uint16Array(n*n*4),one=half(1);for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++){const c=at(f,l,x,y,n);d[i++]=half(c[0]);d[i++]=half(c[1]);d[i++]=half(c[2]);d[i++]=one}const t=new THREE.DataTexture(d,n,n,THREE.RGBAFormat,THREE.HalfFloatType);return t}));
  const t=new THREE.CubeTexture(lv[0]);t.format=THREE.RGBAFormat;t.type=THREE.HalfFloatType;t.colorSpace=THREE.NoColorSpace;t.flipY=false;t.generateMipmaps=false;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.mipmaps=lv.slice(1).map(F=>({image:F}));t.needsUpdate=true;return t}
/** the direction a texel of a cube face looks into */
export const faceDir=(f,x,y,n)=>{const a=2*(x+.5)/n-1,b=2*(y+.5)/n-1;const v=[[1,-b,-a],[-1,-b,a],[a,1,b],[a,-1,-b],[a,-b,1],[-a,-b,-1]][f],l=Math.hypot(...v);return[v[0]/l,v[1]/l,v[2]/l]};
/** img: the six faces side by side, the softer copies below (the smallest three with every dot four dots wide), square roots of light */
LITE.room=img=>{const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0);const d=g.getImageData(0,0,c.width,c.height).data,W=c.width,k=n=>n<32?4:1,row=[0];for(let l=1,n=SIDE;l<STEPS;l++,n>>=1)row[l]=row[l-1]+n*k(n);
  return LITE.u.uCub.value=cube(SIDE,STEPS,(f,l,x,y,n)=>{const m=k(n),i=((row[l]+y*m+(m>>1))*W+(f*n+x)*m+(m>>1))*4,q=k=>{const v=d[i+k]/255;return v*v*24};return[q(0),q(1),q(2)]})};
/** a cube out of a function of direction, for the light the blades carry with them */
LITE.cubeOf=(f,n=32)=>{const L=[];for(let l=0,m=n;m>=4;l++,m>>=1)L.push(m);const T=[[]];for(let k=0;k<6;k++){const a=new Float32Array(n*n);for(let y=0;y<n;y++)for(let x=0;x<n;x++)a[y*n+x]=f(...faceDir(k,x,y,n));T[0].push(a)}
  for(let l=1;l<L.length;l++){const m=L[l],p=L[l-1];T.push(T[l-1].map(s=>{const a=new Float32Array(m*m);for(let y=0;y<m;y++)for(let x=0;x<m;x++)a[y*m+x]=(s[2*y*p+2*x]+s[2*y*p+2*x+1]+s[(2*y+1)*p+2*x]+s[(2*y+1)*p+2*x+1])/4;return a}))}
  return cube(n,L.length,(k,l,x,y,m)=>{const v=T[l][k][y*m+x];return[v,v,v]})};
/** give a material its own surroundings instead of the room */
LITE.own=(m,tex,k)=>{m.userData.un0={uCub:{value:tex},uEI:{value:k}};const key=m.customProgramCacheKey;return m};

/* ---------- skin: the slopes of its pores and creases, the shade in them and how it shines, painted once into one picture ---------- */
LITE.paint=(R,w,h,fs,un,{wrap=THREE.ClampToEdgeWrapping,an=1}={})=>{const P=LITE.easel??={cam:new THREE.Camera(),s:new THREE.Scene(),q:new THREE.Mesh(new THREE.PlaneGeometry(2,2))},{cam,s,q}=P;q.frustumCulled=false;s.add(q);
  const t=new THREE.WebGLRenderTarget(w,h,{depthBuffer:false,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,wrapS:wrap,wrapT:wrap,anisotropy:an}),m=q.material=new THREE.ShaderMaterial({uniforms:un,vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 u;'+fs,depthTest:false,depthWrite:false});
  m.userData.raw=1;const was=R.getRenderTarget();R.setRenderTarget(t);R.render(s,cam);R.setRenderTarget(was);m.dispose();t.texture.of=t;return t.texture};
LITE.skin=(hgt,msk)=>{const n=hgt.image?.width||1024,t=LITE.paint(LITE.R,n,n,`uniform sampler2D h,m;uniform float e;void main(){float a=texture2D(h,u).r,x=texture2D(h,u+vec2(e,0.)).r,y=texture2D(h,u+vec2(0.,e)).r;vec3 k=texture2D(m,u).rgb;gl_FragColor=vec4(clamp(vec2(a-x,a-y)*float(${n}./2048.*3.4)*.5+.5,0.,1.),k.r,k.g);}`,{h:{value:hgt},m:{value:msk},e:{value:1/n}},{an:2});hgt.dispose();msk.dispose();return t};

/* ---------- the big lamp's shadow: only depth is drawn, and it is read with a comparison ---------- */
LITE.shadow=(key,size)=>{const s=key.shadow,w=size,h=size*1.5;s.camera.updateProjectionMatrix();s.mapSize.set(w,h);if(s.map){s.map.depthTexture?.dispose();s.map.dispose()}
  const t=s.map=new THREE.WebGLRenderTarget(w,h,{format:THREE.RedFormat,type:THREE.UnsignedByteType,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,generateMipmaps:false});t.texture.name='shadow';
  const d=t.depthTexture=new THREE.DepthTexture(w,h,THREE.UnsignedShortType);d.minFilter=d.magFilter=THREE.LinearFilter;d.compareFunction=THREE.LessEqualCompare;LITE.u.uSM.value=d;LITE.u.uSt.value.set(1/w,1/h)};
const dm={};
/** what casts it: one depth material for each kind of thing, so that three does not look for a new shader at every object */
if(LITE.on){const get=function(){const k=(this.isSkinnedMesh?1:0)+(this.isInstancedMesh?2:0)+(this.geometry?.morphAttributes?.position?4+8*this.geometry.morphAttributes.position.length:0);return dm[k]??=Object.assign(new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking}),{colorWrite:false})};
  Object.defineProperty(THREE.Mesh.prototype,'customDepthMaterial',{configurable:true,get,set(v){if(v)v.colorWrite=false;Object.defineProperty(this,'customDepthMaterial',{value:v,writable:true,configurable:true,enumerable:true})}})}

/* ---------- in place of the passes of post.js ---------- */
const mr=new THREE.Matrix4(),m3=new THREE.Matrix3(),m4=new THREE.Matrix3();
export class Straight{
  constructor(r,lights){this.r=r;this.level=0;this.samples=0;this.dof=false;this.lights=lights;this.s=new THREE.Scene();this.cam=new THREE.Camera();const v=x=>({value:x});
    this.fin={uniforms:{red:v(0),fl:v(new THREE.Vector3()),ca:v(0),expo:v(1),sat:v(1),vig:v(.34),blm:v(0)}};this.F=[this.fin,this.fin,this.fin];
    // the corners of the picture are a little darker; in the last phase they turn red. Worked out on a coarse grid, laid over everything as a multiplication
    const u=this.o={uRed:v(0),uVig:v(.34)};this.over=new THREE.Mesh(new THREE.PlaneGeometry(2,2,10,14),new THREE.ShaderMaterial({name:'corners',uniforms:u,transparent:true,depthTest:false,depthWrite:false,blending:CustomBlending,blendSrc:ZeroFactor,blendDst:THREE.SrcColorFactor,blendSrcAlpha:ZeroFactor,blendDstAlpha:OneFactor,
      vertexShader:'uniform float uRed,uVig;varying vec3 c;void main(){vec2 q=position.xy*.5;float r=dot(q,q),p=min(uRed*1.82,1.);c=pow(mix(vec3(1.),vec3(1.,.72,.70),uRed*smoothstep(.10,.45,r))*(1.-.17*p)*(1.-uVig*smoothstep(.10,.80,r)),vec3(.62));gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:'varying vec3 c;void main(){gl_FragColor=vec4(c,1.);}'}));this.over.material.userData.raw=1;this.over.frustumCulled=false;this.over.renderOrder=1e4;this.over.name='fx-corners'}
  size(w,h){this.W=w;this.H=h}
  free(){}
  mats(){return[[],[]]}
  touch(){}
  render(sc,cam,t){const r=this.r,F=this.fin.uniforms,L=LITE.u,f=F.fl.value,k=(f.x+f.y+f.z)/3,key=this.lights.key;if(this.over.parent!==sc)sc.add(this.over);
    L.uLk.value.set(F.expo.value*(1+k*.75),F.sat.value,k*k*.046);L.uEI.value=sc.environmentIntensity;this.o.uRed.value=F.red.value;this.o.uVig.value=F.vig.value;
    // from the direction a surface faces as the camera sees it to how the lamp sees it
    cam.updateMatrixWorld();key.updateMatrixWorld();key.target.updateMatrixWorld();if(!this.lit){key.shadow.updateMatrices(key);this.lit=true}
    m3.setFromMatrix4(cam.matrixWorld);m4.setFromMatrix4(key.shadow.camera.matrixWorld).transpose();L.uSw.value.multiplyMatrices(m4,m3);
    {const l=this.lights,P=(u,o)=>u.value.set(o.position.x,o.position.y,o.position.z,o.distance||99),C=(u,o)=>u.value.set(o.color.r,o.color.g,o.color.b).multiplyScalar(o.intensity);P(L.uL0,l.hood);P(L.uL1,l.gas);P(L.uL2,l.fill);P(L.uL3,l.face);C(L.uC0,l.hood);C(L.uC1,l.gas);C(L.uC2,l.fill);C(L.uC3,l.face);C(L.uKc,key);C(L.uHs,l.hemi);L.uHg.value.set(l.hemi.groundColor.r,l.hemi.groundColor.g,l.hemi.groundColor.b).multiplyScalar(l.hemi.intensity);
      L.uKd.value.subVectors(key.position,key.target.position).normalize();L.uFd.value.subVectors(l.face.position,l.face.target.position).normalize();L.uFc.value.set(Math.cos(l.face.angle),Math.cos(l.face.angle*(1-l.face.penumbra)));L.uShM.value.copy(key.shadow.matrix)}
    r.setRenderTarget(null);r.render(sc,cam)}
}
