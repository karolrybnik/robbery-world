// Asfalt z górkami, malowane brzegi, trawiaste zbocza i tablica.
import * as THREE from 'three';
import { makeSignTexture, plainMaterial } from './builders.js';
import { texturedMaterial } from './textures.js';
import { surface } from './districtGraphics.js';
import { TILE } from './surfaces.js';
import { addPart } from './scooterParts.js';
import { PATH, PUMP, REACH, groundAt } from './pumptrack.js';

const SIGN = { x: 1180.5, z: -8, yaw: -Math.PI / 2 - 0.2 }; // przy ścieżce w parku, twarzą do niej

// Pas trasy od from do to metrów w bok od środka, podzielony na parts kawałków.
function addLayer(scene, from, to, parts, material, tile) {
  const [positions, normals, uvs, index] = [[], [], [], []];
  for (const { x, z, dx, dz } of PATH) {
    for (let k = 0; k <= parts; k++) {
      const side = from + ((to - from) * k) / parts;
      const [px, pz] = [x - dz * side, z + dx * side];
      const normal = new THREE.Vector3(groundAt(px - 0.2, pz) - groundAt(px + 0.2, pz), 0.4, groundAt(px, pz - 0.2) - groundAt(px, pz + 0.2)).normalize();
      positions.push(px, groundAt(px, pz), pz);
      normals.push(...normal);
      uvs.push(px / tile, pz / tile);
    }
  }
  const row = parts + 1;
  PATH.forEach((_, i) => {
    const next = (i + 1) % PATH.length;
    for (let k = 0; k < parts; k++) {
      const [a, b, c, d] = [i * row + k, i * row + k + 1, next * row + k, next * row + k + 1];
      index.push(a, b, c, b, d, c);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  scene.add(mesh);
}

function addSign(scene) {
  const group = new THREE.Group();
  group.position.set(SIGN.x, groundAt(SIGN.x, SIGN.z), SIGN.z);
  group.rotation.y = SIGN.yaw;
  const post = plainMaterial(0x1f2937);
  for (const side of [-1, 1]) addPart(group, new THREE.BoxGeometry(0.12, 3.2, 0.12), post, side * 1.8, 1.6, -0.08);
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(4, 1),
    new THREE.MeshBasicMaterial({ map: makeSignTexture('PUMPTRACK', '#111827', '#facc15'), side: THREE.DoubleSide }),
  );
  board.position.y = 2.7;
  group.add(board);
  scene.add(group);
}

export function buildPumptrack(scene) {
  const { half } = PUMP;
  const line = 0.095;
  const grass = texturedMaterial('grass', 1, 1, 0xd5d8b8);
  const paint = plainMaterial(0xe4ddc4);
  addLayer(scene, -half + line, half - line, 8, surface('asphalt', 0xbbbdbf, .4), TILE.asphalt);
  for (const side of [-1, 1]) {
    const strip = (a, b, parts, material, tile) => addLayer(scene, Math.min(a * side, b * side), Math.max(a * side, b * side), parts, material, tile);
    strip(half - line, half, 1, paint, 1);
    strip(half, REACH, 5, grass, TILE.grass);
  }
  addSign(scene);
}
