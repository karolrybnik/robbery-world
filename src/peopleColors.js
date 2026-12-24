// Druga i trzecia kopia tej samej osoby dostaje inne ubranie i włosy, żeby na ulicy nie chodziły bliźniaki.
// Plik postaci mówi, co wolno przemalować: część tekstury jest zapisana w UV (1 = góra, 2 = spodnie, 3 = włosy), a tones = jej zwykła jasność.
import * as THREE from 'three';

const TOPS = [0x2b4a6f, 0x7a2f36, 0x4f6b4a, 0xb9a88a, 0x3a3d45, 0xc9c6bd, 0x9a6b2f, 0x1f6a6e, 0x6b4a72, 0x8f9aa3, 0xa85a3c, 0x27303c];
const BOTTOMS = [0x2f3d57, 0x24262b, 0x6e6250, 0x4a5058, 0x3d3228, 0x59708f];
const HAIR = [0x2a1d15, 0x6b4527, 0x171416, 0xa88452, 0x7d3f22, 0x8f8a84];

// number = która to osoba na liście, copy = która kopia tej samej postaci (0 = oryginał, bez zmian).
export function colorsOf(number, copy) {
  if (!copy) return null;
  const pick = (list, k) => list[(number * k + copy * 5) % list.length];
  return { top: pick(TOPS, 7), bottom: pick(BOTTOMS, 5), hair: pick(HAIR, 1) };
}

export function repaint(material, { top, bottom, hair }, tones) {
  const copy = material.clone();
  const paints = { value: [top, bottom, hair].map((hex) => new THREE.Color(hex)) };
  const usual = { value: tones.map((tone) => Math.max(tone, 0.004)) };
  copy.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { paints, usual });
    shader.fragmentShader = `uniform vec3 paints[3]; uniform float usual[3];\n${shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      int part=int(floor(vMapUv.x))-1;
      if(part>=0){
        float tone=usual[part],much=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))/tone;
        // Fałdy i cienie zostają, a dużo jaśniejsze miejsca (biała koszula pod marynarką) zachowują swój kolor.
        diffuseColor.rgb=mix(paints[part]*clamp(much,.25,1.7),diffuseColor.rgb,part==2?0.:smoothstep(2.6,4.,much));
      }`)}`;
  };
  return copy;
}
