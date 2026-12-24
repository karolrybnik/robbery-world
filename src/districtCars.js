import * as THREE from 'three';

const enamel=[0xe3e3df,0x3a4d5e,0x2d3038,0x92979d,0xc0b8b2,0x812d29,0x243650,0x626e64];

// Pliki Car Kit mają wspólną paletę 8 × 4. Rozpoznajemy pole UV przed
// oświetleniem, aby przyciemnienie lakieru nie obejmowało reflektorów i tablic.
export function cityPaint(original, color) {
  const material=original.clone();
  if(!material.map) return material;
  material.color.setHex(0xffffff);
  material.onBeforeCompile=shader=>{
    shader.uniforms.enamel={value:new THREE.Color(color??0xffffff)};
    shader.fragmentShader='uniform vec3 enamel;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        vec2 cell=floor(vMapUv*vec2(8.,4.));
        bool glass=cell.y==3. && cell.x==0.;
        bool paint=cell.y==1. && cell.x>=3.;
        if(glass) diffuseColor.rgb=vec3(.019,.032,.042);
        else if(paint) {
          #ifdef USE_INSTANCING_COLOR
            diffuseColor.rgb=vColor.rgb;
          #else
            diffuseColor.rgb=enamel;
          #endif
          diffuseColor.rgb*=1.14-.34*fract(4.*vMapUv.y);
        } else if(cell.y==2. && cell.x<6.) diffuseColor.rgb*=.42;
      `)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=glass?.18:paint?.32:.76;`)
      .replace('#include <opaque_fragment>',`
        if(glass || paint){
          vec3 incident=normalize(-vViewPosition);
          vec3 ray=inverseTransformDirection(reflect(incident,normal),viewMatrix);
          float rim=pow(1.-clamp(-dot(incident,normal),0.,1.),4.);
          float above=smoothstep(.04,.31,ray.y);
          vec3 reflection=mix(vec3(.051,.063,.049),vec3(.45,.61,.8),above);
          float daylight=clamp(dot(ambientLightColor,vec3(2.4)),.04,1.);
          outgoingLight+=reflection*daylight*(glass?.22+.53*rim:.042+.26*rim);
        }
        #include <opaque_fragment>
      `);
  };
  return material;
}

export function paintTraffic(group,i,taxi) {
  const paints=new Map();
  group.traverse(part=>{
    if(!part.isMesh || part.material?.name!=='colormap') return;
    part.receiveShadow=true;
    const source=part.material;
    if(!paints.has(source)) paints.set(source,cityPaint(source,taxi?0xefaa21:enamel[i%enamel.length]));
    part.material=paints.get(source);
  });
}
