import * as THREE from 'three';

// Jedna powtarzalna mapa szumu dla całego miasta. Próbkujemy ją w metrach,
// dzięki czemu plamy nie urywają się na granicach kwadratów i parkingów.
let noise;
function noiseTexture() {
  if(noise) return noise;
  let seed=3819;
  const data=Uint8Array.from({length:256*256},()=> {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed>>>24;
  });
  noise=new THREE.DataTexture(data,256,256,THREE.RedFormat);
  noise.magFilter=THREE.LinearFilter;
  noise.minFilter=THREE.LinearMipmapLinearFilter;
  noise.generateMipmaps=true;
  noise.wrapS=noise.wrapT=THREE.RepeatWrapping;
  noise.needsUpdate=true;
  return noise;
}

export function groundNoise(shader) {
  shader.uniforms.scatterMap={value:noiseTexture()};
  shader.fragmentShader=`
    uniform sampler2D scatterMap;
    float soil(vec2 p) {
      vec2 f=fract(p);
      vec2 uv=(floor(p)+.5+f*f*(3.-2.*f))/256.;
      return texture2D(scatterMap,uv).r;
    }
  `+shader.fragmentShader;
}

// Dla asfaltu UV przechowuje odległość od osi i połowę szerokości jezdni.
// Na parkingu drugie pole wynosi zero. Właściwe UV materiału pochodzą z pozycji.
export function roadUV(batch, a, b, halfWidth=0) {
  if(!halfWidth) return {point:(x,y,z,n)=>batch.point(x,y,z,n,0,0)};
  const dx=b[0]-a[0],dz=b[1]-a[1], length=Math.hypot(dx,dz)||1;
  return {
    point(x,y,z,n) {
      const across=((z-a[1])*dx-(x-a[0])*dz)/length;
      batch.point(x,y,z,n,across,halfWidth);
    }
  };
}

const stone=`
  diffuseColor.rgb*=vec3(1.02,1.12,1.25)*(.70+.43*mottle+.15*fine);
  diffuseColor.rgb*=mix(vec3(.67,.75,.66),vec3(1.),smoothstep(.15,.43,mottle));
`;
const paint=`
  float flakes=soil(p*67.);
  diffuseColor.rgb*=vec3(.86,.85,.77)*(.51+.31*fine+.18*mottle)*mix(.43,1.,smoothstep(.06,.26,flakes));
`;
const tarmac=`
  float dist=abs(lane.x), width=lane.y;
  float road=smoothstep(.5,1.6,width);
  float nearEdge=(1.-smoothstep(.05,.72,width-dist))*road;
  float offset=mix(0.,width*.5,smoothstep(2.05,2.55,width));
  float track=abs(abs(dist-offset)-.79+(mottle-.5)*.24);
  float worn=(1.-smoothstep(.035,.55,track))*road*smoothstep(.15,.55,mottle);
  vec2 q=mat2(.8,.6,-.6,.8)*p;
  vec2 shift=vec2(soil(q*.53),soil(q*.41+4.))-.5;
  #ifdef USE_MAP
    vec3 pavement=texture2D(map,p/6.+shift*.039).rgb;
    vec3 grain=texture2D(map,q/3.6+shift*.07).rgb;
    float cracks=smoothstep(.36,.75,mottle*.74+.26*fine);
    // Wygaszaj powtarzalne spękania tam, gdzie przeważa kruszywo.
    diffuseColor.rgb*=mix(max(grain,vec3(.059)),pavement,cracks);
  #endif
  diffuseColor.rgb*=vec3(.84,.92,1.03)*(.74+.44*mottle+.17*fine);
  diffuseColor.rgb*=1.-worn*(.084+.11*fine);
  diffuseColor.rgb*=mix(vec3(1.),vec3(.70,.65,.56),nearEdge*(.5+fine));
`;

export function roadFinish(material,kind) {
  const asphalt=kind==='asphalt';
  material.onBeforeCompile=shader=>{
    groundNoise(shader);
    const head='varying vec2 worldGround, lane;\n';
    shader.vertexShader=head+shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      worldGround=position.xz;
      lane=uv;
      ${asphalt?`#ifdef USE_NORMALMAP
        vNormalMapUv=worldGround/6.;
      #endif`:''}
    `);
    if(asphalt) shader.fragmentShader=shader.fragmentShader
      .replace('#include <map_fragment>','')
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp(.86-.064*worn+.094*(fine-.5)+.07*nearEdge,.74,.96);`);
    shader.fragmentShader=head+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=worldGround;
      vec2 r=mat2(.96,-.28,.28,.96)*p;
      float fine=soil(p*3.1)*.52+soil(r*9.)*.48;
      float mottle=soil(r*.18)*.47+soil(p*.59)*.32+soil(p*1.52)*.21;
      ${asphalt?tarmac:kind==='lines'?paint:stone}
    `);
  };
  material.customProgramCacheKey=()=> 'rybnik-ground-'+kind;
  return material;
}
