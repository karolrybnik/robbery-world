// Drzwi wejściowe i nadbudówki na dachach bloków, do których da się wejść. Powstają razem z kwadratem miasta (rybnikModel.js).
import * as THREE from 'three';
import { blockKit, loadBlockKit } from './blockModel.js';
import { stairwells } from './blockPlan.js';
import { districtPilot, shopWalls } from './districtGraphics.js';
import { guessModel, pilotModel } from './districtPilot.js';
import { groundLevel } from './shopPlan.js';
import { toPoints } from './marokoMap.js';
import { terrainAt } from './terrain.js';

const SEEN = 170; // z tylu metrów widać drzwi
const doors = new Map(); // kwadrat → klatki, które w nim są
export const allDoors = () => [...doors.values()].flat();

// Najbliższe drzwi albo null.
export function nearestDoor({ x, z }, reach) {
  let best = null;
  for (const list of doors.values()) for (const e of list) {
    const far = Math.hypot(e.x - x, e.z - z);
    if (far < (best?.far ?? reach)) best = { e, far };
  }
  return best;
}

// Kształt odbity w lustrze: x na odwrót i trójkąty w drugą stronę, żeby zostały widoczne z zewnątrz.
function mirrored(part) {
  if (part.mirrored) return part.mirrored;
  const geometry = part.geometry.clone();
  for (const { array, itemSize } of [geometry.attributes.position, geometry.attributes.color]) {
    for (let i = 0; i < array.length; i += itemSize * 3) {
      for (let k = 0; k < itemSize; k++) [array[i + itemSize + k], array[i + itemSize * 2 + k]] = [array[i + itemSize * 2 + k], array[i + itemSize + k]];
    }
  }
  for (let i = 0; i < geometry.attributes.position.array.length; i += 3) geometry.attributes.position.array[i] *= -1;
  geometry.computeVertexNormals();
  part.mirrored = geometry;
  return geometry;
}

const material = () => (material.made ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1 }));

// houses = grupa domów kwadratu, extra = dokładne modele z doczytanej paczki, prepare = co zrobić z rzeczami dołożonymi później.
export function addDoors(houses, tile, extra, prepare) {
  const pilot = districtPilot();
  const found = tile.buildings.filter((b) => !b.felled).flatMap((b) => {
    const ring = toPoints(b.p);
    const model = pilot && (pilotModel(pilot, b, extra) ?? guessModel(b));
    return stairwells(b, ring, model, groundLevel(ring, shopWalls(b), terrainAt, b.lift), terrainAt);
  });
  doors.set(tile.key, found);
  if (!found.length) return;
  if (blockKit()) draw(houses, found);
  else loadBlockKit().then(() => {
    if (!blockKit() || doors.get(tile.key) !== found) return;
    draw(houses, found);
    prepare(houses);
  });
}

function draw(houses, found) {
  const { parts } = blockKit();
  const matrix = new THREE.Matrix4();
  const spin = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  function put(name, list, place, side = 1) {
    if (!list.length) return null;
    const mesh = new THREE.InstancedMesh(side > 0 ? parts[name][0].geometry : mirrored(parts[name][0]), material(), list.length);
    list.forEach((e, i) => {
      const { y, size } = place(e);
      mesh.setMatrixAt(i, matrix.compose(new THREE.Vector3(e.x, y, e.z), spin.setFromAxisAngle(up, e.turn), size));
    });
    mesh.name = `Blok / ${name}`;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.facade = true; // razem z domami pada po bombie (cityShader.js)
    houses.add(mesh);
    return mesh;
  }
  for (const side of [1, -1]) put('nadbudowka', found.filter((e) => e.roof && e.side === side), (e) => ({ y: e.top, size: new THREE.Vector3(e.wide, 1, 1) }), side);
  const entrances = put('wejscie', found, (e) => ({ y: e.y - 0.03, size: new THREE.Vector3(1, 1, 1) }));
  const before = houses.userData.updateDetails;
  houses.userData.updateDetails = (player) => {
    before?.(player);
    entrances.visible = found.some((e) => Math.abs(e.x - player.x) < SEEN && Math.abs(e.z - player.z) < SEEN);
  };
}
