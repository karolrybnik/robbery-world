// Materiały domu, który spada: te same co w mieście, ale karta graficzna przesuwa każdy kawałek osobno, przypala dziury i brudzi gruz.
import * as THREE from 'three';
import { atmosphere } from './atmosphere.js';
import { FELL } from './fellPlan.js';

export const SCARS = 4; // tyle osmalonych dziur pamięta jeden dom

const move = `attribute vec3 pivot; attribute vec4 shift; attribute vec3 spin;
uniform float fellTime; uniform vec4 fellTip; varying vec3 vFell; varying float vDust;
vec3 fellTurn(vec3 v,float part){
  float angle=length(spin)*part;
  if(angle<.0001) return v;
  vec3 axis=normalize(spin);
  return v*cos(angle)+cross(axis,v)*sin(angle)+axis*dot(axis,v)*(1.-cos(angle));
}
float fellAge(){ return max(0.,fellTime-shift.w); }
float fellLand(){ return sqrt(2.*max(.02,shift.y)/${FELL.pull.toFixed(1)}); }
float fellPart(){ float land=fellLand(); return fellTip.z>0. ? smoothstep(fellTip.z-.1,fellTip.z+1.1,fellAge()) : smoothstep(land*.62,land+.45,fellAge()); }
// Komin (towerPlan.js): fellTip = w którą stronę pada (x, z) i ile sekund. Najpierw obraca się cały wokół stopy, coraz szybciej.
vec3 fellTilt(vec3 v){
  if(fellTip.z<=0.) return v;
  float k=clamp(fellAge()/fellTip.z,0.,1.); k*=k;
  float angle=1.5708*k*(.6+.4*k),along=dot(v.xz,fellTip.xy);
  return vec3(v.xz+fellTip.xy*(along*(cos(angle)-1.)+v.y*sin(angle)),v.y*cos(angle)-along*sin(angle)).xzy;
}
vec3 fellMove(vec3 p){
  float age=fellAge();
  if(age<=0.) return p;
  if(fellTip.z>0.){ // leżący komin rozsypuje się na kawałki
    vec3 at=fellTilt(pivot);
    float late=max(0.,age-fellTip.z);
    at.xz+=shift.xz*smoothstep(0.,1.4,late);
    at.y=max(shift.y,at.y-${(FELL.pull / 2).toFixed(2)}*late*late);
    return at+fellTurn(fellTilt(p-pivot),fellPart());
  }
  float land=fellLand(),fall=min(age,land);
  float down=min(shift.y,${(FELL.pull / 2).toFixed(2)}*fall*fall);
  vec3 to=pivot+fellTurn(p-pivot,fellPart());
  to.xz+=shift.xz*smoothstep(land*.35,land+.6,age);
  to.y-=down;
  return to;
}
`;
const scorch = `uniform vec4 fellScars[${SCARS}]; uniform float fellTime; varying vec3 vFell; varying float vDust;
// Miękkie plamy, bez kratki.
float fellNoise(vec3 p){ return .5+.5*sin(p.x*2.9+1.8*sin(p.z*2.3+p.y))*sin(p.y*3.1+p.z*1.7+1.6*sin(p.x*1.9)); }
float fellBurnt(){
  float left=1.;
  for(int i=0;i<${SCARS};i++){
    if(fellScars[i].w<=0.) continue;
    float far=distance(vFell,fellScars[i].xyz)/fellScars[i].w;
    left*=mix(.1,1.,smoothstep(.95,2.1+.5*sin((vFell.y*2.3+vFell.x*1.7)*min(1.,2./fellScars[i].w)),far));
  }
  return left;
}
`;

const ready = new WeakMap(); // materiał miasta → jego wersja z kawałków, wspólna dla programu na karcie graficznej

// uniforms = { fellTime, fellTip, fellScars, lit } jednego domu.
export function fellMaterial(source, uniforms, colored = source.vertexColors) {
  const material = source.clone();
  material.vertexColors = colored; // kolor kopii (InstancedMesh) jest teraz zapisany w punktach
  const key = ready.get(source) ?? `${source.customProgramCacheKey()}fell`;
  ready.set(source, key);
  material.onBeforeCompile = (shader, renderer) => {
    source.onBeforeCompile.call(source, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = move + shader.vertexShader
      .replace('wallPoint=(modelMatrix*vec4(position,1.)).xyz; wallNormal=normalize(mat3(modelMatrix)*normal);', 'wallPoint=(modelMatrix*vec4(transformed,1.)).xyz; wallNormal=normalize(mat3(modelMatrix)*fellTurn(fellTilt(normal),fellPart()));')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal=fellTurn(fellTilt(objectNormal),fellPart());')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vFell=position; vDust=fellPart(); transformed=fellMove(transformed);');
    shader.fragmentShader = scorch + shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.37,.33)*(.8+.3*fellNoise(vFell)),vDust*(.42+.3*fellNoise(vFell*.7)));')
      .replace('#include <opaque_fragment>', 'outgoingLight*=fellBurnt();\n#include <opaque_fragment>');
  };
  material.customProgramCacheKey = () => key;
  return material;
}

export const fellUniforms = () => ({
  fellTime: { value: 0 },
  fellTip: { value: new THREE.Vector4(0, 0, 0, 0) },
  fellScars: { value: Array.from({ length: SCARS }, () => new THREE.Vector4(0, 0, 0, 0)) },
  lit: { value: atmosphere.lit.value }, // w zawalonym domu gasną okna
});
