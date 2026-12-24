// Noc w mieście: światło latarni na ścianach, reflektory aut i świecące szyldy. Ile świecą, ustawia pora dnia (atmosphere.lamps).
import * as THREE from 'three';
import { atmosphere } from './atmosphere.js';
import { makeCanvas } from './builders.js';
import { LAMPS, fillLamps, lampCorner, lampHeads } from './lampLight.js';
import { terrainAt } from './terrain.js';

const map = new THREE.DataTexture(new Uint16Array(LAMPS.size ** 2 * 2), LAMPS.size, LAMPS.size, THREE.RGFormat, THREE.HalfFloatType);
map.magFilter = map.minFilter = THREE.LinearFilter;
const uniforms = { lampMap: { value: map }, lampCorner: { value: new THREE.Vector2() }, lamps: atmosphere.lamps };
let heads = [];
let center = null; // gdzie stał gracz przy ostatniej mapie

export function placeLamps(streets) {
  heads = lampHeads([...(streets?.lamp ?? []), ...(streets?.extraLamp ?? [])]);
  center = null;
}

// Co klatkę: mapa idzie za graczem, ale tylko wtedy, gdy latarnie się palą.
export function followLamps({ x, z }) {
  if (!heads.length || !atmosphere.lamps.value || (center && Math.hypot(x - center.x, z - center.z) < LAMPS.refresh)) return;
  center = { x, z };
  const corner = lampCorner(center);
  fillLamps(map.image.data, corner, heads, terrainAt, THREE.DataUtils.toHalfFloat);
  uniforms.lampCorner.value.set(...corner);
  map.needsUpdate = true;
}

// Reflektor hulajnogi, na której jedziemy. Oświetla prawdziwą drogę, trawę i ściany. null = zgaszony.
const ride = { rideAt: { value: new THREE.Vector3() }, rideDir: { value: new THREE.Vector2(0, -1) }, rideOn: { value: 0 } };
export function rideBeam(scooter) {
  ride.rideOn.value = scooter ? atmosphere.lamps.value : 0;
  if (!ride.rideOn.value) return;
  const { x, z, heading, hop } = scooter;
  ride.rideDir.value.set(-Math.sin(heading), -Math.cos(heading));
  ride.rideAt.value.set(x + ride.rideDir.value.x * 0.6, terrainAt(x, z) + hop + 0.9, z + ride.rideDir.value.y * 0.6);
}

// rideGlow(punkt, normalna) = ile światła reflektora pada w to miejsce.
function rideLight(shader) {
  Object.assign(shader.uniforms, ride);
  shader.fragmentShader = `uniform vec3 rideAt; uniform vec2 rideDir; uniform float rideOn;
    vec3 rideGlow(vec3 p,vec3 n){
      vec3 d=p-rideAt;
      float along=dot(d.xz,rideDir);
      if(rideOn<.01 || along<.1 || along>36.) return vec3(0.);
      float side=abs(d.x*rideDir.y-d.z*rideDir.x)/(along*.36+.4);
      float cone=smoothstep(1.2,.15,side)*smoothstep(along*.12+1.2,along*.02+.2,d.y)*smoothstep(.1,5.,along);
      float facing=n.y>.6?1.:max(0.,-dot(n.xz,rideDir));
      return vec3(1.,.92,.76)*2.9*rideOn*cone*facing*smoothstep(36.,14.,along)/(1.+along*along/110.);
    }
  ${shader.fragmentShader}`;
}

// lampGlow(punkt, normalna) = światło latarni i reflektora na ścianie albo ziemi. Ściana zwrócona do latarni dostaje więcej, wyżej jest ciemniej.
export function lampLight(shader) {
  Object.assign(shader.uniforms, uniforms);
  shader.fragmentShader = `uniform sampler2D lampMap; uniform vec2 lampCorner; uniform float lamps;
    vec3 lampGlow(vec3 p,vec3 n){
      if(lamps<.01) return vec3(0.);
      vec3 front=rideGlow(p,n);
      vec2 near=texture2D(lampMap,(p.xz+n.xz*3.-lampCorner)/${(LAMPS.size * LAMPS.step).toFixed(1)}).rg;
      return front+vec3(1.,.77,.46)*near.r*lamps*(n.y>.9?1.6:mix(.16,1.,smoothstep(12.,4.5,p.y-near.g))); // ziemia pod latarnią jest najjaśniejsza
    }
  ${shader.fragmentShader}`;
  rideLight(shader);
}

// Szyldy, witraże i witryny świecą po zmroku. how = ile dodać (GLSL, można użyć diffuseColor).
export function glowAtNight(material, how = 'diffuseColor.rgb*1.3', after = null) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.lamps = atmosphere.lamps;
    shader.fragmentShader = `uniform float lamps;\n${shader.fragmentShader.replace('#include <opaque_fragment>', `outgoingLight+=lamps*${how};\n#include <opaque_fragment>`)}`;
    after?.(shader);
  };
  material.customProgramCacheKey = () => `rybnik-glow-${how}`;
  return material;
}

// Plama światła na drodze przed autem. Przód pojazdu w stronę -Z.
let beam = null;
export function headlight(width = 5.4, length = 15, front = 2.1) {
  if (!beam) {
    const tile = makeCanvas(64, 128);
    const c = tile.getContext('2d');
    const image = c.createImageData(64, 128);
    for (let y = 0; y < 128; y++) {
      for (let x = 0; x < 64; x++) {
        const far = 1 - y / 127; // 0 przy aucie, 1 na końcu
        const side = Math.abs(x - 31.5) / 32 / (0.34 + 0.66 * far);
        const v = Math.max(0, 1 - side ** 2) * Math.min(1, far * 9) * (1 - far) ** 1.5;
        image.data.set([255, 240, 205, 150 * v], (y * 64 + x) * 4);
      }
    }
    c.putImageData(image, 0, 0);
    const texture = new THREE.CanvasTexture(tile);
    texture.colorSpace = THREE.SRGBColorSpace;
    beam = new THREE.MeshBasicMaterial({ map: texture, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    beam.polygonOffset = true;
    beam.polygonOffsetFactor = beam.polygonOffsetUnits = -4;
  }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, length, 1, 4).rotateX(-Math.PI / 2).translate(0, 0.07, -front - length / 2), beam);
  mesh.name = 'reflektor';
  mesh.onBeforeRender = () => { beam.opacity = atmosphere.lamps.value; };
  return mesh;
}
export const headlightsOn = () => atmosphere.lamps.value > 0.05;
