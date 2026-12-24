// Spalone auto: czarna, zardzewiała blacha bez szyb, wypalone od góry. Zwykły materiał wraca, gdy auto znowu jest całe.
import * as THREE from 'three';

const looks = {};
// panels = model z Blendera (streetCars.js): UV.x = 2 to szkło, którego po wybuchu nie ma.
function burntMaterial(panels) {
  if (looks[panels]) return looks[panels];
  const material = looks[panels] = new THREE.MeshStandardMaterial({ color: 0x8a8178, roughness: 0.96, metalness: 0.1, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = `varying vec3 vBurn; varying float vPanel;\n${shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vBurn=position; vPanel=${panels ? 'uv.x' : '0.'};`)}`;
    shader.fragmentShader = `varying vec3 vBurn; varying float vPanel;
      float burnHash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
      float burnNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(mix(burnHash(i),burnHash(i+vec3(1,0,0)),f.x),mix(burnHash(i+vec3(0,1,0)),burnHash(i+vec3(1,1,0)),f.x),f.y),
          mix(mix(burnHash(i+vec3(0,0,1)),burnHash(i+vec3(1,0,1)),f.x),mix(burnHash(i+vec3(0,1,1)),burnHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
      ${shader.fragmentShader.replace('#include <color_fragment>', `
        if((vPanel>1.5 && vPanel<2.5) || vPanel>4.5) discard;
        float rust=burnNoise(vBurn*3.1)*.6+burnNoise(vBurn*9.)*.4;
        vec3 soot=mix(vec3(.018,.016,.015),vec3(.05,.045,.04),burnNoise(vBurn*17.));
        diffuseColor.rgb=mix(soot,mix(vec3(.085,.043,.026),vec3(.115,.1,.09),burnNoise(vBurn*5.)),smoothstep(.42,.9,rust+(.55-vBurn.y)*.2));
      `)}`;
  };
  return material;
}

// group = auto albo autobus. Dwa koła odlatują, więc ich nie widać.
export function setBurnt(group, on) {
  if (Boolean(group.userData.burnt) === on) return;
  group.userData.burnt = on;
  const material = on ? burntMaterial(Boolean(group.userData.radius)) : null;
  let wheel = 0;
  group.traverse((part) => {
    if (part.name.startsWith('wheel')) part.visible = !on || wheel++ % 3 !== 0;
    if (!part.isMesh || part.name === 'reflektor') return;
    part.userData.sound ??= part.material;
    part.material = material ?? part.userData.sound;
  });
}
