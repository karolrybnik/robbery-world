// Trawa przestrzenna: pojedyncze źdźbła dookoła gracza, chwasty przy krawężnikach i kępki pod drzewami.
// Każde źdźbło to 1-3 trójkąty w kolorze trawnika pod spodem, bez dziurawych obrazków. Porusza je wiatr.
import * as THREE from 'three';
import { bothSidesLit } from './batch.js';
import { atmosphere } from './atmosphere.js';
import { makeBendable } from './cityShader.js';
import { districtProfile } from './districtGraphics.js';
import { groundNoise } from './districtGround.js';
import { lawnTone } from './districtLandscape.js';
import { lampLight } from './nightLights.js';
import { terrainAt } from './terrain.js';

const rng = (seed) => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
const TAU = Math.PI * 2;
const SPACING = 1.5; // co tyle metrów kępa
const CLOSE = 7.5; // tak blisko źdźbeł jest dużo i są wygięte

// Kępa o promieniu ok. 1,2 m. fine = zgięte źdźbła z trzech trójkątów, inaczej jeden szerszy trójkąt.
function clump(blades, fine, seed) {
  const [positions, normals, colors, sway] = [[], [], [], []];
  const rand = rng(seed);
  const corner = (x, y, z, t, tint) => {
    positions.push(x, y, z);
    normals.push(0, 1, 0);
    colors.push(tint * (0.42 + 0.95 * t), tint * (0.45 + 1.0 * t), tint * (0.5 + 0.55 * t));
    sway.push(t * t);
  };
  for (let i = 0; i < blades; i++) {
    const [turn, far] = [rand() * TAU, Math.sqrt(rand()) * 1.2];
    const [x, z] = [far * Math.cos(turn), far * Math.sin(turn)];
    const height = (0.045 + 0.085 * rand() + (rand() < 0.06 ? 0.1 : 0)) * (fine ? 1 : 1.15);
    const face = rand() * TAU;
    const width = (0.0035 + rand() * 0.004) * (fine ? 1 : 2.6);
    const [dx, dz] = [width * Math.cos(face), width * Math.sin(face)];
    const lean = height * (0.15 + rand() * 0.75);
    const [lx, lz] = [-Math.sin(face) * lean, Math.cos(face) * lean];
    const tint = 0.75 + rand() * 0.6;
    if (fine) {
      const [mx, mz, my] = [x + lx * 0.35, z + lz * 0.35, height * 0.62];
      const [a, b, c, d] = [[x - dx, -0.01, z - dz, 0], [x + dx, -0.01, z + dz, 0], [mx + dx * 0.75, my, mz + dz * 0.75, 0.6], [mx - dx * 0.75, my, mz - dz * 0.75, 0.6]];
      for (const p of [a, b, c, a, c, d, d, c, [x + lx, height, z + lz, 1]]) corner(...p, tint);
    } else for (const p of [[x - dx, -0.01, z - dz, 0], [x + dx, -0.01, z + dz, 0], [x + lx, height, z + lz, 1]]) corner(...p, tint);
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, data, size] of [['position', positions, 3], ['normal', normals, 3], ['color', colors, 3], ['sway', sway, 1]]) {
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
  }
  return geometry;
}

let stock = null;
export function grass() {
  if (stock) return stock;
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  material.color.setRGB(0.092, 0.127, 0.025); // średni kolor trawnika
  material.onBeforeCompile = (shader) => {
    groundNoise(shader);
    shader.uniforms.windTime = atmosphere.time;
    shader.vertexShader = `attribute float sway; varying vec2 grassPoint; uniform float windTime;\n${shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec2 root=instanceMatrix[3].xz;
      float gust=sin(windTime*1.7+root.x*.21+root.y*.16)*.6+sin(windTime*4.1+root.x*.9+position.x*3.)*.25;
      transformed.xz+=sway*vec2(.024,.015)*(gust+.35);
      grassPoint=(instanceMatrix*vec4(transformed,1.)).xz;`)}`;
    shader.fragmentShader = `varying vec2 grassPoint;\n${shader.fragmentShader
      .replace('void main() {', `${lawnTone}\nvoid main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float clumps;
        diffuseColor.rgb*=lawnTone(grassPoint,clumps);`)
      .replace('#include <opaque_fragment>', 'outgoingLight+=diffuseColor.rgb*lampGlow(vec3(grassPoint.x,rideAt.y-.8,grassPoint.y),vec3(0.,1.,0.));\n#include <opaque_fragment>')}`;
    lampLight(shader);
  };
  stock = { material: bothSidesLit(material), near: clump(760, true, 798), far: clump(340, false, 341), weed: clump(110, true, 77) };
  return stock;
}

// Pojedyncze kępki chwastów w szparach przy krawężniku. spots = [{ x, z, size, angle }].
export function weeds(group, spots) {
  if (!spots.length) return;
  const { weed, material } = grass();
  const mesh = new THREE.InstancedMesh(weed, material, spots.length);
  const spot = new THREE.Object3D();
  spots.forEach(({ x, z, size, angle }, i) => {
    spot.position.set(x, terrainAt(x, z), z);
    spot.rotation.y = angle;
    spot.scale.set(size * 0.6, 0.6 + size * 3, size * 0.6);
    spot.updateMatrix();
    mesh.setMatrixAt(i, spot.matrix);
  });
  mesh.receiveShadow = true;
  group.add(mesh);
}

// Stała pula kęp, uzupełniana dopiero przy przesunięciu okolicy gracza. free(x, z) = czy rośnie tam sama trawa.
export function lawnPatches(scene, free) {
  const { near, far, material } = grass();
  const { detail } = districtProfile();
  const reach = detail > 160 ? 18 : detail > 80 ? 14 : 8;
  const meshes = [near, far].map((shape) => {
    const mesh = new THREE.InstancedMesh(shape, material, (reach * 2 + 1) ** 2);
    mesh.receiveShadow = true;
    mesh.name = 'Rybnik / trawnik';
    makeBendable(mesh);
    scene.add(mesh);
    return mesh;
  });
  const spot = new THREE.Object3D();
  let [lastX, lastZ] = [null, null];
  return ({ x, z }) => {
    const [cx, cz] = [Math.round(x / SPACING / 2), Math.round(z / SPACING / 2)];
    if (lastX === cx && lastZ === cz) return;
    [lastX, lastZ] = [cx, cz];
    for (const mesh of meshes) mesh.count = 0;
    for (let i = -reach; i <= reach; i++) {
      for (let j = -reach; j <= reach; j++) {
        const away = Math.hypot(i, j);
        if (away > reach) continue;
        const [a, b] = [i + cx * 2, j + cz * 2];
        const rand = rng(Math.imul(73856093, a) ^ Math.imul(19349663, b));
        const [px, pz] = [a * SPACING + rand() - 0.5, b * SPACING + rand() - 0.5];
        if (!free(px, pz)) continue;
        spot.position.set(px, terrainAt(px, pz), pz);
        spot.rotation.y = rand() * TAU;
        spot.scale.set(1, (0.65 + rand() * 0.7) * Math.min(1, (reach + 1 - away) / 4), 1); // na skraju coraz niższa
        spot.updateMatrix();
        const mesh = meshes[away * SPACING < CLOSE ? 0 : 1];
        mesh.setMatrixAt(mesh.count++, spot.matrix);
      }
    }
    for (const mesh of meshes) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.visible) mesh.computeBoundingSphere();
    }
  };
}
